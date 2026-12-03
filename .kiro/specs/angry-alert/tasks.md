# Angry alert: tasks

T1, T3 and T5 touch different files and can run at the same time. T2, T4 and T6 can run at the same time once their dependencies are done.

**T1. Alert timing function** (R1, R2, R3, R4, R5, R6, R15)
- Status: done (run 20261203-195801)
- Agent: frontend
- Files: src/core/angryAlert.ts
- Do: Add `ALERT_REPEAT_MS` (10000), `SHAKE_MS` (400), `AlertState`, `initialAlertState`, `AlertInput`, `stepAlert` and `shouldShake` exactly as in design.md. Pure: no `Date.now`, timers, `window` or imports from `src/room`, `src/pages` or React. Doc comment on each export.
- Check: `npm test` passes and `npm run build` passes (type check).

**T2. Alert timing tests** (R1, R2, R3, R4, R5, R6, R9, R14, R15)
- Status: done (run 20261203-195925)
- Agent: tester
- Depends on: T1
- Files: src/core/angryAlert.test.ts
- Do: Unit tests for: play at start; no play at 9999 ms and play at 10000 ms; no third play; new run after inactive; no repeat when back before 10 s; no play and initial state when `studying` is false mid-run; `shouldShake` truth table; non-finite `nowMs`. Add fast-check properties: at most 2 plays in any run, never a play while `studying` is false. Add a source read that `angryAlert.ts` has no `Date.now`, `Math.random`, `window` or `document`.
- Check: `npm test` passes, and the new file has at least one test per listed case.

**T3. Shake animation CSS** (R7, R8, R9, R16)
- Status: done (run 20261203-200018)
- Agent: animator
- Files: src/styles/motion.css
- Do: Add `.home[data-shake]` with `animation: angry-shake 400ms steps(8) both` and the `@keyframes angry-shake` from design.md (only `transform`, moves of at most 4 px). Add `.home[data-shake]` to the `animation: none` group in the `prefers-reduced-motion` block. Do not remove or change any other rule.
- Check: `npm test` passes (existing `rift.test.ts` and `rules.test.ts` still pass) and `npm run build` passes.

**T4. Shake CSS tests** (R7, R8, R9, R16)
- Status: done (run 20261203-200157)
- Agent: tester
- Depends on: T3
- Files: src/styles/angryShake.test.ts
- Do: Read `motion.css` from disk (as `rift.test.ts` does). Assert: one `angry-shake` keyframes rule; the rule's duration is under 500 ms; timing is `steps(`; every `translate` value is at most 4 px; keyframes contain only `transform`; the reduced-motion block sets `animation: none` for `.home[data-shake]`; the shake rule has no `pointer-events`, `position`, `overflow`, `opacity`, `filter` or `!important`.
- Check: `npm test` passes.

**T5. Angry tone** (R10, R11, R13)
- Status: done (run 20261203-200239)
- Agent: frontend
- Files: src/pages/angrySound.ts
- Do: Add `playAngryTone(): () => void` as in design.md: lazy `AudioContext`, two square steps (220 Hz, 165 Hz, 150 ms each), gain 0.12 with a 40 ms ramp down, `resume()` when suspended with a stopped-flag check after the await, safe double stop, all errors caught, no-op when `AudioContext` is missing. No audio file, no import from `src/assets`, no new package.
- Check: `npm run build` passes (type check) and `npm test` passes.

**T6. Alert hook** (R1, R2, R9, R11, R12, R14, R17)
- Status: done (run 20261203-200447)
- Agent: frontend
- Depends on: T1, T5
- Files: src/pages/useAngryAlert.ts
- Do: Add `useAngryAlert(angry: boolean, studying: boolean): { shaking: boolean }` as in design.md. State in a `useRef`; 250 ms interval only while `angry && studying`; `Date.now()` for `nowMs`; reduced motion read with `window.matchMedia` like `useRift.ts`; `shouldShake` decides the shake; `playAngryTone()` always plays; stop function and interval cleared when the run ends and on unmount. Do not import `DEMO`, `useGame`, `src/cloud`, or use storage.
- Check: `npm run build` passes (type check) and `npm test` passes.

**T7. Tone tests** (R10, R11, R13)
- Status: done (run 20261203-200622)
- Agent: tester
- Depends on: T5
- Files: src/pages/angrySound.test.ts
- Do: With a fake `globalThis.AudioContext`: the tone creates and starts an oscillator and schedules its stop within 600 ms; gain is at most 0.2; the returned function calls `stop()` and a second call does not throw; with `AudioContext` undefined it returns a function and does not throw; if stop is called while `resume()` is pending, no oscillator starts. Restore globals after each test.
- Check: `npm test` passes.

**T8. Wire the alert into Home** (R9, R12, R16)
- Status: done (run 20261203-200700)
- Agent: frontend
- Depends on: T3, T6
- Files: src/pages/Home.tsx
- Do: Import `useAngryAlert`. After `mood` is computed, call `const { shaking } = useAngryAlert(mood === 'angry', studying)`. Add `data-shake={shaking ? '' : undefined}` to `<main id="main" className="home">`. No other change to `Home.tsx`.
- Check: `npm test` passes (existing `Home.test.ts` and `Home.demo.test.ts` still pass) and `npm run build` passes.

**T9. Final coverage review** (R1 to R17)
- Status: done (run 20261203-200825)
- Agent: tester
- Depends on: T8
- Files: src/pages/angryAlert.coverage.test.ts
- Do: Go through R1 to R17 against the tests from T2, T4 and T7. Add source-read tests for what they do not cover: `Home.tsx` passes `mood === 'angry'` and `studying` to `useAngryAlert` and sets `data-shake` on the `.home` element only (R12, R16); `useAngryAlert.ts` does not import `DEMO` (R14); `angryAlert.ts`, `angrySound.ts` and `useAngryAlert.ts` contain no `localStorage`, `fetch(`, `dispatch(` or `src/cloud` import (R17); `package.json` and `src/assets` have no new audio file or package (R10). Put any gap you find as a test in this file.
- Check: `npm test` passes and `npm run build` passes.
