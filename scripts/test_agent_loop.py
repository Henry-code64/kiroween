"""Runs agent-loop.py auto and feature in a throwaway repo with fake kiro-cli and npm. No credits: python3 scripts/test_agent_loop.py"""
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
if prompt.startswith("Task:"): time.sleep(1.1)  # run ids are per second
print("I did it")
bad = "Reject" in prompt and "Review this change" in prompt
if "check the whole" in prompt: bad = "GAP" in (spec / "requirements.md").read_text() and "T9" not in (spec / "tasks.md").read_text()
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


AGENTS = ("frontend", "backend", "tester", "designer", "planner")


def scenario(tasks, *command):
    """Returns (exit code, output, commit titles on kiro-agents, tasks.md after the run)."""
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp).resolve()
        root, bin_ = tmp / "app", tmp / "bin"
        bin_.mkdir()
        for name, body in (("kiro-cli", FAKE_KIRO), ("npm", "#!/bin/sh\nexit 0\n"), ("graphify", "#!/bin/sh\nexit 0\n")):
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
print("ok")
