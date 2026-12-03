"""Runs agent-loop.py auto in a throwaway repo with fake kiro-cli and npm. No credits: python3 scripts/test_agent_loop.py"""
import os
import shutil
import subprocess
import tempfile
from pathlib import Path

SCRIPT = Path(__file__).with_name("agent-loop.py")
FAKE_KIRO = """#!/usr/bin/env python3
import sys, time
agent, prompt = sys.argv[sys.argv.index("--agent") + 1], sys.argv[-1]
if agent in ("frontend", "backend"):
    name = "package.json" if "Bad" in prompt else agent + ".txt"
    with open(name, "a") as f: f.write("work\\n")
if prompt.startswith("Task:"): time.sleep(1.1)  # run ids are per second
print("I did it")
print("VERDICT: FAIL" if agent == "reviewer" and "Reject" in prompt else "VERDICT: PASS")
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


def scenario(tasks):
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
        for a in ("frontend", "backend", "tester"):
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
        for a in ("frontend", "backend", "tester"):
            git("worktree", "add", "-q", "-b", f"agent/{a}", str(tmp / "kiroween-agents" / a))
        (root / ".DS_Store").write_text("b")
        p = subprocess.run(["python3", "scripts/agent-loop.py", "auto", "demo"], cwd=root, env=env, capture_output=True, text=True)
        return p.returncode, p.stdout + p.stderr, git("log", "--format=%s").splitlines(), spec.read_text()


code, out, log, after = scenario(TASKS)
assert code == 0 and "BLOCKED" in out, out
assert log == ["Check (demo T3)", "Second (demo T2)", "First (demo T1)", "start"], log
assert after.count("- Status: done") == 3, after

code, out, log, _ = scenario(TASKS.replace("U1. Do", "U1. Done: did"))
assert code == 0 and "ALL DONE" in out and len(log) == 5, out

code, out, log, _ = scenario(TASKS.replace("First", "Reject"))
assert code and "T1 did not pass" in out and log == ["start"], out

code, out, log, _ = scenario(TASKS.replace("First", "Bad"))
assert code and "protected files changed" in out and log == ["start"], out

code, out, log, _ = scenario("".join(f"**T{i}. Many**\n- Agent: backend\n" for i in range(1, 15)))
assert code and "Stopped at the limit" in out and len(log) == 12, (out, log)

code, out, log, _ = scenario(TASKS.replace("Agent: frontend", "Agent: backend, then frontend"))
assert code and "exactly one agent" in out and log == ["start"], out
print("ok")
