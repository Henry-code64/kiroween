#!/usr/bin/env python3
"""Runs the project agents as a bounded loop, draws the work as a graph, and collects lessons.

  python3 scripts/agent-loop.py frontend "Do task 1 of .kiro/specs/<name>/tasks.md"
  python3 scripts/agent-loop.py planner "Spec this feature: ..."     (one run, then you approve)
  python3 scripts/agent-loop.py feature <spec> "Idea"                (all loops, idea to finished feature)
  python3 scripts/agent-loop.py feature <spec>                       (continue an existing spec)
  python3 scripts/agent-loop.py auto <spec>                          (every ready task of a spec)
  python3 scripts/agent-loop.py improve "Home timer panel"           (UI loop: critique, fix, critique again)
  python3 scripts/agent-loop.py tasks <spec>                         (list task states, no credits)
  python3 scripts/agent-loop.py graph                                (redraw only, no credits)
  python3 scripts/agent-loop.py approve <spec>                       (you: review, then merge into main and push)
  python3 scripts/agent-loop.py lessons                              (you: accept or drop proposed lessons)

One round: builder, then npm test and npm run build (run by this script), then reviewer, then
tester, then the two commands again. It stops when all pass, or after 3 rounds. At most 10 Kiro
runs per task. It never pushes, touches main or edits agent rules: you read the diff and decide.

auto reads .kiro/specs/<spec>/tasks.md, gives each ready task to the agent it names, and after a pass
commits it and fast-forwards the local kiro-agents branch, so the next agent builds on it. It stops at
the first task that does not pass, when only blocked tasks are left, or near 40 Kiro runs. Run it again
to continue. A task waits for the tasks and user steps (U1, U2...) it depends on.

feature connects the loops in LOOPS: design, plan, build, check. Each loop's result picks the next loop, so a
task that fails three rounds or a gap found by the final check goes back to the planner. It ends at you: when
the feature is ready, when only your steps are left, or when a limit is reached. A failed attempt is kept on a
local branch failed/<run>. Each feature run writes .kiro/workflow-output/<spec>-summary.md.

improve is the self-improving UI loop. The reviewer runs impeccable's critique on one target, with screenshots of
Home and Shop at 3 sizes, gives a score out of 40 and names at most 2 fixes, each for the designer or the frontend
agent and with one impeccable command (layout, clarify, ...). Each fix goes through the normal round above and is
committed when it passes. Then the reviewer critiques again. It stops when the score reaches UI_GOAL with no serious
finding, when two rounds in a row did not beat the best score, or after MAX_CRITIQUES (4). Scores and the commands used are kept in
ui-scores.jsonl, and the next critique sees which commands helped. A run that found a serious problem ends with
proposed lessons. Small targets work best.

approve is the only way into main. It shows the summary and what kiro-agents adds to main, then asks:
  y  go through the proposed lessons, merge kiro-agents into main in a temporary folder, run npm test and
     npm run build there, and push main only if both pass. Your own folder stays on kiro-agents.
  d  show the full diff
  f  type what is wrong: it is saved to .kiro/specs/<spec>/feedback.md, the reviewer turns it into a proposed
     lesson, and the feature runs again from the plan loop with it. Then you are asked again.
  s  stop, change nothing

Each agent works in ../kiroween-agents/<name>. Output goes to .kiro/workflow-output/ (git ignores it):
graph.html, runs.jsonl, lessons-proposed.md and one folder of full logs per run.
Self-improving: a run that needed more than one round, and every feedback you give, ends with proposed lessons.
lessons (and approve) shows each one: add it to .kiro/steering/lessons.md, which every agent reads, count it
as a repeat of a lesson that is already there, or drop it. A lesson seen 3 times is offered as a permanent
rule in that agent's prompt in .kiro/agents/<agent>.json, and leaves lessons.md when you accept.
"""
import difflib
import functools
import html
import http.server
import json
import os
import re
import shutil
import subprocess
import sys
import threading
from concurrent.futures import ThreadPoolExecutor
import tempfile
import threading
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / ".kiro/workflow-output"
LESSONS = ROOT / ".kiro/steering/lessons.md"
PROPOSED = OUT / "lessons-proposed.md"
PROMOTE_AT = 3  # times a lesson is seen before it is offered as a rule in the agent's prompt
MAIN, REMOTE, WORK = "main", "origin", "kiro-agents"
BUILDERS = ("frontend", "backend", "designer", "animator")
MAX_ROUNDS = 3
AGENT_TIMEOUT_S = 15 * 60
MAX_AUTO_RUNS = 40
MAX_VISITS = 3  # times one feature run may enter the same loop
# The graph of loops: who works inside each one, and which loop follows each result. graph.html is drawn from this.
LOOPS = {
    "design": ("designer, reviewer", {"pass": "plan", "fail": "you"}),
    "plan": ("planner, reviewer", {"pass": "build", "fail": "you"}),
    "build": ("builder, reviewer, tester", {"pass": "check", "fail": "plan", "blocked": "you"}),
    "check": ("tests, reviewer", {"pass": "you", "fail": "plan"}),
}
RUNS_PER_TASK = 3 * MAX_ROUNDS + 1
UI_GOAL = 35  # of 40, impeccable's critique scale. Most real screens score 20 to 32.
MAX_CRITIQUES = 4
IMPECCABLE = Path.home() / ".kiro/skills/impeccable/reference"
# The impeccable commands each agent may be given. overdrive, live, generate and craft do not fit this app or need a person.
UI_COMMANDS = {
    "designer": ("layout", "typeset", "colorize", "bolder", "quieter", "distill", "adapt", "animate", "delight", "polish"),
    "frontend": ("clarify", "onboard", "harden", "optimize", "distill", "adapt", "polish"),
}
NO_FINDER = ("--", ".", ":(exclude,glob)**/.DS_Store", ":(exclude)docs")  # Finder rewrites .DS_Store; docs/ belongs to the owner and other chats
COMMANDS = ("npm test", "npm run build")
# auto commits with nobody watching, so a change to any of these stops it.
PROTECTED = re.compile(r"(^|/)\.env|^\.kiro/(agents|steering|skills|hooks)/|^scripts/|^\.github/|^package(-lock)?\.json$|^[^/]*config[^/]*$")
TASK_FORMAT = (
    "\n\nIn tasks.md write each task as a line '**T1. Title** (R1)' followed by '- Agent: <one of frontend, backend, "
    "designer, animator, tester>', '- Depends on: T1, U1' when it needs something first, '- Files:', '- Do:' and '- Check:'. "
    "Exactly one agent per task. Every file a task lists must be one its agent may write: backend only src/cloud/ and "
    "supabase/migrations/; designer only src/styles/; frontend src/ except src/styles/, src/cloud/, src/assets/ and slime files; "
    "animator src/, for slime files, assets and motion; tester only new or existing files ending in .test.ts under src/ (never .test.tsx, so tests use React.createElement, not JSX). Pure code in src/core/ is frontend work. Never write a task that may end without a file change, such as a check or a search: it counts as failed. Write things only the user can do as '- U1. ...'. Put any final coverage review last, "
    "with agent tester, depending on the last build task."
)
HOW = (
    "\n\nRules for this run: work only in this folder. Run shell commands exactly as your rules list them, "
    "one per call, with no pipes, '2>&1', 'cd', ';' or '&&'. If a command is refused, do not retry it: the loop "
    "script runs npm test and npm run build itself. Work fast: read only the files the task names or you "
    "must change, do not explore the project, and keep your final reply under 10 lines."
)
VERDICT = "\n\nEnd with one last line, exactly 'VERDICT: PASS' or 'VERDICT: FAIL'."


