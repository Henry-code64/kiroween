# Desktop slime art: design

Read `requirements.md` first. R numbers below point to it.

## Approach

Keep `SlimeActor` (movement) and `main.ts` (drawing, input, loop). Swap the placeholder drawing for the room's art, add small pure functions in `src/core` for the new rules, and make the loop stop when nothing changes. Each step keeps `npm run build` and `npm test` green, so old exports stay until the last build task removes them.

## Art and size (R1, R2)

Art: 64x64 parts, feet on `SLIME_PIVOT` (33,53). Mirrored art flips the whole canvas, so its pivot x is `64 - 33 = 31` (same rule as `RoomCanvas.drawSlime`).

`src/core/overlayLayout.ts` changes (core cannot import `src/room`, so the art numbers are copied and a test compares them to `slimeArt.ts`):

```ts
export const SLIME_SCALE = 1                       // logical px per art px
export const SLIME_ART_PX = 64                     // = SLIME_ART
export const SLIME_PIVOT_PX = { x: 33, y: 53 } as const // = SLIME_PIVOT
export const SLIME_ROOM_SCALE = 0.5                // = slimeArt SLIME_ROOM_SCALE
export const MINI_SCALE = (SLIME_ROOM_SCALE * ROOM_SCALE) / (PIXEL_SCALE * SLIME_SCALE) // 0.25
export const SLIME_SIZE: Size = { w: 46, h: 42 }   // body box, art x 10..56, y 11..53
```

Box and feet: `feetToPos` and `posToFeet` already use the bottom centre of `SLIME_SIZE`, which is the pivot. Art top-left on the stage is `feet - pivot * scale` (pivot x is 31 when mirrored). Everything else (`studySpot`, `screenCentre`, `doorOutsideFeet`, `clampBoxToArea`, `groundFor`, bubble anchor from `actor.box()`) reads `SLIME_SIZE` and needs no edit.

Inside the miniature: `drawArtSlime` at `SLIME_ROOM_SCALE * ROOM_SCALE` canvas px per art px (0.5), feet at `roomFeetInCanvas()`. The slime shrinks from 1 to `MINI_SCALE` (0.25 logical = 0.5 CSS px per art px) during the trip; `tripScale` is unchanged.

## New pure code in `src/core` (frontend)

`overlayFacing.ts` (R4)
```ts
import type { Facing as SlimeFacing } from './slime'
export function moveFacing(dx: number, dy: number, last: SlimeFacing): SlimeFacing
export function faceDown(last: SlimeFacing): SlimeFacing   // downLeft or downRight, same side as last
```
Side: right if dx > 0.01, left if dx < -0.01, else the side of `last` (`downRight` and `upRight` are right). Up if dy < -0.01 and `-dy * 2 >= |dx|`. Both under 0.01: return `last`.

`overlayLook.ts` (R3, R13)
```ts
export type FaceKind = 'idle' | 'happy' | 'angry' | 'sad' | 'closed'
export function faceFor(state: PetState): FaceKind   // sleep -> closed; happy/angry/sad as named; rest, held, dizzy, study, walk, idle -> idle
export function overlayLook(face: FaceKind, facing: SlimeFacing, frame: Frame, opts: { held: boolean; blinking: boolean }): SlimeLook
```
`overlayLook` calls `slimeLayers(mood, facing, frame, VARIANT, [], opts.held, blinking)` with `VARIANT = { idleMouth: 'happy', angryMouth: 'neutral' }`. Mood is `idle` for idle and closed, otherwise the same name. Closed passes `blinking = true` (idle mood can blink, so `eye-closed` is chosen). Blink for the other faces passes `opts.blinking` (`slimeLayers` itself ignores it for angry and sad).

`overlayAnim.ts` (R5, R12)
```ts
export const FRAME_MS = 1000
export function frameAt(nowMs: number, reduced: boolean): Frame            // reduced -> 1
export interface BlinkState { startAt: number }
export function initBlink(nowMs: number, rand: () => number): BlinkState    // startAt = now + nextBlinkDelay(rand)
export function stepBlink(s: BlinkState, nowMs: number, rand: () => number, enabled: boolean): { state: BlinkState; blinking: boolean }
```
`blinking` is true when `enabled` and `startAt <= now < startAt + BLINK_HOLD_MS`. When `now >= startAt + BLINK_HOLD_MS`, or when not enabled, `startAt` is set to `now + nextBlinkDelay(rand)`. No clock and no `Math.random` inside: main passes `performance.now()` and a seeded `makeRng`.

