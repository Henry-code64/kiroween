# Rift transition: requirements

## Idea

A pixel-art rift opens and closes over the slime's room when a study session starts and when the timer moves between study and break. It is a short, smooth, non-blocking effect. The visual direction is in `design.md` and is not repeated here.

## What exists now

- `src/core/timer.ts`: phases are `idle`, `study`, `break`. A phase that runs out goes to `idle`. A finished study session sets `breakPending`. The break starts when the player presses Start again, so study to break always passes through `idle`. Pause and resume keep the phase and only set `paused`. Stop returns to `idle`.
- `src/pages/useTimer.ts` holds the timer. `src/pages/useSessionReward.ts` pays coins from `App.tsx`, outside Home. Neither is touched.
- `src/pages/Home.tsx` renders `RoomCanvas` (`src/room/RoomCanvas.tsx`), which renders `.room-stage`. `src/room/useSlime.ts` already reads `prefers-reduced-motion` through `matchMedia`.
- `src/styles/motion.css` (layer `motion`) holds the motion rules and the reduced-motion block. The steering design file already allows the rift as an entrance animation.

## Requirements

**R1. Rift plays when a study or break phase starts.** `riftShouldPlay(prev, next, ...)` returns true when `prev` is a different phase from `next` and `next` is `study` or `break`. Examples: `idle` to `study` (Start session) and `idle` to `break` (Start break) return true. When it returns true, `nextRiftState` sets `key` above 0 in that same call, and `Home` mounts the rift element right after the phase change, with no `await`, timer or delay in between (one effect pass at most).

**R2. Rift stays silent for everything else.** The state function `nextRiftState(state, next, reducedMotion)` is the tested unit; it keeps `{ prev, key, seq }` and `riftShouldPlay` is its rule. Both leave `key` unchanged (no rift) for: the first render (`initialRiftState(phase)` sets `prev` to the current phase, so `prev` equals `next`; this covers page load and returning to Home mid-session. `prev` is never null), the same phase, pause, resume, stop (`study` or `break` to `idle`), a phase running out by itself (to `idle`), and a skipped break. No rift is mounted on the Shop page, and a phase change that happens while the Shop is open plays nothing when the player returns to Home.

**R3. Reduced motion means no rift.** When `matchMedia('(prefers-reduced-motion: reduce)')` matches at the moment the phase changes, `riftShouldPlay` returns false and no rift element is mounted. `motion.css` also hides `.rift` inside its `prefers-reduced-motion: reduce` block. Nothing replaces the rift.

**R4. Under one second.** The animation lasts `RIFT_MS` = 720ms in total (open, then close) and ends on the closed shape. The element is removed on `animationend` of the rim layer. A fallback timer removes it after `RIFT_CLEANUP_MS` = 1000ms if the event never fires. The timer is cleared on unmount. The CSS duration equals `RIFT_MS`.

**R5. Smooth, hard-edged, no flashing.** In `motion.css`, the `.rift`, `.rift__rim` and `.rift__core` rules and their keyframes:
- shape with `clip-path: polygon(...)` only, with the same number of points in every keyframe;
- movement uses `steps()`, never `ease`, `linear` or `cubic-bezier`;
- colours only `var(--wall-light)` (rim) and `var(--shadow-hard)` (core), no raw colour, no `--lamp`, no `--slime`;
- no gradient, `blur(`, `filter`, `opacity`, `box-shadow` or `url(`;
- the widest keyframe leaves at least 3% of the room width free on each side, so the room never goes fully dark;
- one open and close per rift, at most 1 per 720ms, which is under the 3-per-second flash limit.

**R6. It never blocks or changes the timer.** `.rift` has `pointer-events: none`. The element has `aria-hidden="true"`, no text, no `tabindex`, no role and sits below `.room-tools` (z-index 1 against 2). `useRift` takes the phase and returns `riftKey` and `clearRift`. It keeps its state with `useState` and calls the pure functions in `src/core/rift.ts`. It does not import `useGame`, `useTimer` or `useSessionReward`, and it receives no app `dispatch`, and it does not change what Start, Pause, Resume or Stop do. Coin and EXP payout code is unchanged (no edits to `useSessionReward.ts`, `App.tsx`, `src/core/game.ts` or `src/core/timer.ts`).