def folder(agent):
    return ROOT.parent / "kiroween-agents" / agent


def sh(cmd, cwd, timeout=600):
    try:
        p = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, errors="replace", timeout=timeout)
        return p.returncode, p.stdout + p.stderr
    except subprocess.TimeoutExpired:
        return 124, f"Timed out after {timeout} s"


def verdict(text):
    """PASS only when the last VERDICT line says so; a missing verdict counts as a failure."""
    found = re.findall(r"^\W*VERDICT:\s*(PASS|FAIL)\b", text, re.M)
    return bool(found) and found[-1] == "PASS"


class TaskFailed(SystemExit):
    """A task that used all its rounds. The feature graph sends it back to the planner."""


class Run:
    total = 0  # Kiro runs by this process, all loops together

    def __init__(self, agent, task):
        self.id, self.agent, self.task = time.strftime("%Y%m%d-%H%M%S"), agent, task
        self.cwd, self.n = folder(agent), 0
        self.dir = OUT / "runs" / self.id
        self.dir.mkdir(parents=True)

    def log(self, step, ok, round_, denied=0):
        row = dict(run=self.id, time=time.strftime("%H:%M:%S"), builder=self.agent, task=self.task, round=round_, step=step, ok=ok, denied=denied)
        with open(OUT / "runs.jsonl", "a") as f:
            f.write(json.dumps(row) + "\n")
        draw()
        print(f"{row['time']} round {round_} {step}: {'running' if ok is None else 'ok' if ok else 'FAILED'}", flush=True)

    def kiro(self, agent, prompt, round_, judge=False, step=None):
        """One headless Kiro run. Returns (ok, the agent's text without tool noise)."""
        self.log(step or agent, None, round_)
        cmd = ["kiro-cli", "chat", "--v3", "--no-interactive", "--wrap", "never", "--agent", agent, prompt + HOW + (VERDICT if judge else "")]
        code, raw = sh(cmd, self.cwd, AGENT_TIMEOUT_S)
        for _ in range(3):
            if code == 0 or "retryErrorType" not in raw:
                break
            print("Kiro's server had an error. Trying again in 30 s.", flush=True)
            time.sleep(30)
            code, raw = sh(cmd, self.cwd, AGENT_TIMEOUT_S)
        raw = re.sub(r"\x1b\[[0-9;?]*[a-zA-Z]", "", raw)
        with LOCK:  # the reviewer and tester can finish at the same time
            self.n += 1
            Run.total += 1
            (self.dir / f"{self.n:02d}-{agent}.txt").write_text(raw)
        text = "\n".join(x for x in raw.splitlines() if not re.match(r"\[(tool|denied|INFO)\]", x)).strip()
        ok = code == 0 and bool(text) and (verdict(text) if judge else True)
        self.log(step or agent, ok, round_, raw.count("[denied]"))
        return ok, text

    def checks(self, round_):
        """npm test and npm run build, run here so no agent needs shell access for them."""
        self.log("checks", None, round_)
        bad = ""
        for c in COMMANDS:
            code, out = sh(c.split(), self.cwd)
            if code:
                bad += f"`{c}` failed (exit {code}):\n{out[-4000:]}\n"
        self.log("checks", not bad, round_)
        return bad

    def diff(self):
        sh(["git", "add", "--intent-to-add", "."], self.cwd)  # so new files show in the diff
        return sh(["git", "diff", "HEAD"], self.cwd)[1]


LOCK = threading.Lock()


def logic_changed(cwd):
    """True when the change touches app code a test can check: .ts or .tsx under src/ that is not itself a test."""
    names = sh(["git", "diff", "--name-only", "HEAD"], cwd)[1].split()
    return any(n.startswith("src/") and n.endswith((".ts", ".tsx")) and ".test." not in n for n in names)


def build_loop(run):
    feedback = ""
    history = []
    for r in range(1, MAX_ROUNDS + 1):
        tested = False
        fix = f"\n\nFix these problems from the last round first:\n{feedback}" if feedback else ""
        ok, said = run.kiro(run.agent, f"Task: {run.task}{fix}\n\nEnd with the files you changed.", r)
        diff = run.diff()
        if not ok or not diff.strip():
            feedback = f"The {run.agent} agent stopped or changed nothing. It said:\n{said[-3000:]}"
        else:
            feedback = run.checks(r)
        if not feedback:
            shown = diff[:60000] + ("\n[diff cut here, read the files for the rest]" if len(diff) > 60000 else "")
            review = lambda: run.kiro("reviewer", f"Review this change for: {run.task}\n\n{shown}", r, judge=True)
            test = lambda: run.kiro("tester", f"Test this work against its spec: {run.task}. Add at most 3 tests, only for logic that could break unseen (rules, timing, state, saves). Never test CSS text, markup text or copy, and never repeat what an existing test covers. The script runs npm test and npm run build after you. FAIL only for a requirement that is not met.", r, judge=True)
            tested = logic_changed(run.cwd)
            if tested:  # the reviewer only reads, so the tester can write tests at the same time
                with ThreadPoolExecutor(2) as pool:
                    rev, tst = pool.submit(review), pool.submit(test)
                    (rok, rsaid), (ok, said) = rev.result(), tst.result()
            else:
                print("Only styles, art or text changed, so the tester is skipped.", flush=True)
                (rok, rsaid), (ok, said) = review(), (True, "")
            feedback = "" if rok else f"Reviewer:\n{rsaid[-5000:]}"
        if not feedback and tested:
            broken = run.checks(r)
            if ok and broken:  # the builder's work passed these checks before the tester wrote, so the new tests are the first suspect
                ok, said = run.kiro("tester", f"The checks passed before you added tests and fail now. Repair only the tests you just wrote, and never weaken an older test. If the app is wrong, change nothing and FAIL. Task: {run.task}\n\n{broken}", r, judge=True)
                broken = run.checks(r)
            feedback = ("" if ok else f"Tester:\n{said[-5000:]}\n") + broken
        if not feedback:
            break
        history.append(f"Round {r}: {feedback}")
    run.log("done", not feedback, r)
    if history:
        propose_lessons(run, history, r)
    return not feedback


def propose_lessons(run, history, round_, who=None, what="These are the problems from one agent run."):
    ok, said = run.kiro("reviewer", f"Do not review code now. {what} Write at most 2 short, general rules that would have prevented them, each on a line starting with '- '. Write 'none' if they are one-off mistakes.\n\n" + "\n\n".join(h[:3000] for h in history), round_, step="lessons")
    lines = [x for x in said.splitlines() if x.startswith("- ")][:2] if ok else []
    if lines:
        OUT.mkdir(parents=True, exist_ok=True)
        with open(PROPOSED, "a") as f:
            f.write(f"\n## {run.id} {who or run.agent}: {run.task[:100]}\n" + "\n".join(lines) + "\n")
        print(f"Proposed lessons: {PROPOSED}")


