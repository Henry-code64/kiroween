# Desktop slime art: tasks

Start only when no agent-loop is running and Demo Mode is finished (it is). The owner must also confirm that every MUST item works (see "Steering check" in requirements.md).

Tasks with no dependency between them may run at the same time. No two tasks that can run at the same time list the same file. The loop script runs `npm test` and `npm run build` itself, so every task leaves both passing: old exports stay until T11 removes them.

## Build

**T1. Layout sizes for the real art** (R1, R2)
- Status: done (run 20261203-144218)
- Agent: frontend
- Files: src/core/overlayLayout.ts
- Do: Set `SLIME_SCALE` to 1 and `SLIME_SIZE` to `{ w: 46, h: 42 }`. Add `SLIME_ART_PX` (64), `SLIME_PIVOT_PX` (`{ x: 33, y: 53 }`) and `SLIME_ROOM_SCALE` (0.5), each with a comment naming the matching constant in `src/room/slimeArt.ts`. Set `MINI_SCALE` to `(SLIME_ROOM_SCALE * ROOM_SCALE) / (PIXEL_SCALE * SLIME_SCALE)`. Update the comments above them (art is 64x64, one art pixel is one logical pixel). Do not import from `src/room`. No other function changes.
- Check: `npm run build` passes. `npm test` passes (existing layout and trip tests use the constants by name). `MINI_SCALE` is 0.25.

**T2. Click-through release delay** (R10)
- Status: done (run 20261203-144353)
- Agent: frontend
- Files: src/core/hitTest.ts
- Do: Add `export function releaseDelay(s: InteractiveState, nowMs: number, holdMs: number = HIT_HOLD_MS): number | null`. It returns null when `s.interactive` is false, else `Math.max(0, s.lastOverMs + holdMs - nowMs)`. Do not change the existing functions.
- Check: `npm run build` passes. `src/core/hitTest.test.ts` still passes.

**T3. Facing from movement** (R4)
- Status: done (run 20261203-144508)
- Agent: frontend
- Files: src/core/overlayFacing.ts
- Do: Add `moveFacing(dx, dy, last)` and `faceDown(last)` as in design.md. Import `Facing` from `./slime` as `SlimeFacing`. Treat non-finite input as no movement. Pure: no DOM, no clock, no random.
- Check: `npm run build` passes. `src/guards.test.ts` passes.

**T4. Face and look mapping** (R3, R13)
- Status: done (run 20261203-144706)
- Agent: frontend
- Files: src/core/overlayLook.ts
- Do: Add `FaceKind`, `faceFor(state)` and `overlayLook(face, facing, frame, opts)` as in design.md, using `slimeLayers` from `./slime` and `PetState` from `./petState`. Use the fixed variant `{ idleMouth: 'happy', angryMouth: 'neutral' }`. Closed passes `blinking = true` with the idle mood. No accessories (empty worn list).
- Check: `npm run build` passes. `src/guards.test.ts` passes. `overlayLook('closed', 'downLeft', 1, { held: false, blinking: false }).layers` contains `eye-closed-1`.

**T5. Frame swap and blink** (R5, R12)
- Status: done (run 20261203-144846)
- Agent: frontend
- Files: src/core/overlayAnim.ts
- Do: Add `FRAME_MS`, `frameAt`, `BlinkState`, `initBlink` and `stepBlink` as in design.md. Use `nextBlinkDelay` and `BLINK_HOLD_MS` from `./slime`. Time and `rand` are arguments.
- Check: `npm run build` passes. `src/guards.test.ts` passes. `frameAt(1000, false)` is 2 and `frameAt(1000, true)` is 1.

**T6. Loop timing and dirty rectangle** (R9, R11)
- Status: done (run 20261203-145023)
- Agent: frontend
- Depends on: T1
- Files: src/core/overlayLoop.ts
- Do: Add `FRAME_ACTIVE_MS` (33), `FRAME_IDLE_MS` (200), `loopDelay`, `frameDt` and `slimeDrawRect` as in design.md. Import the art numbers and `Vec`, `Rect` from `./overlayLayout` and `./roam`. Return whole numbers from `slimeDrawRect` (floor the start, ceil the size).
- Check: `npm run build` passes. `src/guards.test.ts` passes. `loopDelay` with `atHome` and `hidden` true returns null.

