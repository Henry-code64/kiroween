# Slime blink: requirements

The room slime blinks now and then. This is a small polish on the existing slime animation (`src/core/slime.ts`, `src/room/useSlime.ts`). It adds no new art, no new setting and no new screen.

## Constraints
- Art already exists: `SLIME PIXEL/eyes/eye closed 1.png` and `eye closed 2.png` (note the space before the number). No new art.
- The new part goes through `scripts/make-slime-assets.py`. Nothing in `src/assets/slime/` is edited by hand.
- `src/core` stays pure: randomness is passed in. Timers live in `src/room/useSlime.ts` and are cleaned up.
- Timing of walking, frame swapping and the idle mouth swap does not change.
- No flashing or strobing. A blink is one 150 ms closed-eye frame, at most once every 3 seconds.

## 1. Art
1.1 `scripts/make-slime-assets.py` has a part `eye-closed` that reads `eyes/eye closed {n}.png`. Running the script writes `src/assets/slime/eye-closed-1.png` and `eye-closed-2.png`, both 64x64 like the other parts.
1.2 `allSlimeParts()` includes `eye-closed-1` and `eye-closed-2`, so `preloadSlime` loads them with the other parts and the first blink shows no gap.
1.3 The existing test that checks every listed part file exists passes with the two new files.

## 2. When it blinks
2.1 A blink swaps the eye layer to `eye-closed-<frame>`. The frame number is the same as the body's (rule: all layers share one frame).
2.2 It blinks only in the `idle` and `happy` moods. In `angry`, `sad` and `gifting` the eye layer is never `eye-closed`, even if a blink is requested.
2.3 When the slime faces away (`upRight`, `upLeft`) there are no eye layers, so a blink adds none.
2.4 Mouth, base, accessories and mirroring are unchanged by a blink. The only difference in the layer list is the eye part.
2.5 With `prefers-reduced-motion: reduce` the slime never blinks and no blink timer is started.
2.6 No blink while the slime is not shown (`active` is false: editing the room or the slime is out on the desktop).

## 3. How often
3.1 The wait from one blink to the next is random, from 3000 ms up to (not including) 6000 ms. The first blink also waits this long.
3.2 The eyes stay closed 150 ms, then open.
3.3 The random wait is a pure function in `src/core/slime.ts` that takes `rand` as an argument. Out of range or non-finite `rand` values still give a delay inside the range.

## 4. Other animations are not disturbed
4.1 A blink does not stop or restart a walk: the walk path, step count and quarter-second step timer carry on. The wait before the next walk is not restarted by a blink.
4.2 A blink does not reset the idle mouth swap timer or change the idle mouth.
4.3 A blink does not change the 1 second frame swap.
4.4 A mood change while the eyes are closed opens them at once: the new mood's own eyes show, and the blink wait starts again.

## 5. Cleanup
5.1 Unmounting the slime, a change of mood, `active` becoming false, and reduced motion clear every blink timer. No timer fires after cleanup.

## 6. Tests (Vitest, fast-check)
`nextBlinkDelay` stays inside 3000 to under 6000 for any `rand`; `slimeLayers` with a blink swaps only the eye part in `idle` and `happy` facing down; never uses `eye-closed` in `angry`, `sad`, `gifting`; adds no eye facing away; uses the same frame number on every layer; `allSlimeParts` lists both closed-eye files and the files exist.

## Out of scope
- Desktop overlay pet (`pet.html`, `src/overlay`) and its placeholder sprite.
- New or redrawn art, including a half-closed frame.
- Changing the timing of any other animation (frame swap, walk, idle mouth, reactions).
- A setting to turn blinking off (reduced motion already does).
- Blinking in `angry`, `sad` or `gifting`, or double blinks.
- Hook tests with a DOM (the root project has no DOM test setup). The hook is checked by hand.

## Steering notes
- `product.md` lists the MUST and LATER tiers, and a blink is in neither. You asked for it directly, so this spec goes ahead. I did not change the rule.
- `art-and-ui.md` says frames 1 and 2 alternate every second and every layer uses the body's frame number. The blink follows this and adds no frame logic.
- `animator.json` can write only `src/**` and `scripts/make-slime-assets.py`. `docs/ASSETS.md` already lists `src/assets/slime/*.png` made from `SLIME PIXEL/`, so no edit there is needed. The artist and licence on that row are still marked "TODO: confirm".
