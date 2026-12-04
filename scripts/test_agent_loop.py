"""Runs agent-loop.py auto, feature and approve in throwaway repos with fake kiro-cli and npm. No credits: python3 scripts/test_agent_loop.py"""
import json
import os
import shutil
import subprocess
import tempfile
from pathlib import Path

SCRIPT = Path(__file__).with_name("agent-loop.py")
FAKE_KIRO = """#!/usr/bin/env python3
import pathlib, sys, time
agent, prompt = sys.argv[sys.argv.index("--agent") + 1], sys.argv[-1]
spec = pathlib.Path(".kiro/specs/new")
if agent == "designer":
    if "Plain" in prompt: print("NO UI")
    else:
        spec.mkdir(parents=True); (spec / "design.md").write_text("look")
if agent == "planner":
    spec.mkdir(parents=True, exist_ok=True)
    tasks = spec / "tasks.md"
    old = tasks.read_text() if tasks.exists() else "**T1. " + ("Reject" if "Hard" in prompt else "Work") + "**\\n- Agent: backend\\n"
    if "did not pass" in prompt: old = old.replace("Reject", "Fixed")
    if "final check found" in prompt: old += "**T9. Gap**\\n- Agent: frontend\\n"
    tasks.write_text(old)
    (spec / "design.md").write_text("look and code")
    (spec / "requirements.md").write_text("GAP" if "Gappy" in prompt or "final check found" in prompt else "ok")
if agent in ("frontend", "backend"):
    name = "package.json" if "Bad" in prompt else agent + ".txt"
    with open(name, "a") as f: f.write("work\\n")
    if "Styles only" not in prompt: pathlib.Path("src").mkdir(exist_ok=True); open(f"src/{agent}.ts", "a").write("work\\n")
if "Outage" in prompt and not pathlib.Path("../outage").exists():
    pathlib.Path("../outage").write_text("")
    sys.exit('Error: (code -32000): {"retryErrorType":"SERVER_ERROR"}')
if agent == "tester" and "Shaky" in prompt:
    if "Repair only" in prompt: pathlib.Path("shaky.test").unlink(missing_ok=True)
    else: pathlib.Path("shaky.test").write_text("bad")
if "Critique this part" in prompt:
    n = len(list(pathlib.Path.cwd().glob("frontend.txt")))
    if "Vague" in prompt: print("Looks fine")
    else: print(f"SCORE: {20 if 'Stuck' in prompt else 20 + 15 * n}/40" + ("" if n and "Stuck" not in prompt else "\\nFIX: frontend | clarify | P1 | a.tsx: say it plainly\\nFIX: designer | overdrive | P0 | shaders"))
if prompt.startswith(("Task:", "Do not review")): time.sleep(1.1)  # run ids are per second
print("I did it")
bad = "Reject" in prompt and "Review this change" in prompt
if "check the whole" in prompt: bad = "GAP" in (spec / "requirements.md").read_text() and "T9" not in (spec / "tasks.md").read_text()
if "owner found wrong" in prompt: print("- Click every button you add before calling it done.")
print("VERDICT: FAIL" if agent == "reviewer" and bad else "VERDICT: PASS")
"""
TASKS = """- U1. Do a thing
**T1. First** (R1)
- Agent: backend
**T2. Second** (R1; needs T1)
- Agent: frontend
**T3. Check** (R1)
- Agent: tester
- Depends on: T2
**T4. Later** (R1)
- Agent: backend
- Depends on: T1, and user step U1
**T5. Old:** dropped
"""


AGENTS = ("frontend", "backend", "tester", "designer", "planner", "reviewer")


