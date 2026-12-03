# Desktop slime art: design

Idea: the roaming desktop pet (`pet.html`, `src/overlay`) shows the same layered slime as the website room, and does less work while idle. Colour, type, shape and motion rules come from `.kiro/steering/design.md` and are not changed here. The overlay has no new colour, font, asset or setting.

Check on start: `pgrep -fl agent-loop.py` was refused in this run, so the designer could not confirm that no loop is running. Demo Mode is finished (T1 to T17 done). This file is the only file written; the loop script that started this run owns the folder.

## What the player sees

| Before | After |
| ------ | ----- |
| A 22x9 placeholder blob, drawn by `slimeSprite.ts`. | The room slime: body, face and mouth layers from `src/assets/slime/`, the same pixels as the website room. |
| One facing mirrored left or right. | Four facings. Walking up shows the back (no eyes, mouth or moustache). Down-right is the mirrored art. |
| Static pose. | Frames 1 and 2 swap every second, and the slime blinks like the room slime. |
| Angry has a glow. | Angry uses the `eye-angry` art. No glow, no colour wash. |
| Slime picks a new waypoint on each website update. | It keeps walking to its current target. |
| Reduced motion is not handled. | Static pose, see "Reduced motion". |

Everything else the player does stays: roam, pauses, drag, fall, happy on click, dizzy on 5 quick clicks, march to the centre when angry, walk home, sleep in the room miniature, tray items "Send home", "Let slime out" and "Roam while studying", bubble text and click-through.

## Size and layout (for the animator)

The stage canvas stays low resolution: 1 logical pixel = `PIXEL_SCALE` (2) CSS pixels, drawn with `image-rendering: pixelated`.

- Full size: 1 art pixel = 1 logical pixel = 2 CSS pixels. The 64x64 part is 128x128 CSS pixels. The idle body (x 10 to 56, y 11 to 54) is about 92x86 CSS pixels, close to the old 132x54. Use whole numbers only. `SLIME_SCALE` is 1, never a fraction.
- Hit box and `SLIME_SIZE`: the body, not the empty canvas. Use `{ w: 46, h: 43 }` logical pixels. `SLIME_HIT_MARGIN` stays, so a thin click edge is forgiving. Do not use the full 64x64: the empty corners would catch clicks that should pass to the desktop.
- Feet: the art pivot is `SLIME_PIVOT` (33, 53), which sits on the body's horizontal centre. Mirrored art flips around the 64 px canvas, so its pivot x is 64 - 33 = 31. Draw with the mirrored pivot, or the slime jumps 2 logical pixels when it turns.
- Miniature: inside the room one art pixel is `SLIME_ROOM_SCALE` (0.5) room pixel, as in the website room. `MINI_SCALE` = `SLIME_ROOM_SCALE * ROOM_SCALE / PIXEL_SCALE` = 0.25 of full size. The sleeping body is about 23x21 CSS pixels, so the 168x156 miniature still reads as a room with a slime in it. Keep the sleep spot at `REST_FEET`.
- Door, study spot, angry centre and the bubble anchor all use the new `SLIME_SIZE`, so they follow without new numbers. The bubble stays 8 CSS px above the top of the hit box (the body top, not the canvas top).
- Slime stays fully on the work area and never overlaps the room miniature unless it is walking in or out of the door (existing roam rules).
- Book (`drawBook`) and sleep Z (`drawZ`) stay. Move the book to the new hand position: beside the feet, at the facing side, 1 art pixel below the body bottom.

## Faces and poses

| State | Eyes | Body | Notes |
| ----- | ---- | ---- | ----- |
| walk, idle, study | `idle` (neutral) | `base-idle` | Mouth: the slime's idle mouth pick, as in the room. |
| happy (click) | `happy` | `base-idle` | Short hop stays (not in reduced motion). |
| angry | `angry` | `base-idle` | No glow, no ember colour. Marches to the screen centre. |
| sad | `cry` / sad mouth | `base-idle` | Existing sad state. |
| sleep (in miniature) | `closed` | `base-idle` | Frame 1 and 2 swap, Z rises as now. |
| dizzy | `idle` | `base-idle` | No art exists. Keep the left-right spin (facing alternates downLeft, downRight). |
| held (drag) | `idle` | `base-hold-front` | Arms out. Facing down while held. |

Facing rules (one pure, tested function):
- Compare the movement vector with a small dead zone. Right and down gives `downRight`, left and down `downLeft`, right and up `upRight`, left and up `upLeft`.
- Still: keep the last facing. Reacting (happy, dizzy, held, angry, sad) and sleeping: face down (keep the last left or right).
- Study sitting by the room faces down, towards the player.
- The facing changes only when the horizontal or vertical part of the move is clearly larger than the dead zone, so a slime walking straight left does not flicker between down and up.

## Motion

