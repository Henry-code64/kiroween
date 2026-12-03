# Rift transition: tasks

U1 comes first and gates every build task. After U1, T1 and T2 touch different files and can run at the same time. T3 and T4 follow one after the other.

- U1. Done 2026-12-03: the owner said to build the rift before Demo Mode and Gentle mode exist.
- U3. T1 failed 3 rounds with no code written: the agent's `fs_write` and shell calls were refused with "permission request failed before it was answered". This is an environment fault, not a plan fault. Allow `fs_write` for `src/core/` and `src/styles/` (and the shell commands the loop uses) in the backend agent's permission rules, or start the loop with those tools trusted. Then re-run T1. The agent should stop after the first refused call and report it, not re-plan.

**T1. Pure rift rule and state** (R1, R2, R3, R4, R7)
- Agent: backend
- Depends on: U1, U3
- Files: `src/core/rift.ts`, `src/core/rift.test.ts`
- Do: Export `RIFT_MS = 720`, `RIFT_CLEANUP_MS = 1000`, `riftShouldPlay(prev: TimerPhase, next: TimerPhase, opts: { reducedMotion: boolean; playing: boolean }): boolean`, the type `RiftState = { prev: TimerPhase; key: number; seq: number }`, `initialRiftState(phase)`, `nextRiftState(state, next, reducedMotion)` and `clearRiftState(state)` as described in `design.md` (Technical notes). `riftShouldPlay` is true only when `prev !== next`, `next` is `study` or `break`, `reducedMotion` is false and `playing` is false. `nextRiftState` always sets `prev` to `next`, and starts a rift (`seq + 1`, `key = seq`) only when `riftShouldPlay` is true with `playing: state.key > 0`. `clearRiftState` sets `key` to 0 and keeps `seq`. Import only the `TimerPhase` type from `./timer`. No DOM, no `window`, no clock.
- Check: `npm test` passes. `rift.test.ts` has unit cases for `riftShouldPlay` (idle to study, idle to break, study to idle, break to idle, same phase, reduced motion, playing). It also runs `nextRiftState` through sequences: first state plays nothing; idle to study starts key 1; a second phase change while key is 1 leaves key and seq unchanged (R7); after `clearRiftState` the next start gives key 2, not 1; staying on the same phase (pause, resume) plays nothing; study to idle plays nothing; reduced motion plays nothing; a state built with `initialRiftState('study')` and then given `study` plays nothing (returning from the Shop). One fast-check property: over any list of phases, `key` never decreases between a start and the next clear, `seq` never decreases, and `key` is 0 or equals `seq`.

**T2. Rift CSS and its rule test** (R3, R4, R5, R6)
- Status: done (run 20261203-105059)
- Agent: animator
- Depends on: U1
- Files: `src/styles/motion.css`, `src/styles/rift.test.ts`
- Do: Add the `.rift`, `.rift__rim`, `.rift__core` rules and the two keyframes from `design.md` to `motion.css`, and add `.rift { display: none; }` to the existing reduced-motion block. Do not change any other rule in the file. Write `rift.test.ts` in the style of `rules.test.ts` (read the file from disk, strip comments). It checks, on the rift rules only: `pointer-events: none`; duration 720ms; `steps(` is used and `ease`, `linear` and `cubic-bezier` are not; the same polygon point count in every keyframe; only `var(--wall-light)` and `var(--shadow-hard)` as colours; no `gradient`, `blur(`, `filter`, `opacity`, `box-shadow`, `url(`, `!important` or raw colour; the widest polygon x values stay between 3% and 97%; `.rift` is inside the reduced-motion block.
- Check: `npm test` passes, including `src/styles/rift.test.ts` and the existing `src/styles/rules.test.ts`.

