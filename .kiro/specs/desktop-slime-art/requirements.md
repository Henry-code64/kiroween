# Desktop slime art: requirements

The desktop overlay (`pet.html`, `src/overlay`) draws a placeholder blob. This spec puts the real layered Study Slime from the website room on it, and cuts the work the overlay does while the slime is idle.

Product tier: LATER (desktop pop-out) and the desktop wrapper stretch goal. See "Steering check" for the gate.

Start only when no agent-loop is running and Demo Mode is finished. Demo Mode is finished: every task in `.kiro/specs/demo-mode/tasks.md` is marked done. This planner session has no shell, so it could not run `pgrep -fl agent-loop.py`; the owner or the loop script must confirm that before the first task starts.

## Existing code this spec reuses

- `src/core/slime.ts`: `slimeLayers`, `Facing` (`downLeft`, `downRight`, `upLeft`, `upRight`), `Frame`, `SlimeVariant`, `nextBlinkDelay`, `BLINK_HOLD_MS`, `canBlink`. Not changed.
- `src/room/slimeArt.ts`: `composeSlime`, `preloadSlime`, `SLIME_ART` (64), `SLIME_PIVOT` (33,53), `SLIME_ROOM_SCALE` (0.5). Not changed.
- `src/room/RoomCanvas.tsx` `drawSlime`: the pivot rule (mirrored art has its pivot at `64 - 33`). Not changed.
- `src/core/overlayLayout.ts`: `SLIME_SIZE`, `SLIME_SCALE`, `MINI_SCALE` (the only values that change), door, rest and study spots.
- `src/core/roam.ts` (`stepRoam`, speeds), `drag.ts`, `roomTrip.ts`, `hitTest.ts` (`interactiveStep`, `HIT_HOLD_MS`), `petState.ts`. Not changed, except one new pure function in `hitTest.ts`.
- `src/overlay/actor.ts` (movement, states) and `src/overlay/main.ts` (drawing, input, loop).
- `src/room/slimeCanvas.ts`: `drawBook` and `drawZ` stay.

## Requirements

**R1. Real art.** The overlay draws the slime from `slimeLayers` and `composeSlime` (preloaded with `preloadSlime`). Nothing in `src/overlay` imports `slimeSprite.ts` or calls the old placeholder `drawSlime`. One art pixel is one logical pixel (2 CSS pixels) at full size, so the 64x64 art is 128x128 CSS pixels. Positions are whole logical pixels.
- Test: a source scan finds no `slimeSprite` import and no `slimeSprite(` call in `src/overlay` and `src/room/slimeCanvas.ts`, and finds `composeSlime`, `preloadSlime` and `slimeLayers` (through the new look function) used by the overlay. `SLIME_SCALE` is 1.

**R2. Sizes match the body.** `SLIME_SIZE` is 46 x 42 logical pixels (art x 10 to 56, y 11 to 53, feet on the pivot row). `SLIME_SCALE` is 1. `MINI_SCALE` is `SLIME_ROOM_SCALE * ROOM_SCALE / (PIXEL_SCALE * SLIME_SCALE)`, which is 0.25: inside the miniature one art pixel is half a room pixel, as in the room. Hit box, drag clamp, falling ground, door, study spot, centre spot and bubble anchor all use `SLIME_SIZE`, so they follow.
- Test: `SLIME_SIZE` equals `{ w: 46, h: 42 }`, `MINI_SCALE` equals 0.25, and the `SLIME_ART`, `SLIME_PIVOT` and `SLIME_ROOM_SCALE` numbers copied into `overlayLayout.ts` equal the ones in `slimeArt.ts` (read as text). The existing layout property test still holds: for any work area from 800x500 to 5000x3000, the study spot, screen centre and door-outside box stay inside the work area and do not overlap the miniature.

**R3. Face mapping.** A pure function maps a pet state to a face: `walk`, `idle`, `study`, `rest`, `dizzy`, `held` give the idle face; `happy` gives happy; `angry` gives angry; `sad` gives sad; `sleep` (and the slime inside the miniature) gives closed eyes. `held` also uses the hold body. Dizzy has no art: it keeps the idle face. The angry look has the `eye-angry` layer and no glow.
- Test: for every state in `PET_STATES` the layers contain the expected eye part (`eye-neutral`, `eye-happy`, `eye-angry`, `eye-cry`, `eye-closed`). `held` uses `base-hold-front` (or `base-hold-back` when facing up). Other states use `base-idle`. `dizzy` equals `walk` except for facing.

**R4. Movement facing.** A pure function picks one of `downLeft`, `downRight`, `upLeft`, `upRight` from a movement vector and the last facing. Left or right comes from the sign of dx. Up needs dy < 0 and `-dy * 2 >= |dx|`; otherwise the facing is down. Movement under 0.01 logical pixels keeps the last facing. With dx near 0 the left or right side of the last facing is kept. While reacting (happy, dizzy, sad, held, angry standing still) the slime faces down on its last side. The two up facings show the back.
- Test: table cases for the eight compass directions and for zero movement. Property: the result is always one of the four facings; zero movement returns the input; the down facing helper never returns an up facing and keeps the side.