**T7. Art drawing helper** (R1, R9, R13)
- Status: done (run 20261203-145257)
- Agent: animator
- Files: src/room/slimeCanvas.ts
- Do: Add `drawArtSlime(ctx, look, feetX, feetY, scale, onLoad)` as in design.md. Import `composeSlime`, `SLIME_ART` and `SLIME_PIVOT` from `./slimeArt` and the type `SlimeLook` from `../core/slime` under another name (`ArtLook`), because this file already exports a `SlimeLook`. Use the mirrored pivot (`SLIME_ART - SLIME_PIVOT.x`) when `look.mirror` is true. Smoothing off. Add the optional `gap = 13` parameter to `drawBook` and use it in place of the literal 13; keep `drawZ`. Keep every existing export so `main.ts` still builds.
- Check: `npm run build` passes. `npm test` passes. `drawBook(ctx, x, y, 1, 1)` draws where it did before.

**T8. Actor: look, reduced motion, setView** (R3, R4, R6, R7, R8, R12)
- Status: done (run 20261203-145558)
- Agent: animator
- Depends on: T1, T3, T4
- Files: src/overlay/actor.ts
- Do: Add `reducedMotion`, `look`, and the new `Pose` fields `look`, `faceKind` and `held`, as in design.md. Make `setView` return early when the state is unchanged. Add the reduced-motion branches to `update` and make `pose().hop` false in reduced motion. Dizzy alternates `downLeft` and `downRight` every `DIZZY_SPIN_MS` unless reduced. Keep the old `Pose` fields (`facing`, `face`, `ember`, `squashX`, `squashY`) so `main.ts` still builds. Do not change `roam.ts`, `drag.ts`, `roomTrip.ts` or any speed.
- Check: `npm run build` passes. `npm test` passes. Existing behaviour with `reducedMotion` false is unchanged.

**T9. Draw the real art** (R1, R5, R9, R13)
- Status: done (run 20261203-145917)
- Agent: animator
- Depends on: T1, T4, T5, T6, T7, T8
- Files: src/overlay/main.ts
- Do: Replace the placeholder drawing in `render` as in "Drawing" in design.md: `overlayLook` with `frameAt` and `stepBlink`, `drawArtSlime` on the stage and in the miniature, clear only `slimeDrawRect` of the last draw, full clear only in `layout`, `preloadSlime` once at start, hop of 2 logical pixels, `drawBook` with gap 28 on the `look` side. Drop `colour`, the squash values and the `ember` use. Use `actor.reducedMotion` for `frameAt` and for the hop. Do not change input handling or the loop here.
- Check: `npm run build` passes. `npm test` passes. `main.ts` has no `slimeSprite` import and one `clearRect(0, 0, stage.width, stage.height)`, inside `layout`.

**T10. Loop, polling and reduced motion hook** (R10, R11, R12)
- Status: done (run 20261203-150301)
- Agent: animator
- Depends on: T2, T6, T9
- Files: src/overlay/main.ts
- Do: Remove `setInterval(...evalInteractive, 50)`. Add the one-shot release timer using `releaseDelay`. Change `frame` to use `frameDt` and `loopDelay`, stop when the delay is null, and add `wake()` as in "Loop and input" in design.md. Call `wake()` from `handle`, `pointerdown`, `mousemove` and `visibilitychange`. Read `matchMedia('(prefers-reduced-motion: reduce)')` into `actor.reducedMotion` at init (also for the actor made in `init`) and on change. Keep the 100 ms hold, press-keeps-clickable and bubble behaviour as they are.
- Check: `npm run build` passes. `npm test` passes. `main.ts` has no `setInterval`.