**T3. useRift hook** (R1, R2, R3, R4, R6, R7)
- Agent: frontend
- Depends on: T1, U1
- Files: `src/pages/useRift.ts`, `src/pages/useRift.test.ts`
- Do: Write `useRift(phase: TimerPhase)` returning `{ riftKey, clearRift }` as a thin wrapper over `src/core/rift.ts`, as described in `design.md`: `useState(() => initialRiftState(phase))`; an effect on `phase` that calls `setState(s => nextRiftState(s, phase, reduced))` where `reduced` is `window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false`; an effect on `state.key` that, when above 0, sets a `RIFT_CLEANUP_MS` timeout calling `clearRift` and clears it in its cleanup (so it also clears on unmount); `clearRift = () => setState(clearRiftState)`. No await, no timer before the rift mounts, and no separate counter or ref (the counter is `seq` in the state). The hook imports only React, `../core/rift` and the `TimerPhase` type. It must not import `useGame`, `useTimer` or `useSessionReward`. `useRift.test.ts` follows `Home.test.ts` (reads source from disk): it checks the import list, that the file uses `RIFT_CLEANUP_MS`, `clearTimeout`, `nextRiftState` and `clearRiftState`, has no `await`, and imports none of the three hooks above.
- Check: `npm test` passes and `npm run build` succeeds.

**T4. Mount the rift in the Home room** (R6, R8, R9)
- Agent: frontend
- Depends on: T2, T3
- Files: `src/room/RoomCanvas.tsx`, `src/pages/Home.tsx`, `src/pages/Home.test.ts`
- Do: Add optional props `riftKey?: number` and `onRiftEnd?: () => void` to `RoomCanvas`. Inside `.room-stage`, after the `<canvas>` and before the `slimeOut` note and the toolbar, render the markup from `design.md` (`.rift` with `aria-hidden="true"` and `key={riftKey}`, `.rift__rim` with `onAnimationEnd={onRiftEnd}`, `.rift__core`) only when `riftKey > 0`. In `Home.tsx` call `const { riftKey, clearRift } = useRift(timer.timer.phase)` and pass `riftKey` and `onRiftEnd={clearRift}` to `RoomCanvas`. Change nothing else in either file. Add cases to `Home.test.ts`: `useRift(` is called with the timer phase, `RoomCanvas` gets `riftKey=` and `onRiftEnd=`, and the existing order of `<RoomCanvas`, `<TimerPanel`, `<WebcamSlot` still holds. Add a source check that `RoomCanvas.tsx` has `aria-hidden="true"` on `.rift`, no `tabIndex` and no `role` on it, and that `useRift` appears in no page other than `Home.tsx`.
- Check: `npm test` passes and `npm run build` succeeds. `git diff --stat` shows no change to `package.json`, `src/assets`, `docs/ASSETS.md`, `useSessionReward.ts`, `App.tsx` or `src/core/timer.ts`.

- U2. Run `npm run dev`. Press Start session, pause, resume, stop, start again and open the Shop mid-session. Confirm the rift plays only on each start, is under a second, never covers the Pause or Edit room buttons, and does not flash. Then turn on "reduce motion" in the system settings and confirm no rift plays.

**T5. Coverage review** (R1, R2, R3, R4, R5, R6, R7, R8, R9)
- Agent: tester
- Depends on: T4
- Files: `src/core/rift.test.ts`, `src/styles/rift.test.ts`, `src/pages/useRift.test.ts`, `src/pages/Home.test.ts`
- Do: Map each requirement R1 to R9 to at least one test that fails when the rule is broken. Add only the missing tests to the four files above. Do not edit non-test code. For R8 and R6, add a source-read test (in `src/pages/useRift.test.ts`) that checks: `rift.ts`, `useRift.ts` and `RoomCanvas.tsx` import nothing from `src/assets` and no `.png`, `.svg`, `.woff`, `.mp3` or similar file; and `useSessionReward.ts`, `App.tsx`, `src/core/game.ts`, `src/core/timer.ts`, `drawRoom.ts`, `roomScenery.ts`, `slimeCanvas.ts`, `useSlime.ts`, `src/core/slime.ts` and `src/core/roomLayout.ts` do not contain the word `rift`. The parts of R8 about `package.json`, the lock file and new files under `src/assets` cannot be tested inside `npm test`: say so in the reply and point to the `git diff --stat` check in T4. If any other requirement cannot be tested, say which one.
- Check: `npm test` passes and every one of R1 to R9 has a named test, except the package and asset-file part of R8, which is reported as checked by `git diff --stat`.