**R5. Frames and blink.** Frame 1 and frame 2 swap every second (frame is 1 when `floor(now / 1000)` is even). The blink follows the room: a wait from `nextBlinkDelay` (3 to 6 seconds), then closed eyes for `BLINK_HOLD_MS` (150 ms). Blinking only happens with the idle or happy face and a front facing. Every layer uses the same frame.
- Test: `frameAt(0)` is 1, `frameAt(1000)` is 2, `frameAt(2000)` is 1. The blink step is closed for exactly 150 ms from its start time, never before the start, and the next start is 3000 to 5999 ms after the end. It never blinks when disabled.

**R6. Movement unchanged.** Roam, pauses, drag, fall, happy on click (1500 ms), dizzy on 5 quick clicks (2000 ms spin), march to the screen centre when angry, walk home and sleep in the miniature, and "Roam while studying" keep today's behaviour and speeds (`SPEED_ROAM` 40, `SPEED_STUDY_ROAM` 15, `SPEED_ANGRY` 130, `GO_HOME_SPEED` 55). The dizzy spin alternates `downLeft` and `downRight` every 150 ms with the idle face. Held pauses all movement.
- Test: `roam.ts`, `drag.ts`, `roomTrip.ts` and `clickReaction.ts` are in no task's file list. The speed constants have the values above. Actor tests: a slime in `study` with roam off walks to the study spot and stays; in `angry` it reaches `screenCentre`; with `goHome` it ends inside and calls `onHome` once.

**R7. setView keeps its target.** Calling `setView(state)` with the state it already has leaves the current target and pause unchanged. A different state still clears the target.
- Test: with an actor that has picked a waypoint, `setView` with the same state then `update` keeps moving toward the same waypoint. `setView` with another state clears it.

**R8. Stays on screen, out of the miniature.** For any work area, seed, state and sequence of `update` steps (and for drag and drop), the slime box is inside the logical canvas and does not overlap the miniature rectangle, except while its trip phase is `entering`, `leaving` or `inside`.
- Test: fast-check property over states, seeds and 300 steps of `dt` in 0 to 0.1 s. Plus a drag to every corner and a drop above the miniature.

**R9. Small clears.** The stage canvas is not cleared whole when the slime changes. Only the old slime area (the 64x64 art box at the old position and scale, including the book, plus 1 pixel) is cleared before the new one is drawn. A full clear happens only after a resize (`layout`). A frame where nothing changed draws nothing.
- Test: a pure function returns the dirty rectangle for a feet position, scale and hop; it always contains the art box and the book, and stays whole numbers. A source scan finds no `clearRect(0, 0, stage.width, stage.height)` outside `layout`.

**R10. No polling.** `src/overlay/main.ts` has no `setInterval`. Click-through is evaluated on mouse events, on every drawn frame, and on one timer set only while the window is clickable and the pointer is not over a target. That timer fires when the 100 ms hold ends. A slime that walks under a still cursor becomes clickable on the next frame. A slime that walks away from a still cursor becomes click-through 100 ms after the cursor stops being over it. A press keeps the window clickable until release.
- Test: a pure function returns the ms left of the hold (`HIT_HOLD_MS` at the moment of the last hit, 0 at or after the end, null when not clickable). Source scan: no `setInterval` in `src/overlay`.

**R11. Loop rate and stop.** The frame loop runs at about 30 fps (33 ms) while the slime moves, falls, is held, reacts, or a bubble shows, and at about 5 fps (200 ms) otherwise. When the slime is home (`atHome`) and the page is hidden (`document.visibilityState` is `hidden`) the loop draws nothing and sets no timer. It starts again on `comeOut`, on a message from the main process, on a pointer event, or when the page becomes visible. The first frame after a restart has `dt` 0, so the slime does not jump.
- Test: pure `loopDelay` returns 33, 200 or null for each input combination. `frameDt(last, now)` is 0 after a stop and never more than 0.25. Actor test: after `sendHome` and enough updates `atHome` is true, and `comeOut` makes it false.