`overlayLoop.ts` (R9, R11)
```ts
export const FRAME_ACTIVE_MS = 33
export const FRAME_IDLE_MS = 200
export function loopDelay(i: { animating: boolean; bubbleOn: boolean; blinking: boolean; atHome: boolean; hidden: boolean }): number | null
// null when atHome && hidden. 33 when animating || bubbleOn || blinking. Else 200.
export function frameDt(lastMs: number | null, nowMs: number): number   // 0 when lastMs is null (after a stop); else clamp((now-last)/1000, 0, 0.25)
export function slimeDrawRect(feet: Vec, scale: number, hopPx: number): Rect
// whole numbers; covers art box [feet.x - 35*scale, feet.x + 35*scale] x [feet.y - 53*scale - hop, feet.y + 11*scale] (35 covers both pivot sides and the book), plus 1 px each side.
```
`hitTest.ts` gets (R10):
```ts
export function releaseDelay(s: InteractiveState, nowMs: number, holdMs = HIT_HOLD_MS): number | null
// null when not interactive; otherwise max(0, s.lastOverMs + holdMs - nowMs)
```

## Actor (`src/overlay/actor.ts`, animator)

Additive first, cleanup last.

- `reducedMotion = false` public field.
- `look: SlimeFacing = 'downLeft'` public field. After each `update` that moved the box (not falling, not held), `look = moveFacing(newPos - oldPos, look)`. While held, reacting (`happy`, `sad`, `dizzy`, `angry` with no target) or inside, `look = faceDown(look)` in `pose()` (the field keeps the last real direction). During `entering` or `leaving` the direction is the sign of the path segment: entering goes `out -> door -> rest`, leaving is the reverse, so `moveFacing(to - from)` of that segment.
- `Pose` gains `look: SlimeFacing`, `faceKind: FaceKind` (`faceFor(state)`, or `closed` when inside or when entering past 1.5), `held: boolean`. Old fields stay until the cleanup task (then `facing`, `ember`, `squashX`, `squashY` and `face` go; `facing` of roam, `1 | -1`, stays as a private input for `stepRoam`, and the book side comes from `look`).
- Dizzy: `look` alternates `downLeft` and `downRight` every `DIZZY_SPIN_MS` (150) unless `reducedMotion`.
- `hop` is false when `reducedMotion`.
- `setView(state)`: `if (state === this.view.state) return`; else set state and clear `target` (R7).
- Reduced motion in `update` (R12), checked after the held and reaction handling:
  - falling: place at `groundFor(...)`, `falling = null`.
  - `entering`: `trip = { phase: 'inside', progress: 0 }`; `leaving`: `trip = INITIAL_TRIP` and `pos = feetToPos(doorOutsideFeet)`.
  - outside, wants the room: `pos = feetToPos(doorOutsideFeet)`, then `trip = inside`.
  - outside, `study` without roam: `pos = studySpot`; `angry`: `pos = screenCentre`; `idle`, `walk`, study with roam: no move. `moved` stays false.
  - Positions go through `clampBoxToArea`.
- `animating(now)` is unchanged (it is false in reduced motion unless held or reacting).

## Drawing (`src/overlay/main.ts`, animator)

`slimeCanvas.ts` gets:
```ts
export function drawArtSlime(ctx, look: SlimeLook /* core */, feetX, feetY, scale, onLoad: () => void): void
// composeSlime(look, onLoad) then drawImage at (round(feetX - pivotX*scale), round(feetY - 53*scale), 64*scale, 64*scale), smoothing off.
export function drawBook(ctx, feetX, feetY, facing, scale = 1, gap = 13)   // gap is new and optional
```
The overlay calls `drawBook(ctx, x, y, side, SLIME_SCALE, 28)`.