def draw():
    """graph.html: the agents as a graph coloured by the latest run, and every run in a table."""
    log = OUT / "runs.jsonl"
    rows = [json.loads(x) for x in log.read_text().splitlines()] if log.exists() else []
    last = [x for x in rows if x["run"] == rows[-1]["run"]] if rows else []
    state = {x["step"]: x["ok"] for x in last}
    builder = last[0]["builder"] if last else "builder"
    colour = lambda s: {True: "#2e7d4f", False: "#b3402e", None: "#a8740a"}[state[s]] if s in state else "#4a4a5a"
    nodes = [(builder, builder), ("checks", "test + build"), ("reviewer", "reviewer"), ("tester", "tester"), ("done", "finished")]
    svg = ""
    for i, (key, label) in enumerate(nodes):
        x = 10 + i * 140
        svg += f'<rect x="{x}" y="70" width="110" height="44" rx="6" fill="{colour(key)}"/><text x="{x + 55}" y="97">{label}</text>'
        if i:
            svg += f'<path d="M{x - 30} 92H{x - 4}" marker-end="url(#a)"/>'
    svg += '<path d="M485 70V35H65V66" marker-end="url(#a)"/><text x="275" y="27">problems go back, at most 3 rounds</text>'
    svg += '<path d="M625 114V160H65V118" marker-end="url(#a)"/><text x="345" y="180">lessons you approve reach every agent</text>'
    runs = {}
    for x in rows:
        runs.setdefault(x["run"], []).append(x)
    table = ""
    for k, v in reversed(runs.items()):
        end = next((x["ok"] for x in v if x["step"] == "done"), None)
        result = {True: "passed", False: "failed", None: "not finished"}[end]
        cells = (k, v[0]["builder"], v[0]["task"][:120], max(x["round"] for x in v), sum(x["denied"] for x in v), result)
        table += "<tr>" + "".join(f"<td>{html.escape(str(c))}</td>" for c in cells) + "</tr>"
    OUT.mkdir(parents=True, exist_ok=True)
    loops_title, loops_svg = draw_loops()
    scores = OUT / "ui-scores.jsonl"
    ui = "".join("<tr>" + "".join(f"<td>{html.escape(str(c))}</td>" for c in (x["time"], x["target"], f"{x['score']}/40", ", ".join(x["used"]) or "first look")) + "</tr>"
                 for x in map(json.loads, reversed(scores.read_text().splitlines()))) if scores.exists() else ""
    (OUT / "graph.html").write_text(f"""<!doctype html><html lang="en"><meta charset="utf-8"><meta http-equiv="refresh" content="10"><title>Agent loops</title>
<style>body{{font:16px system-ui;background:#16161e;color:#eee;margin:24px}}svg{{width:100%;max-width:1000px}}text{{fill:#fff;font-size:14px;text-anchor:middle}}path{{stroke:#aaa;fill:none;stroke-width:2}}td,th{{text-align:left;padding:6px 12px;border-bottom:1px solid #444}}</style>
<h1>Connected loops</h1><p>{loops_title} Green: passed. Red: failed or stopped. Amber: running. Grey: not reached.</p>
{loops_svg}
<h2>Inside the latest loop</h2>
<svg viewBox="0 0 980 195" role="img" aria-label="Builder, checks, reviewer, tester, finished. Problems go back to the builder."><defs><marker id="a" markerWidth="6" markerHeight="6" refX="4" refY="3" orient="auto"><path d="M0 0L5 3L0 6" /></marker></defs>{svg}</svg>
<h2>UI scores</h2><p>improve: reviewer critiques, designer and frontend fix, reviewer critiques again.</p>
<table><tr><th>Time<th>Target<th>Score<th>After these fixes</tr>{ui}</table>
<h2>Runs</h2><p>Fewer rounds over time means the lessons are working.</p>
<table><tr><th>Run<th>Agent<th>Task<th>Rounds<th>Refused commands<th>Result</tr>{table}</table></html>""")


def draw_loops():
    """The graph of loops, straight from LOOPS, coloured by the latest feature run."""
    log = OUT / "loops.jsonl"
    rows = [json.loads(x) for x in log.read_text().splitlines()] if log.exists() else []
    last = [x for x in rows if x["run"] == rows[-1]["run"]] if rows else []
    state = {x["loop"]: x["result"] for x in last}
    names = [*LOOPS, "you"]
    svg, over, under = "", 0, 0
    for i, name in enumerate(names):
        x, result = 10 + i * 195, state.get(name, "")
        fill = {"": "#4a4a5a", "running": "#a8740a", "pass": "#2e7d4f"}.get(result, "#b3402e")
        svg += f'<rect x="{x}" y="100" width="150" height="56" rx="6" fill="{fill}"/><text x="{x + 75}" y="124">{name}</text>'
        svg += f'<text x="{x + 75}" y="145" style="font-size:11px">{LOOPS[name][0] if name in LOOPS else "approve, push to main"}</text>'
        ways = {}
        for res, to in LOOPS[name][1].items() if name in LOOPS else ():
            ways.setdefault(names.index(to), []).append(res)
        for j, results in ways.items():
            label, end = "/".join(results), 10 + j * 195
            if j == i + 1:
                svg += f'<path d="M{x + 150} 128H{end - 4}" marker-end="url(#a)"/><text x="{x + 172}" y="120" style="font-size:11px">{label}</text>'
            elif j < i:
                y, over = 70 - over * 30, over + 1
                svg += f'<path d="M{x + 75} 100V{y}H{end + 35 + over * 25}V96" marker-end="url(#a)"/><text x="{(x + end) / 2 + 75}" y="{y - 6}" style="font-size:11px">{name} {label}</text>'
            else:
                y, under = 250 - under * 30, under + 1
                svg += f'<path d="M{x + 75} 156V{y}H{end + 130 - under * 25}V160" marker-end="url(#a)"/><text x="{x + 130}" y="{y - 6}" style="font-size:11px">{name} {label}</text>'
    title = f"Latest feature: {html.escape(last[-1]['spec'])}." if last else "No feature run yet."
    marker = '<defs><marker id="a" markerWidth="6" markerHeight="6" refX="4" refY="3" orient="auto"><path d="M0 0L5 3L0 6" /></marker></defs>'
    return title, f'<svg viewBox="0 0 980 260" role="img" aria-label="Loops: design, plan, build, check, then you. Failures go back to plan.">{marker}{svg}</svg>'


def read_tasks(text):
    """Returns ({task id: title, agent, needs, done}, ids of finished user steps)."""
    tasks = {}
    for block in re.split(r"^(?=\*\*[A-Z]\d+[a-z]?\. |#)", text, flags=re.M):
        head = re.match(r"\*\*([A-Z]\d+[a-z]?)\. (.+?)\*\*(.*)", block)
        if not head or "dropped" in head[3]:
            continue
        agent = re.search(r"^- Agent: *(\w+) *$", block, re.M)
        if not agent or agent[1] not in (*BUILDERS, "tester"):
            sys.exit(f"Task {head[1]} must name exactly one agent: {', '.join(BUILDERS)} or tester.")
        if head[1] in tasks:
            sys.exit(f"Task {head[1]} appears twice.")
        needs = " ".join(re.findall(r"^- Depends on:(.*)", block, re.M) + re.findall(r"\bneeds\b(.*)", head[3]))
        tasks[head[1]] = dict(title=head[2], agent=agent[1], needs=re.findall(r"\b[A-Z]\d+[a-z]?\b", needs), done=bool(re.search(r"^- Status: done", block, re.M)))
    return tasks, set(re.findall(r"^- (U\d+)\. Done\b", text, re.M))


