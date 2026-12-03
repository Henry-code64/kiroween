# Agent folders

The folders in `~/kiroween-agents` belong to `scripts/agent-loop.py`. It commits a task only after the tests, the reviewer and the tester pass, and it updates `kiro-agents` itself.

- Uncommitted files there are unreviewed work. Do not commit, merge or push them, also when asked to push everything: say which files are unreviewed and ask first.
- Before you commit, merge or push `kiro-agents`, run `pgrep -fl agent-loop.py`. If a loop is running, wait for it to finish.
- Branches named `failed/...` hold rejected attempts. Never merge them.
- `main` changes only when the owner approves it.