Render per frame (R1, R5, R9, R13):
1. `pose = actor.pose(now)`; `frame = frameAt(now, reduced)`; blink from `stepBlink(blink, now, rng, !reduced && canBlinkFace && front)`.
2. `look = overlayLook(pose.faceKind, pose.look, frame, { held: pose.held, blinking })`.
3. `hop = pose.hop && floor(now / 180) % 2 === 1 ? 2 : 0`.
4. Key = rounded feet, scale, `look.layers.join()`, `look.mirror`, hop, book flag. If equal to last key, draw nothing.
5. Else: clear `slimeDrawRect(lastFeet, lastScale, lastHop)` (if any), draw the new slime, draw the book when studying and sitting, store the new draw state. `layout()` resets the stored draw state and clears the whole canvas once.
6. The miniature canvas keeps its own key `in|zFrame|frame`. It clears and redraws the whole (small) miniature canvas as today, and draws the slime with `overlayLook('closed', 'downLeft', frame, ...)` and the `z` above its head (`rest.y - 30`).
7. `preloadSlime(() => { lastKey = ''; lastRoomKey = '' })` once at start so late images trigger a redraw.
8. Remove `colour` and every use of `SLIME_SCALE` as a drawing multiplier other than the book and hop.

## Loop and input (`src/overlay/main.ts`, animator)

- `running`, `timer` and `lastTime: number | null` module state.
- `frame()`: `dt = frameDt(lastTime, now)`; `lastTime = now`; update, `evalInteractive`, render, bubble; `delay = loopDelay({ animating, bubbleOn, blinking, atHome: actor.atHome, hidden: document.visibilityState === 'hidden' })`. Null: `running = false; lastTime = null; return`. Else `timer = setTimeout(frame, delay)`.
- `wake()`: if `running`, return. Else `running = true; lastTime = null; frame()`. Called from `handle` (every message), `pointerdown`, `mousemove`, and `visibilitychange` when visible.
- Remove `setInterval(() => evalInteractive(...), 50)`. In `evalInteractive`, after `interactiveStep`, clear `releaseTimer`; when `interactive.interactive && !over`, set `releaseTimer = setTimeout(() => evalInteractive(performance.now()), releaseDelay(interactive, now) ?? 0)`. Frames and mouse events already call `evalInteractive`, which covers the slime walking under a still cursor and the 100 ms hold.
- Reduced motion: `const reduce = matchMedia('(prefers-reduced-motion: reduce)')`; set `actor.reducedMotion = reduce.matches` at init and on `change` (then `lastKey = ''`, `wake()`).

## Tests plan

Pure core tests sit next to each new file. Overlay tests import `SlimeActor` (it has no DOM) and run `update` with fixed `dt` and `now`. `main.ts` cannot run under Vitest (DOM, canvas), so its rules are checked by reading the source as text, as `Home.test.ts` does. Property tests (fast-check): facing is always valid; dirty rect always contains the art box; slime box stays on screen and out of the miniature; `frameDt` is within 0 to 0.25.

## Who writes what

| Area | Agent |
| ---- | ----- |
| New and changed pure code in `src/core` | frontend |
| `src/overlay/actor.ts`, `src/overlay/main.ts`, `src/room/slimeCanvas.ts`, deleting `src/room/slimeSprite.ts` (T21) | animator |
| Test files | tester |

## Order and files

T1 to T6 and T7 touch different files and may run together (T6 reads `overlayLayout.ts` after T1). T8 follows T1, T3 and T4. T9 and T10 both edit `main.ts`, so T10 runs after T9. T11 (cut the last users of the placeholder) follows T9 and T10. T21 (delete `slimeSprite.ts`) runs last among build tasks; it was split from T11 after T11 failed three rounds, because a check that a file is "not imported" was passed by respelling instead of deleting. The done check for T21 is that the file does not exist. Test tasks follow the code they cover. No two tasks that can run at the same time share a file.

## UI direction

No new UI. The bubble, the hit margin and the cursor classes stay. Nothing warm or green is added; the art carries its own colours. This matches `design.md` in steering (hard edges, no glow, no blur).