def load(spec):
    path = ROOT / ".kiro/specs" / spec / "tasks.md"
    if not path.is_file():
        sys.exit(f"No file {path}")
    tasks, user_done = read_tasks(path.read_text())
    if not tasks:
        sys.exit(f"{path} has no tasks in the format auto reads.")
    finished = user_done | {k for k, t in tasks.items() if t["done"]}
    for t in tasks.values():
        t["waits"] = [n for n in t["needs"] if n not in finished]
    return tasks


def table(tasks):
    return "\n".join(f"{k:4} {t['agent']:9} {'done' if t['done'] else 'waits for ' + ', '.join(t['waits']) if t['waits'] else 'ready':22} {t['title']}" for k, t in tasks.items())


def show(tasks):
    print(table(tasks))


def changed_files(run):
    run.diff()  # new files become visible to git diff
    return sh(["git", "-c", "core.quotePath=false", "diff", "--no-renames", "--name-only", "HEAD"], run.cwd)[1].splitlines()


def commit(run, message):
    """Commits the agent's folder and fast-forwards kiro-agents. Local only."""
    for cmd, cwd in (
        (["git", "add", "-A", *NO_FINDER], run.cwd),
        (["git", "commit", "-q", "-m", message], run.cwd),
        (["git", "merge", "--ff-only", f"agent/{run.agent}"], ROOT),
    ):
        code, out = sh(cmd, cwd)
        if code:
            sys.exit(f"{' '.join(cmd[:2])} failed in {cwd} for: {message}\n{out}")


def set_aside(run):
    """Keeps a failed attempt on the local branch failed/<run> and cleans the agent's folder."""
    if sh(["git", "status", "--porcelain", *NO_FINDER], run.cwd)[1].strip():
        for cmd in (["git", "add", "-A", *NO_FINDER], ["git", "commit", "-q", "-m", f"Failed attempt: {run.task}"], ["git", "branch", f"failed/{run.id}"], ["git", "reset", "-q", "--keep", "HEAD~1"]):
            code, out = sh(cmd, run.cwd)
            if code:
                sys.exit(f"{' '.join(cmd[:2])} failed in {run.cwd}:\n{out}")
        print(f"Failed attempt kept on branch failed/{run.id}", flush=True)


def guard(run, what):
    blocked = [x for x in changed_files(run) if PROTECTED.search(x)]
    if blocked:
        sys.exit(f"Stopped before committing {what}: protected files changed in {run.cwd}: {', '.join(blocked)}")


def save(spec, key, task, run):
    """Marks the task done and commits it."""
    guard(run, key)
    path = run.cwd / ".kiro/specs" / spec / "tasks.md"
    text, n = re.subn(rf"^(\*\*{key}\. .*)$", rf"\1\n- Status: done (run {run.id})", path.read_text(), flags=re.M)
    if n != 1:
        sys.exit(f"Could not mark {key} as done in {path}")
    path.write_text(text)
    commit(run, f"{task['title'].replace('`', '')} ({spec} {key})")


def root_ready():
    if sh(["git", "branch", "--show-current"], ROOT)[1].strip() != "kiro-agents" or sh(["git", "status", "--porcelain", *NO_FINDER], ROOT)[1].strip():
        sys.exit(f"{ROOT} must be on kiro-agents with no uncommitted changes.")


def within_limit(next_):
    if Run.total + RUNS_PER_TASK > MAX_AUTO_RUNS:
        sys.exit(f"Stopped at the limit after {Run.total} Kiro runs. Run the same command again to continue with {next_}.")


def auto(spec):
    """Runs every ready task. Returns True when all are done, False when the rest is blocked."""
    start = sh(["git", "rev-parse", "--short", "HEAD"], ROOT)[1].strip()
    while True:
        root_ready()
        tasks = load(spec)
        ready = next((k for k, t in tasks.items() if not t["done"] and not t["waits"]), None)
        if not ready:
            break
        within_limit(ready)
        task = tasks[ready]
        prepare(task["agent"])
        run = Run(task["agent"], f"Do task {ready} ({task['title']}) of .kiro/specs/{spec}/tasks.md")
        ok = test_task(run) if task["agent"] == "tester" else build_loop(run)
        if not ok:
            set_aside(run)  # rejected code left in the folder could be committed by someone else
            failed = TaskFailed(f"{ready} did not pass. Its changes are on branch failed/{run.id}\nLogs: {run.dir}")
            failed.run, failed.key = run, ready
            raise failed
        save(spec, ready, task, run)
        print(f"{ready} passed and is committed ({Run.total} Kiro runs so far)", flush=True)
    show(tasks)
    done = all(t["done"] for t in tasks.values())
    print(f"{'ALL DONE' if done else 'BLOCKED: the rest waits for the steps above'}. Read it all: git -C {ROOT} diff {start} kiro-agents")
    return done


def draft(agent, spec, ask, judge, problem):
    """A writing loop for spec files: agent, script check, reviewer, at most 3 rounds. Returns pass or fail."""
    prepare(agent)
    run = Run(agent, f"{agent} work on spec {spec}")
    feedback = ""
    for r in range(1, MAX_ROUNDS + 1):
        fix = f"\n\nFix these problems from the last round first:\n{feedback}" if feedback else ""
        ok, said = run.kiro(agent, f"Task: {ask}{fix}", r)
        files = changed_files(run)
        if ok and agent == "designer" and not files and re.search(r"^NO UI\b", said, re.M):
            run.log("done", True, r)
            return "pass"
        outside = [x for x in files if not x.startswith(f".kiro/specs/{spec}/")]
        feedback = ""
        if not ok or not files:
            feedback = f"The {agent} stopped or wrote nothing. It said:\n{said[-3000:]}"
        elif outside:
            feedback = f"Only files in .kiro/specs/{spec}/ may change. Undo: {', '.join(outside)}"
        else:
            feedback = problem(run.cwd / ".kiro/specs" / spec)
        if not feedback:
            ok, said = run.kiro("reviewer", f"Review this spec, not code. {judge}\n\n{run.diff()[:60000]}", r, judge=True)
            feedback = "" if ok else f"Reviewer:\n{said[-5000:]}"
        if not feedback:
            commit(run, f"Spec {spec}: {agent} work")
            run.log("done", True, r)
            return "pass"
    run.log("done", False, r)
    set_aside(run)
    return "fail"