def scenario(tasks, *command):
    """Returns (exit code, output, commit titles on kiro-agents, tasks.md after the run)."""
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp).resolve()
        root, bin_ = tmp / "app", tmp / "bin"
        bin_.mkdir()
        for name, body in (("kiro-cli", FAKE_KIRO), ("npm", "#!/bin/sh\n[ ! -e shaky.test ]\n"), ("graphify", "#!/bin/sh\nexit 0\n")):
            (bin_ / name).write_text(body)
            (bin_ / name).chmod(0o755)
        (root / "scripts").mkdir(parents=True)
        shutil.copy(SCRIPT, root / "scripts")
        (root / ".DS_Store").write_text("a")
        (root / ".gitignore").write_text(".kiro/workflow-output/\n")
        (root / ".kiro/agents").mkdir(parents=True)
        for a in AGENTS:
            (root / f".kiro/agents/{a}.json").write_text('{"permissions": {"rules": []}}')
        spec = root / ".kiro/specs/demo/tasks.md"
        spec.parent.mkdir(parents=True)
        spec.write_text(tasks)
        env = {**os.environ, "PATH": f"{bin_}:{os.environ['PATH']}", "GIT_CONFIG_GLOBAL": "/dev/null"}
        for k in ("AUTHOR", "COMMITTER"):
            env |= {f"GIT_{k}_NAME": "Test", f"GIT_{k}_EMAIL": "test@example.com"}

        def git(*args):
            return subprocess.run(["git", *args], cwd=root, env=env, check=True, capture_output=True, text=True).stdout

        git("init", "-q", "-b", "kiro-agents")
        git("add", "-A")
        git("commit", "-qm", "start")
        for a in AGENTS:
            git("worktree", "add", "-q", "-b", f"agent/{a}", str(tmp / "kiroween-agents" / a))
        (root / ".DS_Store").write_text("b")
        p = subprocess.run(["python3", "scripts/agent-loop.py", *(command or ("auto", "demo"))], cwd=root, env=env, capture_output=True, text=True)
        return p.returncode, p.stdout + p.stderr, git("log", "--format=%s").splitlines(), spec.read_text() + git("branch", "--list", "failed/*")


code, out, log, after = scenario(TASKS)
assert code == 0 and "BLOCKED" in out, out
assert log == ["Check (demo T3)", "Second (demo T2)", "First (demo T1)", "start"], log
assert after.count("- Status: done") == 3, after

code, out, log, _ = scenario(TASKS.replace("U1. Do", "U1. Done: did"))
assert code == 0 and "ALL DONE" in out and len(log) == 5, out

code, out, log, after = scenario(TASKS.replace("First", "Reject"))
assert code and "T1 did not pass" in out and log == ["start"] and "failed/" in after, out

code, out, log, _ = scenario(TASKS.replace("First", "Shaky"))
assert code == 0 and "round 2" not in out and "First (demo T1)" not in log and "Shaky (demo T1)" in log, out

code, out, log, _ = scenario(TASKS.replace("First", "Outage"))
assert code == 0 and "Trying again" in out and "round 2" not in out and "Outage (demo T1)" in log, out

code, out, log, _ = scenario(TASKS.replace("First", "Bad"))
assert code and "protected files changed" in out and log == ["start"], out

code, out, log, _ = scenario("".join(f"**T{i}. Many**\n- Agent: backend\n" for i in range(1, 15)))
assert code and "Stopped at the limit" in out and len(log) == 12, (out, log)

code, out, log, _ = scenario(TASKS.replace("Agent: frontend", "Agent: backend, then frontend"))
assert code and "exactly one agent" in out and log == ["start"], out

def path(out):
    """The loops a feature run went through, in order."""
    return [x.split(" ", 2)[2] for x in out.splitlines() if x.startswith("== loop ") and not x.endswith("running")]


code, out, log, _ = scenario(TASKS, "feature", "new", "Plain idea")
assert code == 0 and path(out) == ["design: pass", "plan: pass", "build: pass", "check: pass", "you: pass"], out
assert log == ["Work (new T1)", "Spec new: planner work", "start"], log
assert "Summary: " in out and "new-summary.md" in out and "approve new" in out, out

code, out, log, _ = scenario(TASKS, "feature", "new", "Gappy idea")
assert code == 0 and path(out)[3:] == ["check: fail", "plan: pass", "build: pass", "check: pass", "you: pass"], out
assert "Gap (new T9)" in log and "Spec new: designer work" in log, log

code, out, log, after = scenario(TASKS, "feature", "new", "Hard idea")
assert code == 0 and path(out)[2:5] == ["build: fail", "plan: pass", "build: pass"], out
assert "failed/" in after and "Fixed (new T1)" in log and not any("Failed attempt" in x for x in log), (after, log)