**T11. Remove the placeholder's users** (R1, R13)
- Status: done (run 20261203-151549)
- Agent: animator
- Depends on: T9, T10
- Files: src/room/slimeCanvas.ts, src/overlay/actor.ts
- Do: Cut the last users of the placeholder, and leave the file itself for T21. In `slimeCanvas.ts` remove the `slimeSprite` import, the sprite cache, the old `SlimeLook` and `DrawSlime`, the old `drawSlime`, the `rgba` glow, and the `petPalette` import if nothing else there uses it. Keep `drawArtSlime`, `drawBook` and `drawZ`. In `actor.ts` remove the `Face` import and the `Pose` fields `face`, `ember`, `squashX`, `squashY`. Do not touch `petPalette.ts`. Do not rename an import or re-export to hide it: the code that used the placeholder must be removed, not respelled. Then search `src/` for `slimeSprite`, `drawSlime`, `FACES`, `SLIME_ROWS` and `HIGHLIGHT_ROWS`. The only file that may still use them is `src/room/slimeSprite.ts` itself. If another file under `src/room/` uses them (for example a Shop or Home file), remove that use too and list the file in your result. If a file outside `src/room/` and `src/overlay/` uses them, stop and report it instead of editing it.
- Check: `npm run build` passes. `npm test` passes. A search of `src/` for `slimeSprite` finds only `src/room/slimeSprite.ts` and test files. No file imports `./slimeSprite` or `../room/slimeSprite`, by any relative path.

**T21. Clear leftover users of the placeholder** (R1)
- Status: done (a plain-text search of src found no users left, so nothing had to change)
- Agent: animator
- Depends on: T11
- Files: src/room/slimeCanvas.ts, src/overlay/actor.ts, src/overlay/main.ts
- Do: Scope is the three files above only. Read each with `read_file` (no shell, no repo-wide search; if a shell call is refused, do not retry it). If one of them mentions `slimeSprite`, `SLIME_ROWS`, `HIGHLIGHT_ROWS`, `FACES` or imports `Face`, in code, a comment or a string, remove that use. Do not write, empty or re-export `src/room/slimeSprite.ts`; deleting it is owner step U2. Do not change a name or a pattern to dodge a check. Do not search the rest of `src/`: that check is made by the T19 test (runs under `npm test`) and by owner step U2, because agents here have no plain-text search. If the three files are already clean, change nothing and say so once; that counts as done. Do not re-read files after the first pass.
- Check: Reading the three files shows none mentions the names above. `npm run build` passes. `npm test` passes. The repo-wide "no other file uses it" check belongs to T19 and U2, not to this task.

## Tests

**T12. Facing tests** (R4)
- Status: done (run 20261203-152820)
- Agent: tester
- Depends on: T3
- Files: src/core/overlayFacing.test.ts
- Do: Table tests for the eight compass directions (for example dx -5, dy 5 is `downLeft`; dx 5, dy -5 is `upRight`; dx 5, dy 0 is `downRight`; dx 0, dy -5 keeps the last side and goes up) and for zero and tiny movement (returns `last`). Property tests (fast-check): result is always one of the four facings; `(0, 0, f)` returns `f`; `faceDown(f)` is never an up facing and keeps the side of `f`; NaN input returns `last`.
- Check: `npm test` passes and the file has at least 6 tests.

**T13. Look and face tests** (R3, R13)
- Status: done (run 20261203-194015)
- Agent: tester
- Depends on: T4
- Files: src/core/overlayLook.test.ts
- Do: For each state in `PET_STATES`, `overlayLook(faceFor(state), 'downLeft', 1, { held: state === 'held', blinking: false })` has the eye layer from R3 (`eye-neutral`, `eye-happy`, `eye-angry`, `eye-cry`, `eye-closed`) and a body: `base-hold-front` for `held`, `base-idle` otherwise. `dizzy` and `walk` give the same layers. Facing `upLeft` or `upRight` has no `eye-` or `mouth-` layer and `base-hold-back` when held. `frame` 2 gives `-2` on every layer. No layer name contains `gift` or an accessory part. `mirror` is true for `downRight` and `upLeft`.
- Check: `npm test` passes.

**T14. Frame and blink tests** (R5, R12)
- Status: done (run 20261203-194108)
- Agent: tester
- Depends on: T5
- Files: src/core/overlayAnim.test.ts
- Do: `frameAt(0)`, `frameAt(999)`, `frameAt(1000)`, `frameAt(2000)` give 1, 1, 2, 1; reduced always 1. With `rand` returning 0, `initBlink(0, rand)` starts at 3000; `stepBlink` is not blinking at 2999, blinking at 3000 and 3149, not blinking at 3150, and the next `startAt` is at least 3000 after 3150. Property: the start delay is always 3000 to 5999 for any `rand` in [0, 1); `enabled` false is never blinking.
- Check: `npm test` passes.