- Frame swap: 1 and 2 swap every second. Blink uses `nextBlinkDelay` and `BLINK_HOLD_MS`. Both are discrete swaps of art, not fades, and are slow (once per second at most for frames, seconds apart for blinks). No flashing.
- Movement keeps `steps()`-like pixel motion: the slime moves in whole logical pixels, no sub-pixel blur.
- Hops, squash and dizzy spin stay.
- Frame rate: about 30 fps while moving, animating or showing a bubble; about 5 fps when still. When the slime is home, asleep in the miniature and the overlay is hidden: no draw, no timer. `comeOut` restarts the loop, and the first frame after the restart uses a fresh time so the slime does not jump.
- Redraw cost: clear and redraw only the box that covers the old and new slime, plus the book. The room canvas is untouched.

## Reduced motion (`prefers-reduced-motion: reduce`)

- No roaming, no hop, no spin, no blink, no frame swap, no squash, no Z rise, no march.
- Static pose: frame 1, idle face, facing `downLeft`, standing at its current spot.
- Click still gives happy (face change only, no hop). Five quick clicks still show the bubble but the face stays idle, with no spin.
- Drag, drop and "Send home" still work. Dragging moves the slime with the pointer. Drop places it at the drop spot with no fall. "Send home" and an angry march place it at the end point (door, centre) at once and then go in or stand there. Colour and face changes stay.
- Sleeping in the miniature: closed eyes, frame 1, one still Z.
- Read the setting on start and on change (`matchMedia` listener), not each frame.

## States

- **Loading:** until the parts for the current look are loaded, draw no slime at all. Never draw a body without its face (`composeSlime` skips parts that are not ready). Call `preloadSlime` on start; on each load, redraw once. Click-through works as normal and the bubble can show. No spinner.
- **Error:** if a face part fails to load, draw the body alone. If the body fails, draw nothing and show the bubble "Couldn't load my art. Restart the desktop slime." once. The tray menu still works.
- **Empty (website not connected):** the slime roams and the bubble says "Open the website to study with me", as today. Click shows the same line.
- **Offline (website closed or link lost):** the slime keeps roaming and the bubble "Website closed" shows for 6 seconds, as today. The timer line reads "No session running". Nothing new to learn.
- **Hidden at home:** nothing drawn, nothing waking the CPU.

## Keyboard and pointer

The overlay is click-through and has no keyboard focus in normal use. Everything the pointer does has a keyboard path through the tray menu: "Send home", "Let slime out", "Roam while studying". Only the bubble is a focusable control. It keeps the 3px `--lamp` focus outline with 2px offset, 44px minimum height and hover border in `--lamp`. The slime cursor stays `grab` and `grabbing`.

## CSS (`src/overlay/overlay.css`)

No change in `src/styles/`. In `overlay.css`:
- Keep the transparent page, the bubble style and the cursor rules as they are.
- Keep `canvas { image-rendering: pixelated }`. Add no animation, glow, filter or blur.
- No `opacity` on text. The bubble uses `--bone` on `--wall` with `var(--border)` and `var(--shadow)`.

## Component and code changes for the other agents

Animator (`src/**` only):
1. `src/core/overlayLayout.ts`: `SLIME_SCALE` 1, `SLIME_SIZE` `{ w: 46, h: 43 }`, `MINI_SCALE` 0.25 (derived from `SLIME_ROOM_SCALE`). Update the comments that mention the 22x9 placeholder.
2. New pure function for facing in `src/core` (movement vector, last facing, reacting flag).
3. `src/room/slimeCanvas.ts` or the overlay renderer: draw with `slimeLayers`, `composeSlime`, `preloadSlime`, at pivot (33, 53) or (31, 53) when mirrored. Keep `drawBook` and `drawZ`. Remove `slimeSprite.ts` code only if unused.
4. `src/overlay/main.ts`: partial clear, drop the 50 ms hit-test interval in favour of the frame loop plus mouse events (keep the 100 ms hold and the slime-under-still-cursor case), stop and restart the loop at home, `matchMedia` for reduced motion, no `ember` glow.
5. `src/overlay/actor.ts`: `setView` with the same state keeps the target.

Tester: tests listed in the task, plus the facing dead zone, mirrored pivot, reduced-motion placement at the end point, and the static pose (frame 1, idle, `downLeft`).

## Do not change

- Colours, tokens, fonts, bubble copy and tray labels.
- Accessories on the desktop pet, the timer window, focus reactions from the website, the new room art in the miniature, several monitors.
- `desktop/**`, package files, timer, coins, saves, webcam and cloud code.
- Click-through: only the slime body, the bubble and the room miniature catch clicks.

## Owner check (U1)

On the Mac run `npm run desktop:dev`. Check roam in all four directions (back view when going up), drag and drop, five quick clicks, right-click "Send home", "Let slime out", and that clicks pass through everywhere else. Turn on Reduce motion in macOS settings and check the static pose, drop and "Send home". Compare CPU in Activity Monitor before and after, with the slime still and with it hidden at home.