code, out, log, _ = scenario(TASKS, "feature", "demo")
assert code == 2 and path(out) == ["build: blocked", "you: needs you"] and "NEEDS YOU" in out, out

code, out, log, _ = scenario(TASKS, "feature", "new")
assert code and "Add the idea" in out and log == ["start"], out


# improve: one fix raises the score to the goal, the not-allowed command is dropped, and the fix is committed.
code, out, log, _ = scenario(TASKS, "improve", "Home")
assert code == 0 and "critique 1: 20/40" in out and "critique 2: 35/40" in out and "goal is reached" in out, out
assert log == ["UI clarify: Home", "start"] and "overdrive" not in out, (out, log)

code, out, log, _ = scenario(TASKS, "improve", "Stuck page")
assert code == 2 and "two rounds in a row" in out and len(log) == 3, (out, log)

code, out, log, _ = scenario(TASKS, "improve", "Vague page")
assert code and "gave no score" in out and log == ["start"], (out, log)


def approve(answers, lessons="", proposed="", npm_exit=0, ahead=True):
    """Runs approve with typed answers. Returns (exit code, output, commit titles on the remote main, files)."""
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp).resolve()
        root, bin_, remote = tmp / "app", tmp / "bin", tmp / "remote.git"
        bin_.mkdir()
        for name, body in (("kiro-cli", FAKE_KIRO), ("npm", "#!/bin/sh\nexit ${NPM_EXIT:-0}\n"), ("graphify", "#!/bin/sh\nexit 0\n")):
            (bin_ / name).write_text(body)
            (bin_ / name).chmod(0o755)
        (root / "scripts").mkdir(parents=True)
        shutil.copy(SCRIPT, root / "scripts")
        (root / ".gitignore").write_text(".kiro/workflow-output/\n")
        (root / ".kiro/agents").mkdir(parents=True)
        for a in AGENTS:
            (root / f".kiro/agents/{a}.json").write_text(json.dumps({"name": a, "prompt": f"You are {a}.", "permissions": {"rules": []}}, indent=2) + "\n")
        (root / ".kiro/steering").mkdir()
        (root / ".kiro/steering/lessons.md").write_text("# Lessons\n\n- An old rule.\n" + lessons)
        (root / ".kiro/specs/demo").mkdir(parents=True)
        (root / ".kiro/specs/demo/tasks.md").write_text(TASKS)
        env = {**os.environ, "PATH": f"{bin_}:{os.environ['PATH']}", "GIT_CONFIG_GLOBAL": "/dev/null", "NPM_EXIT": str(npm_exit)}
        for k in ("AUTHOR", "COMMITTER"):
            env |= {f"GIT_{k}_NAME": "Test", f"GIT_{k}_EMAIL": "test@example.com"}

        def git(*args, cwd=root):
            return subprocess.run(["git", *args], cwd=cwd, env=env, check=True, capture_output=True, text=True).stdout

        git("init", "-q", "--bare", str(remote))
        git("init", "-q", "-b", "main")
        git("add", "-A")
        git("commit", "-qm", "start")
        git("remote", "add", "origin", str(remote))
        git("push", "-q", "origin", "main")
        git("checkout", "-q", "-b", "kiro-agents")
        for a in AGENTS:
            git("worktree", "add", "-q", "-b", f"agent/{a}", str(tmp / "kiroween-agents" / a))
        if ahead:
            (root / "feature.txt").write_text("new work\n")
            git("add", "-A")
            git("commit", "-qm", "Agent work")
        if proposed:
            (root / ".kiro/workflow-output").mkdir()
            (root / ".kiro/workflow-output/lessons-proposed.md").write_text(proposed)
        p = subprocess.run(["python3", "scripts/agent-loop.py", "approve", "demo"], cwd=root, env=env, input=answers, capture_output=True, text=True)
        files = {x: (root / x).read_text() for x in (".kiro/steering/lessons.md", ".kiro/agents/frontend.json", ".kiro/specs/demo/feedback.md", ".kiro/workflow-output/lessons-proposed.md") if (root / x).exists()}
        files["branch"] = git("branch", "--show-current")
        files["worktrees"] = git("worktree", "list")
        return p.returncode, p.stdout + p.stderr, git("log", "--format=%s", "main", cwd=remote).splitlines(), files