**R7. One rift at a time.** While `key` is above 0 (a rift is playing), `nextRiftState` ignores a new phase change (it still records `prev`, and leaves `key` and `seq` as they were). A rift is never restarted or stacked. `clearRiftState(state)` sets `key` to 0 and keeps `seq`. `seq` only goes up, so each rift gets a new `key` (`seq + 1`) and React remounts the element, even right after a clear.

**R8. Room, slime and project files stay as they are.** The change adds no package (`package.json` and the lock file are unchanged), no image, font, sound or model (no new file under `src/assets`, no entry needed in `docs/ASSETS.md`), and no edit to the room or slime drawing (`drawRoom.ts`, `roomScenery.ts`, `slimeCanvas.ts`, `useSlime.ts`, `src/core/slime.ts`, `src/core/roomLayout.ts`). `RoomCanvas.tsx` changes only by adding two optional props and the rift markup. Automated check (source read): the new rift files and `RoomCanvas.tsx` import no file from `src/assets` and no image, font or sound extension, and none of the protected files named in R6 and R8 contains the word `rift`. The unchanged `package.json` and lock file cannot be tested from inside `npm test`; they are checked by `git diff --stat` in T4 and reported by the tester in T5.

**R9. Rift plays only on the Home room.** The markup is inside `.room-stage` in `RoomCanvas`, after the canvas and before the toolbar. Home passes it `riftKey` and `onRiftEnd`. Shop and other pages do not import `useRift`. Because `useRift` lives only in `Home`, it starts fresh each time Home mounts, so returning from the Shop plays nothing (the first `prev` is the current phase).

## Out of scope

- Any change to timer rules, presets, the wheel, break step, coins, EXP, rewards or the Shop.
- A rift on pause, resume, stop, a phase ending by itself, page changes, page load or a skipped break.
- Sound, haptics, a screen-reader announcement, a toast or any text.
- A replacement effect for reduced motion.
- A rift on the desktop overlay (`src/overlay`) or the desktop link.
- New tokens, colours, fonts, images, packages or art edits.
- A user setting to turn the rift off (the system reduced-motion setting is the switch).
- Starting any SHOULD or LATER item.

## Steering check

- No steering rule is broken by the idea. The design steering file already lists the rift as one of the two allowed entrance animations, in under 1 second, and the safety file forbids flashing, which R5 and R7 cover.
- Scope tiers: the rift is in none of MUST, APPROVED EARLY or LATER. It is polish on top of the timer and room. The steering says not to add features outside the tiers without asking. The owner has asked for it in this brief, so it is planned, but it should only be built once every MUST item works. U1 in `tasks.md` is a dependency of every build task (T1 to T4), so none starts before the owner confirms that. No code is exempt, including pure unmounted code.
- Lesson "code that must run on every page belongs in `App.tsx`": this does not apply. The rift only draws on Home and pays nothing, and R2 wants it silent on other pages.

## Open questions

Each one was answered with the option that changes least.

1. **Study to break.** The timer goes study, then `idle`, then break. The brief says "when the timer changes between study and break". Assumed: the rift plays when the break (or next study) starts with the Start button, not when the study phase ends. Nothing plays on the change to `idle`. This needs no timer change.
2. **A second change inside 720ms.** `design.md` said to restart the rift. Restarting snaps from wide to closed and can flash more than 3 times a second if phases are very short. Assumed: ignore the new trigger while one plays (R7). `design.md` is updated to match.
3. **Where the hook is mounted.** Assumed: in `Home.tsx`, not `App.tsx`, so page changes reset it and R2 holds with no extra code.
4. **Demo Mode and Gentle mode.** No code for them was found in `src`. Assumed they use the same timer phases and so need nothing extra.
5. **Order of the Start press and the rift.** Assumed the rift mounts right after the phase change and the timer starts at once. It is never awaited.
6. **Testing the hook.** The project has no DOM test library and no new package is allowed. Assumed: the hook's logic lives in pure functions in `src/core/rift.ts`, which tests run for real. The hook itself stays a thin wrapper checked by a source read.
7. **T1 failed three rounds.** The agent could not write files (permission refused, no user to approve). Assumed: the plan is unchanged and the cause is the agent's permissions. U3 in `tasks.md` asks the owner to fix that, and T1 now depends on it. The intended `rift.ts` and `rift.test.ts` content from the last report matches T1 and needs no change.