def feature(spec, idea="", feedback=""):
    """Walks the graph in LOOPS until it reaches you. Returns True when the feature is ready for your approval.
    With feedback (from approve), it starts at the plan loop and hands the planner your words."""
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]*", spec):
        sys.exit("The spec name may hold only small letters, digits and '-'.")
    home = ROOT / ".kiro/specs" / spec
    loop = "build" if (home / "tasks.md").exists() else "plan" if (home / "design.md").exists() else "design"
    if feedback and loop == "build":
        loop = "plan"
    if loop != "build" and not idea and not feedback:
        sys.exit(f"{spec} has no tasks yet. Add the idea in quotes.")
    id_, start, visits = time.strftime("%Y%m%d-%H%M%S"), sh(["git", "rev-parse", "--short", "HEAD"], ROOT)[1].strip(), {}
    news = f"The owner reviewed the result and rejected it. Their words:\n{feedback}" if feedback else ""
    goal = f"The owner's idea: {idea}" if idea else f"The goal is in .kiro/specs/{spec}/requirements.md."

    def log(result):
        OUT.mkdir(parents=True, exist_ok=True)
        with open(OUT / "loops.jsonl", "a") as f:
            f.write(json.dumps(dict(run=id_, time=time.strftime("%H:%M:%S"), spec=spec, loop=loop, result=result)) + "\n")
        draw()
        print(f"== loop {loop}: {result}", flush=True)

    def design():
        ask = (f"Write only .kiro/specs/{spec}/design.md: the UI and UX direction, layouts, class, markup and copy changes, states, and what not to change. "
               f"{goal} Stay inside the steering files. If the idea changes nothing a player sees, write no file and answer with the line 'NO UI'.")
        return draft("designer", spec, ask, "FAIL only if it conflicts with the steering files, misses the idea, or is too vague to build.", lambda d: "" if (d / "design.md").exists() else "design.md is missing.")

    def plan():
        before = {k for k, t in read_tasks((home / "tasks.md").read_text())[0].items() if t["done"]} if (home / "tasks.md").exists() else set()

        def problem(d):
            for name in ("requirements.md", "design.md", "tasks.md"):
                if not (d / name).exists():
                    return f"{name} is missing."
            try:
                tasks = read_tasks((d / "tasks.md").read_text())[0]
            except SystemExit as e:
                return str(e)
            lost = before - {k for k, t in tasks.items() if t["done"]}
            if lost:
                return f"Keep these finished tasks and their Status lines: {', '.join(sorted(lost))}"
            return "" if any(not t["done"] for t in tasks.values()) else "tasks.md has no open task."

        ask = (f"Write or update requirements.md, design.md and tasks.md in .kiro/specs/{spec}/ in this one run. Do not stop for approval and do not ask questions: "
               f"take the option that changes least and list it under 'Open questions' in requirements.md. {goal} Keep a UI direction that design.md already holds. "
               f"Never remove or rewrite a finished task. Never add a '- Status:' line yourself.{TASK_FORMAT}")
        if news:
            ask += f"\n\nThis spec came back from a later loop. Add or change open tasks so that this gets solved:\n{news}"
        return draft("planner", spec, ask, "FAIL only if it conflicts with the steering files, misses the idea, has a requirement nobody can test, or a task that is too big or names the wrong agent.", problem)

    def build():
        nonlocal news
        try:
            return "pass" if auto(spec) else "blocked"
        except TaskFailed as e:
            logs = sorted(e.run.dir.glob("*.txt"))
            news = f"Task {e.key} did not pass after {MAX_ROUNDS} rounds. The last reports:\n" + "\n".join(x.read_text()[-2500:] for x in logs[-2:])
            return "fail"

    def check():
        nonlocal news
        prepare("tester")
        run = Run("tester", f"Final check of {spec}")
        bad = run.checks(1)
        ok, said = run.kiro("reviewer", f"Task: check the whole finished feature in .kiro/specs/{spec}/. Read requirements.md and the code for it. FAIL only for a bug you can prove or a requirement that agents can still meet and is not met. Steps for the user (U1, U2...) do not count.", 1, judge=True)
        news = f"The final check found problems.\n{bad}" + ("" if ok else said[-5000:])
        run.log("done", ok and not bad, 1)
        return "pass" if ok and not bad else "fail"

    work = dict(design=design, plan=plan, build=build, check=check)
    while loop != "you":
        visits[loop] = visits.get(loop, 0) + 1
        if visits[loop] > MAX_VISITS:
            log("stopped")
            summary(spec, id_, start, f"STOPPED: the {loop} loop came back more than {MAX_VISITS} times", news)
            sys.exit(f"The {loop} loop came back more than {MAX_VISITS} times. Last problem:\n{news}")
        log("running")
        try:
            root_ready()
            within_limit(loop)
            result = work[loop]()
        except SystemExit as e:
            log("stopped")
            summary(spec, id_, start, f"STOPPED in the {loop} loop", str(e.code or ""))
            raise
        log(result)
        ready = loop == "check" and result == "pass"
        loop = LOOPS[loop][1][result]
    log("pass" if ready else "needs you")
    summary(spec, id_, start, "READY for your approval" if ready else "NEEDS YOU", "" if ready else news)
    print(f"{'READY for your approval' if ready else 'NEEDS YOU: read the lines above'} ({Run.total} Kiro runs). Read it all: git -C {ROOT} diff {start} kiro-agents")
    print(f"Summary: {OUT / (spec + '-summary.md')}\nNext: python3 scripts/agent-loop.py approve {spec}")
    return ready


def summary(spec, id_, start, result, problem=""):
    """Writes .kiro/workflow-output/<spec>-summary.md for this feature run. approve shows it."""
    rows = [json.loads(x) for x in (OUT / "loops.jsonl").read_text().splitlines()] if (OUT / "loops.jsonl").exists() else []
    path = " → ".join(f"{x['loop']}: {x['result']}" for x in rows if x["run"] == id_ and x["result"] != "running")
    try:
        tasks = table(load(spec))
    except SystemExit as e:
        tasks = str(e)
    commits = sh(["git", "log", "--oneline", f"{start}..{WORK}"], ROOT)[1].strip() or "none"
    text = (f"# {spec}: {result}\n\nRun {id_}, finished {time.strftime('%Y-%m-%d %H:%M')}, {Run.total} Kiro runs.\n\n"
            f"Loops: {path or 'none'}\n\n## Tasks\n```\n{tasks}\n```\n\n## New commits on {WORK}\n```\n{commits}\n```\n"
            + (f"\n## Last problem\n{problem[-3000:]}\n" if problem else "")
            + f"\n{len(pending())} proposed lessons wait for you.\n")
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / f"{spec}-summary.md").write_text(text)


def test_task(run):
    """A task for the tester itself. Its report may be a git-ignored file, so an empty diff is fine."""
    ok, said = run.kiro("tester", f"Task: {run.task}", 1, judge=True)
    bad = run.checks(1)
    run.log("done", ok and not bad, 1)
    print(said[-3000:] + bad)
    return ok and not bad


# ---------- improve: the self-improving UI loop ----------
# Opens the app in a frame, so headless pages can be as narrow as a phone, and clicks to the page named after '#'.
# Transitions are off because a headless screenshot can freeze one halfway.
SHOT_PAGE = """<!doctype html><style>*{margin:0;border:0}iframe{width:100vw;height:100vh}</style><iframe src="/index.html"></iframe>
<script>const f=document.querySelector('iframe');f.onload=()=>{const d=f.contentDocument,s=d.createElement('style');
s.textContent='*{transition:none!important}';d.head.append(s);setTimeout(()=>{for(const b of d.querySelectorAll('.nav__link'))
if(b.textContent.trim()===location.hash.slice(1))b.click()},900)}</script>"""
PHONE = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36"