PROPOSED = "\n## 20261203-010101 frontend: Do task T1\n- Check disabled states too.\n"

# Stop: nothing changes.
code, out, main, files = approve("s\n")
assert code == 1 and main == ["start"] and "1 commits on kiro-agents" in out and "Stopped" in out, out

# Approve with a new lesson: the lesson is committed, merged, checked and pushed. Your folder stays on kiro-agents.
code, out, main, files = approve("y\ny\n", proposed=PROPOSED)
assert code == 0 and "APPROVED" in out, out
assert main[0] == "Approve demo: merge kiro-agents into main" and sorted(main[1:]) == ["Agent work", "Lessons from demo", "start"], main
assert "- Check disabled states too. (seen 1x by frontend)" in files[".kiro/steering/lessons.md"], files
assert files["branch"].strip() == "kiro-agents" and "kiroween-approve" not in files["worktrees"], files
assert "- " not in files[".kiro/workflow-output/lessons-proposed.md"], files

# Failing checks on the merged result: nothing is pushed.
code, out, main, files = approve("y\n", npm_exit=1)
assert code == 1 and main == ["start"] and "fails its checks" in out, out
assert "kiroween-approve" not in files["worktrees"], files

# A lesson seen for the third time becomes a rule in the agent's prompt and leaves lessons.md.
code, out, main, files = approve("y\nm\ny\n", lessons="- Check disabled states. (seen 2x by frontend)\n", proposed=PROPOSED)
assert code == 0 and "seen 3 times" in out, out
assert "Rules learned from past runs:\\n- Check disabled states." in files[".kiro/agents/frontend.json"], files
assert "disabled" not in files[".kiro/steering/lessons.md"] and "An old rule" in files[".kiro/steering/lessons.md"], files
assert '"name": "frontend"' in files[".kiro/agents/frontend.json"] and main[0].startswith("Approve demo"), (files, main)

# A repeat that is not yet at 3 only counts up; 'later' keeps the rest.
code, out, main, files = approve("y\nm\nl\n", lessons="- Check disabled states.\n", proposed=PROPOSED + "- Another rule.\n")
assert "- Check disabled states. (seen 2x by frontend)" in files[".kiro/steering/lessons.md"], files
assert "Another rule" in files[".kiro/workflow-output/lessons-proposed.md"] and "Another rule" not in files[".kiro/steering/lessons.md"], files

# Feedback: saved, turned into a proposed lesson, and the feature runs again from the plan loop. Nothing is pushed.
code, out, main, files = approve("f\nThe save button does nothing.\n\ns\n")
assert main == ["start"] and "The save button does nothing." in files[".kiro/specs/demo/feedback.md"], (out, files)
assert "== loop plan:" in out and "== loop build" not in out.split("== loop plan:")[0], out
assert "all: Your feedback on demo" in files[".kiro/workflow-output/lessons-proposed.md"], files
assert "Click every button" in files[".kiro/workflow-output/lessons-proposed.md"], files

# Nothing new on kiro-agents.
code, out, main, files = approve("", ahead=False)
assert code == 0 and "Nothing to approve" in out, out

# The tester runs only when app code under src/ changed.
import importlib.util
spec_ = importlib.util.spec_from_file_location("loop", SCRIPT); loop = importlib.util.module_from_spec(spec_); spec_.loader.exec_module(loop)
with tempfile.TemporaryDirectory() as d:
    subprocess.run(["git", "init", "-q"], cwd=d); subprocess.run(["git", "commit", "-q", "--allow-empty", "-m", "a"], cwd=d)
    (Path(d) / "src/styles").mkdir(parents=True); (Path(d) / "src/styles/a.css").write_text("a{}")
    (Path(d) / "src/a.test.ts").write_text("")
    subprocess.run(["git", "add", "."], cwd=d)
    assert not loop.logic_changed(d)
    (Path(d) / "src/a.tsx").write_text(""); subprocess.run(["git", "add", "."], cwd=d)
    assert loop.logic_changed(d)
print("ok")
