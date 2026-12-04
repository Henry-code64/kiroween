# Haunt: tasks

**R1. Full room on the desktop** (R1, R6)
- Status: done (run 20261204-170347)
- Status: pending
- Agent: frontend
- Files: `src/core/desktopLink.ts`, `src/core/desktopLink.test.ts`, the file that calls `buildSnapshot` (find it), `src/overlay/main.ts`
- Do: `buildSnapshot` always sends `placed: []`, so the desktop room has no furniture. Add `rot` (0 to 3, the same union as `save.ts`) to the snapshot's `placed` items, add `placed` to `SnapshotExtras`, pass the save's `placed` from the caller, and send it (at most 64 items). In `src/overlay/main.ts`, use each item's real `rot` instead of 0 when building draw ops, and after `drawFrontWalls` call `drawNightLight(ctx, lampCentres(ops), '#1B1230', '#F6B25A')` from `src/room/nightLight.ts`, so the corner room matches the website. Update the existing snapshot tests.
- Check: `npm test` and `npm run build` pass.

**W1. Focus music as a scroll wheel** (R2, R6)
- Status: done (run 20261204-170558)
- Status: pending
- Agent: frontend
- Files: `src/pages/ChoiceWheel.tsx` (new), `src/pages/TimerPanel.tsx`
- Do: Make `ChoiceWheel`, a wheel for text choices that copies `MinutesWheel`'s markup, classes, scroll-snap, keyboard and aria pattern (`role="listbox"`, options, `aria-activedescendant`, compact option), with props `options: { value: string; label: string }[]`, `value`, `label`, `onChange`, `idPrefix`. In `TimerPanel.tsx` replace the focus music `<select>` with `ChoiceWheel` labelled "Focus music" over `MUSIC_CHOICES`, compact, with a visible "Focus music" label above it like the minutes wheel. Same behaviour: default Off, changing it stops the old sound and plays the new one, unmount stops it.
- Check: `npm test` and `npm run build` pass.

**F1. Flashlight cursor** (R3, R6)
- Status: done (run 20261204-170713)
- Status: pending
- Agent: frontend
- Files: `src/pages/Flashlight.tsx` (new), `src/App.tsx`
- Do: Build the flashlight exactly as design.md says, as a component mounted once in `App.tsx`. Size the canvas to the window (and on resize) in CSS pixels times devicePixelRatio. Read --night from CSS with '#1B1230' as fallback. Draw only on mouse pointer moves, inside requestAnimationFrame, at most once per frame. Remove listeners on unmount.
- Check: `npm test` and `npm run build` pass.

**D1. More Halloween and hover effects** (R4, R6)
- Status: done (run 20261204-170828)
- Status: pending
- Agent: designer
- Files: `src/styles/pages.css`, `src/styles/components.css`
- Do: Add, in box-shadow pixel art with tokens only: a small spider hanging on a 1px var(--bone-dim) thread from the top of the Home hero's right side; a row of three small pumpkins (var(--lamp) with var(--night) faces) along the bottom-right of the timer panel; two pixel tombstones (var(--wall-light) with "RIP" dots in var(--night)) at the bottom-right of `.room-fit`; two candles (var(--bone) wax, var(--lamp) flame) at the Shop head's right; a small ghost in the Shop sidebar's empty space. All `pointer-events: none`, never over text or controls. Add hover and press effects as design.md says to `.btn`, `.card`, `.tab`, `.subtab` and nav links.
- Check: `npm test` (including `rules.test.ts` and `guards.test.ts`) and `npm run build` pass.

**A1. Spooky motion** (R5, R6)
- Status: done (run 20261204-171413)
- Status: pending
- Agent: animator
- Files: `src/styles/motion.css`
- Do: Animate the D1 pieces in `steps()` timing: the spider slowly drops 12px and climbs back (5s), the candle flames flicker by swapping box-shadow frames (1.2s), the pumpkins' faces glow by swapping var(--night) and var(--ember) (3s), and the Shop ghost drifts 6px side to side (4s). Add `animation: none` for all of them in the existing reduced-motion block. No opacity.
- Check: `npm test` (including `rules.test.ts`) and `npm run build` pass.