KEEP = ("A fix changes look, layout or wording inside the target only. It never removes, hides or disables a feature, button or page, "
        "and never drops a rule in .kiro/specs or its test, even when a scope tier seems to say so: that is the owner's choice.")


def screenshots(dest):
    """Fresh screenshots of Home and Shop (guest, idle) in dest. Returns their names, or [] without a browser."""
    browsers = sorted((Path.home() / "Library/Caches/ms-playwright").glob("chromium_headless_shell-*/*/*headless*shell"))
    shutil.rmtree(dest, ignore_errors=True)
    if not browsers or not (ROOT / "node_modules").is_dir():
        print("No headless browser or node_modules: this critique reads code only.", flush=True)
        return []
    dest.mkdir(parents=True)
    with tempfile.TemporaryDirectory() as tmp:
        code, out = sh(["npx", "vite", "build", "--outDir", tmp, "--emptyOutDir"], ROOT)
        if code:
            sys.exit(f"Could not build the app for screenshots:\n{out[-2000:]}")
        (Path(tmp) / "shot.html").write_text(SHOT_PAGE)

        class Quiet(http.server.SimpleHTTPRequestHandler):
            def log_message(self, *args):
                pass

        server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=tmp))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        for page in ("Home", "Shop"):
            for w, h in ((375, 812), (768, 1024), (1280, 800)):
                sh([str(browsers[-1]), "--hide-scrollbars", "--force-prefers-reduced-motion", "--virtual-time-budget=9000",
                    *([f"--user-agent={PHONE}"] if w < 768 else []), f"--window-size={w},{h}",
                    f"--screenshot={dest / f'{page.lower()}-{w}.png'}", f"http://127.0.0.1:{server.server_port}/shot.html#{page}"], ROOT, 60)
        server.shutdown()
    return sorted(p.name for p in dest.glob("*.png"))


def give_reference(agent):
    """A git-ignored copy of the impeccable files, because agents may read only their own folder."""
    if IMPECCABLE.is_dir():
        shutil.copytree(IMPECCABLE, folder(agent) / ".kiro/workflow-output/impeccable-reference", dirs_exist_ok=True)


def read_critique(text):
    """Returns (score or None, [(agent, command, severity, fix)]). Lines naming an unknown agent or command are dropped."""
    score = re.findall(r"^\W*SCORE:\s*(\d+)\s*/\s*40", text, re.M)
    fixes = re.findall(r"^\W*FIX:\s*(\w+)\s*\|\s*(\w+)\s*\|\s*(P[0-3])\s*\|\s*(.+)$", text, re.M)
    fixes = [x for x in fixes if x[1] in UI_COMMANDS.get(x[0], ())]
    return int(score[-1]) if score and int(score[-1]) <= 40 else None, sorted(fixes, key=lambda x: x[2])[:2]


def improve(target):
    """Critique, fix, critique again. Returns True when the target reached UI_GOAL with no P0 or P1 left."""
    log, id_, before, used, serious, best, flat = OUT / "ui-scores.jsonl", time.strftime("%Y%m%d-%H%M%S"), None, [], [], -1, 0
    for n in range(1, MAX_CRITIQUES + 1):
        root_ready()
        within_limit(f"critique {n}")
        prepare("reviewer")
        give_reference("reviewer")
        shots = screenshots(folder("reviewer") / ".kiro/workflow-output/ui")
        old = [json.loads(x) for x in log.read_text().splitlines()][-12:] if log.exists() else []
        history = "\n".join(f"{x['target']}: {x['before']} to {x['score']} after {', '.join(x['used'])}" for x in old if x["used"])
        run = Run("reviewer", f"Critique: {target}")
        ok, said = run.kiro("reviewer", (
            f"Do not review code changes. Critique this part of the app as a player sees it: {target}\n"
            "Use .kiro/workflow-output/impeccable-reference/critique.md and critique-rubric.md as a read-only, headless run: no launcher, no detector, no sub-agents, no questions, no files. "
            "Steering product.md and design.md count as PRODUCT.md and DESIGN.md and win over any reference file. Score all 10 heuristics 0 to 4, honestly: never round up to reach a goal. Say in one line each what keeps a heuristic below 4, and choose fixes that remove those causes.\n"
            + (f"Open every screenshot in .kiro/workflow-output/ui/ ({', '.join(shots)}): guest, idle, reduced motion. The number is the width in px. Judge only what you can see or prove in the code.\n" if shots else "There are no screenshots. Judge only what you can prove in the code.\n")
            + (f"Earlier results, to choose commands that helped and avoid ones that did not:\n{history}\n" if history else "")
            + f"Name at most 2 fixes, the worst problems first, each small enough for one agent. {KEEP} designer edits only src/styles; frontend edits components and wording, never src/styles.\n"
            f"Commands for designer: {', '.join(UI_COMMANDS['designer'])}. For frontend: {', '.join(UI_COMMANDS['frontend'])}.\n"
            "End with these lines and nothing after them:\nSCORE: <total>/40\n"
            "FIX: <designer or frontend> | <command> | <P0 to P3> | <file, what is wrong, what it must be, how to check it>\n(no FIX line when nothing is worth changing)"), n)
        score, fixes = read_critique(said)
        run.log("done", ok and score is not None, n)
        if not ok or score is None:
            sys.exit(f"The critique gave no score. Read {run.dir}")
        with open(log, "a") as f:
            f.write(json.dumps(dict(run=id_, time=time.strftime("%Y-%m-%d %H:%M"), target=target, before=before, score=score, used=used, fixes=[" | ".join(x) for x in fixes])) + "\n")
        draw()
        print(f"== critique {n}: {score}/40" + "".join(f"\n   {' | '.join(x)}" for x in fixes), flush=True)
        bad = [x for x in fixes if x[2] in ("P0", "P1")]
        serious += [f"{x[1]}: {x[3]}" for x in bad]
        good = score >= UI_GOAL and not bad
        flat, best = (0, score) if score > best else (flat + 1, best)  # one point down is noise, two flat rounds are not
        why = ("the goal is reached" if good else "nothing left to fix" if not fixes else "two rounds in a row did not beat the best score" if flat == 2
               else f"{MAX_CRITIQUES} critiques" if n == MAX_CRITIQUES else "")
        if why:
            break
        before, used = score, []
        for agent, command, severity, fix in fixes:
            within_limit(f"the {command} fix")
            prepare(agent)
            give_reference(agent)
            job = Run(agent, f"Use impeccable's '{command}' (.kiro/workflow-output/impeccable-reference/{command}.md, no launcher, no questions) on {target}. Steering files win over it. {KEEP} Fix only this {severity}: {fix}")
            if build_loop(job):
                guard(job, f"the {command} fix")
                commit(job, f"UI {command}: {target[:60]}")
                used.append(command)
            else:
                set_aside(job)
        if not used:
            why = "no fix passed"
            break
    if serious:
        propose_lessons(run, serious, n, who="all", what="A UX critique found these problems in screens the agents called finished.")
    print(f"STOPPED: {why}. Last score {score}/40 ({Run.total} Kiro runs). Scores: {log}")
    return good