**R12. Reduced motion.** With `prefers-reduced-motion: reduce`: the slime does not roam, hop, spin, blink or swap frames, and the miniature slime shows frame 1. It shows a static pose (idle or the state's face, facing down). Clicking, dragging and "Send home" still work. A slime that has a destination (study spot, screen centre, the door when sent home, the door when coming out, the ground after a drop) is placed there at once instead of walking or falling. The setting is read when the overlay starts and on change.
- Test: actor tests with `reducedMotion = true`: `update` never changes `pos` in `walk` or `idle`; `angry` puts `pos` at `screenCentre` in one update; `sendHome` reaches `atHome` within 2 updates; a dropped slime lands in one update; `pose().hop` is false and a `dizzy` pose keeps one facing for any `now`. `frameAt(now, true)` is 1. The blink step with `enabled` false is never closed.

**R13. No flashing.** The angry slime has no glow, no flicker and no colour cycling. The only change over time in the art is the 1 second frame swap and the blink, both off in reduced motion. Fades are not added.
- Test: source scan of `src/overlay` and `src/room/slimeCanvas.ts`: no `rgba(`, `globalAlpha`, `shadowBlur` or `filter` used on the slime.

**R14. No extras.** Changes stay in `src/**`. No change to `desktop/**`, `package.json`, `package-lock.json`, `docs/`, `src/assets/`, `src/styles/`, the timer, coins, saves, webcam or `src/cloud`. No new package, art, font, sound, model or setting. Accessories are not drawn on the desktop pet.
- Test: every file in `tasks.md` starts with `src/`. `guards.test.ts` (core purity, package list) passes. `src/core` new files import nothing from `src/room`, `src/pages`, `src/overlay` or React.

## Out of scope

- Accessories or worn items on the desktop pet.
- The timer window and any timer or coin change.
- Focus reactions from the website (the webcam is not touched).
- The new Cozy Interiors room art in the miniature (`drawRoom` stays as it is).
- Several monitors.
- Any change to `desktop/**` (so no new IPC message and no new window flag).
- New art, new packages, new settings, new sounds.
- Pet recolouring on the desktop. The room art has no colour swap either, so the overlay's unused colour value is dropped.
- A change to the roam speeds, waypoint logic, click timing or the bubble texts.

## Steering check

- **Scope tier (conflict).** `product.md` lists "desktop pop-out" under LATER and says not to start a LATER item before every MUST item works. The overlay already exists, and this spec only improves it, but it is still LATER work. Demo Mode, the last MUST item, is done. The owner must confirm that every MUST item works before the first task runs. This spec does not change the rule.
- **Whole-number scaling.** `art-and-ui.md` asks for whole-number scaling. Full size is exactly 1 art pixel per logical pixel. Inside the miniature, and during the shrink trip, the slime is at 0.5 room pixel per art pixel and in between, as in the room (`SLIME_ROOM_SCALE` 0.5). Image smoothing is off. This is not a new exception; the room does the same.
- **Motion and flashing.** Angry loses its glow band (`rgba` fill) to follow "no flashing, no glow". The frame swap is 1 per second, as in the room. Reduced motion is covered by R12.
- **Core purity.** New pure code goes in `src/core` and takes time and randomness as arguments. `hidden`, `matchMedia`, canvas and timers stay in `src/overlay`.
- **Assets.** No new asset, so `docs/ASSETS.md` is not touched. The art already exists in `src/assets/slime/`.
- **Agent folders and lessons.** Feedback files: none exist for this spec. Lesson "code that must run on every page belongs in `App.tsx`" does not apply (overlay only). Lesson "after any `await` check the request is still wanted" does not apply (no awaits added).

## Open questions

Each one has the choice taken (the one that changes least). Tell the owner if you want another.
1. **Box height.** The owner said the body fills "about x 10-56, y 11-54". Choice: a box of 46 x 42, so its bottom is the pivot row 53. One row of art may sit below the box.
2. **Hidden detection.** The page cannot be told "hidden" by a message and `desktop/**` is off limits. Choice: use `document.visibilityState`. If Electron does not report `hidden` for the overlay window, the loop simply keeps its 5 fps rate when home, which is still lighter than today.
3. **Squash and sit.** The old slime was squashed when held or sad and sitting. Whole-number art cannot squash. Choice: held uses the hold body, sad uses the sad face, sitting uses the normal body (the book still shows when studying).
4. **Hop.** Choice: keep the 180 ms hop but lift by 2 logical pixels (4 CSS pixels), whole numbers.
5. **Mouths.** Choice: idle mouth `happy`, angry mouth `neutral`, fixed (no random swap on the desktop).
6. **Book position.** The body is wider than the old blob, so the book needs more room beside it. Choice: `drawBook` gets an optional gap argument, default unchanged (13), and the overlay passes 28.
7. **Blink at the idle rate.** At 5 fps one 150 ms blink may show in one frame or none. Choice: the loop uses the 30 fps rate while the blink is closed, so the blink shows.
8. **Pet colour.** `colour` in `main.ts` is always `green` and no message sets it. Choice: remove it with the placeholder.
9. **Dizzy while moving.** Dizzy never moved before, so the spin stays in place. Choice: unchanged.
11. **Deleting `slimeSprite.ts`.** T21 failed three rounds because no agent can delete a file and the shell prompt was refused. Choice: the delete is owner step U2 in `tasks.md`. T21 failed again because agents had no shell and no search tool, so it could not prove "no other file uses it". T21 is now limited to reading its three files; the repo-wide plain-text check is done by the T19 test and by the owner in U2. R1's test already passes without the delete, because it scans for imports and calls in `src/overlay` and `slimeCanvas.ts`. The dead file stays until U2.
12. **T18 failed 3 rounds.** The tester wrote the actor tests but could not run `npm test` (shell refused). Choice: split T18 into T18, T22 and T23 (one test file each, so each is small), and tell the tester it cannot run commands; the loop runs `npm test` and `npm run build`. Requirements are unchanged.
10. **Reduced motion and the trip.** Under reduced motion the shrink into the room is also skipped (it jumps to inside). Choice: yes, it counts as walking.
