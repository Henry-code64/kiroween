# Agent folders

The folders in `~/kiroween-agents` belong to `scripts/agent-loop.py`. It commits a task only after the tests, the reviewer and the tester pass, and it updates `kiro-agents` itself.

- Uncommitted files there are unreviewed work. Do not commit, merge or push them, also when asked to push everything: say which files are unreviewed and ask first.
- Before you commit, merge or push `kiro-agents`, run `pgrep -fl agent-loop.py`. If a loop is running, wait for it to finish.
- Branches named `failed/...` hold rejected attempts. Never merge them.
- `main` changes only through `python3 scripts/agent-loop.py approve <spec>`, run by the owner. It tests the merged result before it pushes. Never merge into or push `main` any other way.
- `.kiro/specs/<spec>/feedback.md` holds the owner's feedback on a result they rejected. Fix what it lists before anything new in that spec.
- Agents propose lessons; only the owner adds them to `lessons.md` or to an agent's prompt.