def ask(question):
    """One letter from you. Typing nothing, or no terminal, counts as no answer."""
    try:
        return input(f"\n{question} ").strip().lower()[:1]
    except EOFError:
        return ""


# ---------- lessons: you decide which ones every agent learns ----------
SEEN = re.compile(r"\s*\(seen (\d+)x(?: by ([\w, ]+))?\)\s*$")
LEARNED = "\n\nRules learned from past runs:"


def pending():
    """Proposed lessons not yet decided: [(heading, agent, rule)]."""
    items, head, agent = [], "", "all"
    for line in PROPOSED.read_text().splitlines() if PROPOSED.exists() else ():
        m = re.match(r"^## \S+ (\w+): ?(.*)$", line)
        if m:
            head, agent = line[3:], m[1]
        elif line.startswith("- ") and line[2:].strip():
            items.append((head, agent, line[2:].strip()))
    return items


def parse_lesson(line):
    """'- rule (seen 2x by frontend, tester)' -> (rule, 2, {'frontend', 'tester'})."""
    m = SEEN.search(line)
    rule = (line[2:m.start()] if m else line[2:]).strip()
    return rule, int(m[1]) if m else 1, set(filter(None, (m[2] or "").replace(" ", "").split(","))) if m else set()


def lesson_line(rule, n, agents):
    return f"- {rule} (seen {n}x" + (f" by {', '.join(sorted(agents))})" if agents else ")")


def promote(rule, agents):
    """Offers a lesson seen PROMOTE_AT times as a permanent rule in each agent's prompt. True when you accept."""
    names = sorted(p.stem for p in (ROOT / ".kiro/agents").glob("*.json"))
    targets = names if "all" in agents or not agents else [a for a in names if a in agents]
    if not targets:
        return False
    changes = []
    for name in targets:
        path = ROOT / ".kiro/agents" / f"{name}.json"
        data = json.loads(path.read_text())
        old = data.get("prompt", "")
        new = old + ("" if LEARNED in old else LEARNED) + f"\n- {rule}"
        changes.append((path, data, new))
        diff = difflib.unified_diff(old.splitlines(), new.splitlines(), f"{name} prompt", f"{name} prompt", lineterm="", n=1)
        print("\n".join(diff))
    if ask(f"This lesson is seen {PROMOTE_AT} times. Make it a permanent rule for {', '.join(targets)} and remove it from lessons.md? [y/n]") != "y":
        return False
    for path, data, new in changes:
        data["prompt"] = new
        path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")
    return True


def review_lessons():
    """Asks about each proposed lesson. Returns True when lessons.md or an agent prompt changed."""
    items = pending()
    if not items:
        print("No proposed lessons.")
        return False
    lines, changed, later = LESSONS.read_text().splitlines(), False, []
    print(f"\n{len(items)} proposed lessons. Agents read every lesson you add, so keep only rules worth following every time.")
    for i, (head, agent, rule) in enumerate(items):
        known = [(j, *parse_lesson(x)) for j, x in enumerate(lines) if x.startswith("- ")]
        score = lambda k: difflib.SequenceMatcher(None, k[1].lower(), rule.lower()).ratio()
        close = max(known, key=score, default=None)
        close = close if close and score(close) >= 0.35 else None
        print(f"\n[{i + 1}/{len(items)}] for {agent} (from {head[:90]})\n  {rule}")
        if close:
            print(f"  Closest lesson already there:\n  {close[1]}")
        a = ask("[y] add  " + ("[m] same as the closest one  " if close else "") + "[n] drop  [l] later")
        if a == "y":
            lines.append(lesson_line(rule, 1, {agent}))
            changed = True
        elif a == "m" and close:
            j, old, n, agents = close
            n, agents = n + 1, agents | {agent}
            changed = True
            if n >= PROMOTE_AT and promote(old, agents):
                lines[j] = None
            else:
                lines[j] = lesson_line(old, n, agents)
            lines = [x for x in lines if x is not None]
        elif a != "n":  # l, no answer, or a typo: keep it and the rest for later
            later = items[i:]
            break
    if changed:
        LESSONS.write_text("\n".join(lines) + "\n")
        count = sum(x.startswith("- ") for x in lines)
        if count > 20:
            print(f"lessons.md has {count} lessons. Its own rule says keep it under 20: merge or delete some.")
    PROPOSED.write_text("".join(f"\n## {h}\n- {r}\n" for h, _, r in later))
    print(f"{len(later)} lessons left for later." if later else "All proposed lessons decided.")
    return changed


def commit_lessons(why):
    sh(["git", "add", str(LESSONS), str(ROOT / ".kiro/agents")], ROOT)
    code, out = sh(["git", "commit", "-q", "-m", why], ROOT)
    if code:
        sys.exit(f"Could not commit the lessons:\n{out}")


# ---------- approve: the only way into main ----------
def loop_running():
    """Other agent-loop runs on this computer. Approving while one commits would merge half a task."""
    if not shutil.which("pgrep"):
        return set()
    # Only a Python process whose script is agent-loop.py, not a shell or editor that mentions it.
    code, out = sh(["pgrep", "-f", r"^[^ ]*[Pp]ython[^ ]* ([^ ]+ )?[^ ]*agent-loop\.py (auto|feature|improve|approve|frontend|backend|designer|animator|planner) "], ROOT)
    return {int(x) for x in out.split() if x.isdigit()} - {os.getpid(), os.getppid()}


def read_feedback():
    print("What is wrong? Be specific (what you saw, where, what you expected). Finish with an empty line:")
    lines = []
    while True:
        try:
            line = input()
        except EOFError:
            break
        if not line.strip():
            break
        lines.append(line)
    return "\n".join(lines).strip()


def give_feedback(spec, text):
    """Saves your feedback in the spec, commits it, and has the reviewer turn it into proposed lessons."""
    path = ROOT / ".kiro/specs" / spec / "feedback.md"
    path.parent.mkdir(parents=True, exist_ok=True)
    first = not path.exists()
    with open(path, "a") as f:
        f.write(("# Owner feedback\n" if first else "") + f"\n## {time.strftime('%Y-%m-%d %H:%M')}\n{text}\n")
    for cmd in (["git", "add", str(path)], ["git", "commit", "-q", "-m", f"Feedback on {spec}"]):
        code, out = sh(cmd, ROOT)
        if code:
            sys.exit(f"Could not commit the feedback:\n{out}")
    prepare("reviewer")
    run = Run("reviewer", f"Your feedback on {spec}")
    propose_lessons(run, [text], 1, who="all", what="This is what the owner found wrong in a feature the agents called finished.")


