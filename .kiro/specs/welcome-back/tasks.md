# Welcome back: tasks

**W1. Welcome back** (R1, R2)
- Status: done (run 20261204-191836)
- Status: pending
- Agent: frontend
- Files: `src/core/welcomeBack.ts` (new), `src/core/welcomeBack.test.ts` (new), `src/pages/Home.tsx`, `src/pages/WelcomeBack.tsx` (new)
- Do: In `welcomeBack.ts` export a pure tracker: `initAway()`, `stepAway(state, focus: FocusReading, nowMs, thresholdMs): { state, show: boolean }` that records when 'away' started, and returns `show: true` exactly once when the reading changes from a spell of 'away' lasting at least `thresholdMs` to 'focused' or 'looking away'. `AWAY_MS = 60000`, `DEMO_AWAY_MS = 10000`. In Home, feed it from the existing `focus` state (an effect with a 1 s interval is fine) and when `show`, render `<WelcomeBack />` for 1500 ms: a fixed, centred `<div className="welcome-back" role="status">` with the slime's face (reuse the slime art component or canvas used in the room at a large whole-number scale; if that is hard, a large `.welcome-back__face` div the designer styles) and a `<p className="bubble">Oh. You're back.</p>`, `pointer-events: none`. Test the tracker: once per spell, not under the threshold, demo threshold.
- Check: `npm test` and `npm run build` pass.

**W2. Welcome back styles** (R1, R2)
- Status: done (run 20261204-192014)
- Status: pending
- Agent: designer
- Depends on: W1
- Files: `src/styles/pages.css`, `src/styles/motion.css`
- Do: Style `.welcome-back` (fixed, centred, above the page under dialogs, `pointer-events: none`) and `.welcome-back__face` if used (a big pixel slime face in `--slime`/`--bone` tokens). In motion.css add a zoom-in in 3 `steps()` (scale 1 to 3 to 4, whole numbers) over 300 ms, hold, then out; with reduced motion no animation (the bubble just shows).
- Check: `npm test` (including `rules.test.ts`) and `npm run build` pass.
