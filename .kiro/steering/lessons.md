# Lessons

Rules learned from past agent runs. Only the team edits this file. Agents may propose lessons, never add them.
Keep it under 20 lines: merge similar rules and delete the ones that no longer help.
`python3 scripts/agent-loop.py lessons` adds them. "(seen 2x by frontend)" counts repeats; at 3 the rule moves into that agent's prompt.

- Run commands exactly as your permission rules list them, one per call. `npm test 2>&1 | tail` is refused; `npm test` is allowed.
- A task that adds a sprite part is not done until its PNG files exist and line up with the parts they replace.
- Code that must run on every page (payouts, timers) belongs in `App.tsx` or a hook it calls, not inside one page.
- After any `await`, check that the request is still wanted before using the result (camera prompts, login, sync).