def approve(spec):
    """Shows what kiro-agents adds to main and lets you merge it, reject it with feedback, or stop."""
    root_ready()
    if loop_running():
        sys.exit("An agent loop is still running. Wait for it to finish, then approve.")
    remote = sh(["git", "remote", "get-url", REMOTE], ROOT)[0] == 0
    if remote:
        code, out = sh(["git", "fetch", "-q", REMOTE, MAIN], ROOT)
        if code:
            sys.exit(f"Could not fetch {REMOTE}/{MAIN}:\n{out}")
    base = f"{REMOTE}/{MAIN}" if remote else MAIN
    if sh(["git", "rev-parse", "-q", "--verify", base], ROOT)[0]:
        sys.exit(f"There is no {base} branch to merge into.")
    while True:
        ahead = int(sh(["git", "rev-list", "--count", f"{base}..{WORK}"], ROOT)[1].strip() or 0)
        if not ahead:
            print(f"Nothing to approve: {base} already has everything on {WORK}.")
            return True
        report = OUT / f"{spec}-summary.md"
        print(report.read_text() if report.exists() else f"No summary for {spec} yet. A feature run writes one.")
        print(f"\n{ahead} commits on {WORK} that {base} does not have:")
        print(sh(["git", "log", "--oneline", "-20", f"{base}..{WORK}"], ROOT)[1].rstrip() + ("\n..." if ahead > 20 else ""))
        print(sh(["git", "diff", "--stat", f"{base}...{WORK}"], ROOT)[1][-4000:])
        if pending():
            print(f"{len(pending())} proposed lessons wait. You decide on them after y.")
        a = ask(f"[y] merge into {MAIN} and push  [d] full diff  [f] reject with feedback  [s] stop")
        if a == "d":
            subprocess.run(["git", "--no-pager", "diff", f"{base}...{WORK}"], cwd=ROOT)
        elif a == "f":
            text = read_feedback()
            if text:
                give_feedback(spec, text)
                feature(spec, feedback=text)
        elif a == "y":
            if review_lessons():
                commit_lessons(f"Lessons from {spec}")
            return merge_and_push(spec, base, remote)
        else:
            print("Stopped. Nothing changed.")
            return False


def merge_and_push(spec, base, remote):
    """Merges kiro-agents into main in a temporary folder, checks it there, and pushes only if the checks pass."""
    tmp = Path(tempfile.mkdtemp(prefix="kiroween-approve-"))
    wt = tmp / "main"
    try:
        code, out = sh(["git", "worktree", "add", "-q", "--detach", str(wt), base], ROOT)
        if code:
            sys.exit(f"Could not open {base} in a temporary folder:\n{out}")
        code, out = sh(["git", "merge", "--no-ff", "-q", "-m", f"Approve {spec}: merge {WORK} into {MAIN}", WORK], wt)
        if code:
            sh(["git", "merge", "--abort"], wt)
            print(f"Merging {WORK} into {MAIN} conflicts. Nothing was pushed:\n{out}")
            return False
        if (ROOT / "node_modules").is_dir():
            (wt / "node_modules").symlink_to(ROOT / "node_modules")
        print(f"Running {' and '.join(COMMANDS)} on the merged result...", flush=True)
        bad = ""
        for c in COMMANDS:
            code, out = sh(c.split(), wt)
            if code:
                bad += f"`{c}` failed (exit {code}):\n{out[-4000:]}\n"
        if bad:
            print(f"{bad}\n{MAIN} is unchanged and nothing was pushed: the merged result fails its checks.")
            return False
        sha = sh(["git", "rev-parse", "HEAD"], wt)[1].strip()
        if remote:
            code, out = sh(["git", "push", "-q", REMOTE, f"{sha}:refs/heads/{MAIN}"], ROOT)
            if code:
                print(f"Push failed, nothing changed on {REMOTE}:\n{out}")
                return False
        local = sh(["git", "rev-parse", "-q", "--verify", MAIN], ROOT)[0] == 0
        checked_out = f"branch refs/heads/{MAIN}" in sh(["git", "worktree", "list", "--porcelain"], ROOT)[1]
        if local and sh(["git", "merge-base", "--is-ancestor", MAIN, sha], ROOT)[0]:
            print(f"Your local {MAIN} has commits that are not in the merge, so it was left as it is.")
        elif checked_out:
            print(f"Your local {MAIN} is open in a folder, so update it there with: git pull")
        else:
            sh(["git", "update-ref", f"refs/heads/{MAIN}", sha], ROOT)
        print(f"APPROVED: {MAIN} is now {sha[:7]}" + (f" and pushed to {REMOTE}." if remote else "."))
        return True
    finally:
        sh(["git", "worktree", "remove", "--force", str(wt)], ROOT)
        shutil.rmtree(tmp, ignore_errors=True)


def main():
    if sys.argv[1:] == ["graph"]:
        draw()
        return print(OUT / "graph.html")
    if len(sys.argv) == 3 and sys.argv[1] == "approve":
        sys.exit(0 if approve(sys.argv[2]) else 1)
    if sys.argv[1:] == ["lessons"]:
        root_ready()
        if review_lessons():
            commit_lessons("Lessons from past runs")
        return
    if len(sys.argv) == 3 and sys.argv[1] == "tasks":
        return show(load(sys.argv[2]))
    if len(sys.argv) == 3 and sys.argv[1] == "auto":
        return auto(sys.argv[2])
    if len(sys.argv) == 3 and sys.argv[1] == "improve":
        sys.exit(0 if improve(sys.argv[2]) else 2)
    if len(sys.argv) in (3, 4) and sys.argv[1] == "feature":
        ready = feature(*sys.argv[2:])
        if ready and sys.stdin.isatty() and ask("Review and approve it now? [y/n]") == "y":
            ready = approve(sys.argv[2])
        sys.exit(0 if ready else 2)
    if len(sys.argv) != 3 or sys.argv[1] not in (*BUILDERS, "planner"):
        sys.exit(__doc__)
    agent, task = sys.argv[1:]
    cwd = folder(agent)
    prepare(agent)
    run = Run(agent, task)
    if agent == "planner":
        ok, said = run.kiro("planner", f"{task}\n\nYou cannot ask questions in this run. Put them under 'Open questions' at the top of requirements.md.{TASK_FORMAT}", 1)
        ok = ok and bool(run.diff().strip())
        run.log("done", ok, 1)
        print(said[-3000:])
    else:
        ok = build_loop(run)
    print(f"{'PASSED' if ok else 'NOT PASSED'}. Read the diff: git -C {cwd} diff HEAD\nGraph: {OUT / 'graph.html'}\nLogs: {run.dir}")
    sys.exit(0 if ok else 1)


def prepare(agent):
    """Checks the agent's folder is ready and brings it up to date with kiro-agents."""
    cwd = folder(agent)
    if not cwd.is_dir():
        sys.exit(f"No folder {cwd}")
    if not shutil.which("kiro-cli"):
        sys.exit("kiro-cli is not installed")
    if sh(["git", "status", "--porcelain", *NO_FINDER], cwd)[1].strip():
        sys.exit(f"{cwd} has uncommitted changes. Commit or restore them first.")
    code, out = sh(["git", "merge", "--ff-only", "kiro-agents"], cwd)
    if code:
        sys.exit(f"{agent} cannot fast-forward to kiro-agents. Merge it first.\n{out}")
    if not json.loads((cwd / f".kiro/agents/{agent}.json").read_text()).get("permissions"):
        sys.exit(f"{agent} has no permission rules, so Kiro would refuse its edits. Add them first.")
    if shutil.which("graphify"):
        sh(["graphify", "update", "."], cwd)  # local code map the agents can query, no credits


if __name__ == "__main__":
    main()
