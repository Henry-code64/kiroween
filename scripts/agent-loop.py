#!/usr/bin/env python3
"""Runs the project agents as a bounded loop, draws the work as a graph, and collects lessons.

  python3 scripts/agent-loop.py frontend "Do task 1 of .kiro/specs/<name>/tasks.md"
  python3 scripts/agent-loop.py planner "Spec this feature: ..."     (one run, then you approve)
  python3 scripts/agent-loop.py graph                                (redraw only, no credits)

One round: builder, then npm test and npm run build (run by this script), then reviewer, then
tester, then the two commands again. It stops when all pass, or after 3 rounds. At most 10 Kiro
runs per task. It never commits, merges, pushes or edits agent rules: you read the diff and decide.

Each agent works in ../kiroween-agents/<name>. Output goes to .kiro/workflow-output/ (git ignores it):
graph.html, runs.jsonl, lessons-proposed.md and one folder of full logs per run.
Self-improving: a run that needed more than one round ends with proposed lessons. Copy the good
ones into .kiro/steering/lessons.md and commit it; every agent reads that file from then on.
"""
import html
import json
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / ".kiro/workflow-output"
BUILDERS = ("frontend", "backend", "designer", "animator")
MAX_ROUNDS = 3
AGENT_TIMEOUT_S = 15 * 60
COMMANDS = ("npm test", "npm run build")
HOW = (
    "\n\nRules for this run: work only in this folder. Run shell commands exactly as your rules list them, "
    "one per call, with no pipes, '2>&1', 'cd', ';' or '&&'. If a command is refused, do not retry it: the loop "
    "script runs npm test and npm run build itself."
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


class Run:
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
        raw = re.sub(r"\x1b\[[0-9;?]*[a-zA-Z]", "", raw)
        self.n += 1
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


def build_loop(run):
    feedback = ""
    history = []
    for r in range(1, MAX_ROUNDS + 1):
        fix = f"\n\nFix these problems from the last round first:\n{feedback}" if feedback else ""
        ok, said = run.kiro(run.agent, f"Task: {run.task}{fix}\n\nEnd with the files you changed.", r)
        diff = run.diff()
        if not ok or not diff.strip():
            feedback = f"The {run.agent} agent stopped or changed nothing. It said:\n{said[-3000:]}"
        else:
            feedback = run.checks(r)
        if not feedback:
            shown = diff[:60000] + ("\n[diff cut here, read the files for the rest]" if len(diff) > 60000 else "")
            ok, said = run.kiro("reviewer", f"Review this change for: {run.task}\n\n{shown}", r, judge=True)
            feedback = "" if ok else f"Reviewer:\n{said[-5000:]}"
        if not feedback:
            ok, said = run.kiro("tester", f"Test this work against its spec: {run.task}. Add missing tests. The script runs npm test and npm run build after you. FAIL only for a requirement that is not met.", r, judge=True)
            feedback = "" if ok else f"Tester:\n{said[-5000:]}\n"
            feedback += run.checks(r)
        if not feedback:
            break
        history.append(f"Round {r}: {feedback}")
    run.log("done", not feedback, r)
    if history:
        propose_lessons(run, history, r)
    return not feedback


def propose_lessons(run, history, round_):
    ok, said = run.kiro("reviewer", "Do not review code now. These are the problems from one agent run. Write at most 2 short, general rules that would have prevented them, each on a line starting with '- '. Write 'none' if they are one-off mistakes.\n\n" + "\n\n".join(h[:3000] for h in history), round_, step="lessons")
    lines = [x for x in said.splitlines() if x.startswith("- ")][:2] if ok else []
    if lines:
        with open(OUT / "lessons-proposed.md", "a") as f:
            f.write(f"\n## {run.id} {run.agent}: {run.task[:100]}\n" + "\n".join(lines) + "\n")
        print(f"Proposed lessons: {OUT / 'lessons-proposed.md'}")


def draw():
    """graph.html: the agents as a graph coloured by the latest run, and every run in a table."""
    log = OUT / "runs.jsonl"
    rows = [json.loads(x) for x in log.read_text().splitlines()] if log.exists() else []
    last = [x for x in rows if x["run"] == rows[-1]["run"]] if rows else []
    state = {x["step"]: x["ok"] for x in last}
    builder = last[0]["builder"] if last and last[0]["builder"] in BUILDERS else "builder"
    colour = lambda s: {True: "#2e7d4f", False: "#b3402e", None: "#a8740a"}[state[s]] if s in state else "#4a4a5a"
    nodes = [("planner", "planner"), ("you", "you approve"), (builder, builder), ("checks", "test + build"), ("reviewer", "reviewer"), ("tester", "tester"), ("done", "ready for you")]
    svg = ""
    for i, (key, label) in enumerate(nodes):
        x = 10 + i * 140
        svg += f'<rect x="{x}" y="70" width="110" height="44" rx="6" fill="{colour(key)}"/><text x="{x + 55}" y="97">{label}</text>'
        if i:
            svg += f'<path d="M{x - 30} 92H{x - 4}" marker-end="url(#a)"/>'
    svg += '<path d="M765 70V35H345V66" marker-end="url(#a)"/><text x="555" y="27">problems go back, at most 3 rounds</text>'
    svg += '<path d="M905 114V160H65V118" marker-end="url(#a)"/><text x="485" y="180">lessons you approve reach every agent</text>'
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
    (OUT / "graph.html").write_text(f"""<!doctype html><html lang="en"><meta charset="utf-8"><meta http-equiv="refresh" content="10"><title>Agent loop</title>
<style>body{{font:16px system-ui;background:#16161e;color:#eee;margin:24px}}svg{{width:100%;max-width:1000px}}text{{fill:#fff;font-size:14px;text-anchor:middle}}path{{stroke:#aaa;fill:none;stroke-width:2}}td,th{{text-align:left;padding:6px 12px;border-bottom:1px solid #444}}</style>
<h1>Agent loop</h1><p>Latest run. Green: passed. Red: failed. Amber: running. Grey: not reached.</p>
<svg viewBox="0 0 980 195" role="img" aria-label="Planner, you, builder, checks, reviewer, tester, you. Problems go back to the builder."><defs><marker id="a" markerWidth="6" markerHeight="6" refX="4" refY="3" orient="auto"><path d="M0 0L5 3L0 6" /></marker></defs>{svg}</svg>
<h2>Runs</h2><p>Fewer rounds over time means the lessons are working.</p>
<table><tr><th>Run<th>Agent<th>Task<th>Rounds<th>Refused commands<th>Result</tr>{table}</table></html>""")


def main():
    if sys.argv[1:] == ["graph"]:
        draw()
        return print(OUT / "graph.html")
    if len(sys.argv) != 3 or sys.argv[1] not in (*BUILDERS, "planner"):
        sys.exit(__doc__)
    agent, task = sys.argv[1:]
    cwd = folder(agent)
    if not cwd.is_dir():
        sys.exit(f"No folder {cwd}")
    if not shutil.which("kiro-cli"):
        sys.exit("kiro-cli is not installed")
    if sh(["git", "status", "--porcelain"], cwd)[1].strip():
        sys.exit(f"{cwd} has uncommitted changes. Commit or restore them first.")
    code, out = sh(["git", "merge", "--ff-only", "kiro-agents"], cwd)
    if code:
        sys.exit(f"{agent} cannot fast-forward to kiro-agents. Merge it first.\n{out}")
    if not json.loads((cwd / f".kiro/agents/{agent}.json").read_text()).get("permissions"):
        sys.exit(f"{agent} has no permission rules, so Kiro would refuse its edits. Add them first.")
    if shutil.which("graphify"):
        sh(["graphify", "update", "."], cwd)  # local code map the agents can query, no credits
    run = Run(agent, task)
    if agent == "planner":
        ok, said = run.kiro("planner", f"{task}\n\nYou cannot ask questions in this run. Put them under 'Open questions' at the top of requirements.md.", 1)
        ok = ok and bool(run.diff().strip())
        run.log("done", ok, 1)
        print(said[-3000:])
    else:
        ok = build_loop(run)
    print(f"{'PASSED' if ok else 'NOT PASSED'}. Read the diff: git -C {cwd} diff HEAD\nGraph: {OUT / 'graph.html'}\nLogs: {run.dir}")
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