**T15. Loop and dirty rectangle tests** (R9, R11)
- Status: done (run 20261203-194149)
- Agent: tester
- Depends on: T6
- Files: src/core/overlayLoop.test.ts
- Do: `loopDelay` for all 16 input combinations: null exactly when `atHome && hidden`, 33 when `animating`, `bubbleOn` or `blinking` is true, else 200. `frameDt(null, 5000)` is 0, `frameDt(1000, 1033)` is about 0.033, `frameDt(0, 60000)` is 0.25, and a negative gap gives 0. Property: `slimeDrawRect` has whole-number fields and contains the art box `[feet.x - 33*s, feet.x + 31*s]` by `[feet.y - 53*s - hop, feet.y + 11*s]` and the book box (`feet.x +/- 35 * s`) for scale in 0.25 to 1 and any hop 0 to 4.
- Check: `npm test` passes.

**T16. Release delay tests** (R10)
- Status: done (run 20261203-194236)
- Agent: tester
- Depends on: T2
- Files: src/core/hitTest.test.ts
- Do: Add a `describe('releaseDelay')` to the existing file. Not interactive gives null. Interactive with `lastOverMs` 1000 gives 100 at 1000, 40 at 1060, 0 at 1100 and 0 at 5000. A custom `holdMs` works. Combined with `interactiveStep`: at the time `releaseDelay` returns 0, `interactiveStep(s, false, now)` is not interactive. Do not change the existing tests.
- Check: `npm test` passes.

**T17. Layout and trip test updates** (R2)
- Status: done (run 20261203-194300)
- Agent: tester
- Depends on: T1
- Files: src/core/overlayLayout.test.ts, src/core/roomTrip.test.ts
- Do: In `overlayLayout.test.ts` add: `SLIME_SIZE` equals `{ w: 46, h: 42 }`; `SLIME_SCALE` is 1; `MINI_SCALE` is 0.25; the `SLIME_ART_PX`, `SLIME_PIVOT_PX` and `SLIME_ROOM_SCALE` values equal the numbers in `src/room/slimeArt.ts` read as text with `node:fs`; the box of `feetToPos(doorOutsideFeet(work))` does not overlap `roomRect(work)`. Keep the existing property test. In `roomTrip.test.ts` add literal checks: `tripScale` is 1 outside, 0.25 inside and at entering progress 0.4, and between 0.25 and 1 in the middle. Do not remove any existing test.
- Check: `npm test` passes.

**T18. Actor tests** (R6, R7, R8, R11, R12)
- Status: done (run 20261203-194602)
- Agent: tester
- Depends on: T21
- Files: src/overlay/actor.test.ts
- Do: This task is only the movement cases; the property and reduced-motion cases are T22 and T23 (T18 failed 3 rounds because it was too big and its tests were never run). You cannot run shell commands: write the file, re-read it once for type errors against `actor.ts`, and say "not run" in your report. The loop runs `npm test` and `npm run build` itself. Import `SlimeActor` and drive it with fixed `dt` (0.033) and `now`. Cases: `SPEED_ROAM`, `SPEED_STUDY_ROAM` and `SPEED_ANGRY` equal 40, 15 and 130 (import from `../core/roam`). Study with roam off reaches `studySpot` and stays. Angry reaches `screenCentre`. `sendHome` ends with `atHome` true and calls `onHome` once; `comeOut` sets `atHome` false. `setView` with the same state keeps the waypoint: `update` once, then `setView(same)`, then `update` again and check `pos` moved on the same line (compare the direction of two moves); `setView` with a new state clears it. Use loops of 4000 steps for study and `sendHome`, and read the actor's real field and method names in `actor.ts` first.
- Check: `npm test` passes and the file has at least 6 tests.

**T22. Actor bounds tests** (R8)
- Status: done (run 20261203-194703)
- Agent: tester
- Depends on: T21
- Files: src/overlay/actorBounds.test.ts
- Do: Import `SlimeActor` and drive it with `dt` in 0 to 0.1 and a fixed `now`. You cannot run shell commands: write the file, re-read it once against `actor.ts`, say "not run" in your report; the loop runs `npm test`. Property (fast-check, 300 steps, seeds, work areas from 800x500 to 5000x3000, states `idle`, `walk`, `study`, `angry`): the box stays inside the logical canvas and, while `trip.phase` is `outside`, does not overlap `roomRect`. Drag to the four corners and drop above the miniature: the box stays on screen and out of the miniature after landing. Use `numRuns` of 50 to keep it fast.
- Check: `npm test` passes and the file has at least 3 tests.

**T23. Actor reduced-motion tests** (R12)
- Status: done (run 20261203-194818)
- Agent: tester
- Depends on: T21
- Files: src/overlay/actorReduced.test.ts
- Do: Import `SlimeActor`, set `reducedMotion = true`, drive with fixed `dt` (0.033) and `now`. You cannot run shell commands: write the file, re-read it once against `actor.ts`, say "not run" in your report; the loop runs `npm test`. Cases: `idle` and `walk` never change `pos`; `angry` is at `screenCentre` after one update; `sendHome` gives `atHome` within 2 updates; a drop lands in one update; `pose(now).hop` is false; a `dizzy` pose has the same `look` for `now` 0 and 150; `pose().faceKind` is `idle` for `dizzy`.
- Check: `npm test` passes and the file has at least 5 tests.

**T19. Overlay source tests** (R1, R9, R10, R11, R13)
- Status: done (run 20261203-194850)
- Agent: tester
- Depends on: T21
- Files: src/overlay/main.test.ts
- Do: Read `src/overlay/main.ts`, `src/overlay/actor.ts` and `src/room/slimeCanvas.ts` as text with `node:fs`, as `Home.test.ts` does (do not import `main.ts`; it needs a DOM). Check: no non-test `.ts` or `.tsx` file under `src/` other than `src/room/slimeSprite.ts` itself (walk the folder, skip files ending `.test.ts` or `.test.tsx`) contains `slimeSprite`, written plainly. Do not test that the file is gone: the owner deletes it in U2, after which the test still passes; `main.ts` uses `preloadSlime`, `overlayLook`, `drawArtSlime`, `slimeDrawRect`, `loopDelay`, `frameDt` and `releaseDelay`; no `setInterval`; exactly one `clearRect(0, 0, stage.width, stage.height)`; `drawBook` and `drawZ` are still exported by `slimeCanvas.ts`; no `rgba(`, `globalAlpha`, `shadowBlur` or `filter` in the three files; `main.ts` reads `prefers-reduced-motion` and `visibilityState`.
- Check: `npm test` passes.

**T20. Coverage review** (R1 to R14)
- Status: done (run 20261203-194930)
- Agent: tester
- Depends on: T21, T12, T13, T14, T15, T16, T17, T18, T19, T22, T23
- Files: src/overlay/slimeArtCoverage.test.ts
- Do: Make one test that reads the test files from T12 to T19, T22 and T23 and its own file as text and joins them. For each of R1 to R14 check that the joined text contains the token (`R1` to `R14`, whole word) in a comment or `describe` title; build the message yourself (`missing coverage for R${n}`). Read the other files first. For an R with no token, add a `describe('R<n> coverage', ...)` block in this file with a real check from that requirement's test line in requirements.md. Add one for R14: read `.kiro/specs/desktop-slime-art/tasks.md` and check every path on a `- Files:` line starts with `src/`. The package list is already checked by `src/guards.test.ts`; do not repeat it. Do not edit the other test files. Do not run shell commands.
- Check: `npm test` passes. A missing token fails with a message naming the R number.

## Steps only the owner can do

- U1. On the Mac, before the change, note the CPU of the overlay in Activity Monitor while the slime roams and while it sleeps at home. Then run `npm run desktop:dev` and check: roam in all directions (the slime faces down-left, down-right, and shows its back going up); drag and drop; 5 quick clicks (dizzy spin); right-click Send home (it walks in, sleeps with closed eyes, the loop goes quiet); Let slime out; an angry slime marches to the centre with angry eyes and no glow; clicks pass through everywhere except the slime, the bubble and the room miniature; turn on macOS "Reduce motion" and check the slime stands still, and Send home and drag still work. Compare CPU after the change.
- U2. Delete `src/room/slimeSprite.ts` by hand (no agent has a delete tool), once T21 is done and no `agent-loop.py` is running (`pgrep -fl agent-loop.py`). Before deleting, run a plain-text search of `src/` for `slimeSprite` (comments and strings too, not only imports); only the file itself and test files may match. T19 checks non-test files by test, but this search is the owner's final proof. Then run `npm test` and `npm run build`. Commit it only as reviewed work, not through the agent folders.
