# Night room: tasks

T1 and T2 touch different files.

**T1. Night shade and lamp light on the room canvas** (R1, R2, R5)
- Status: done (run 20261204-092810)
- Status: pending
- Agent: frontend
- Files: `src/room/nightLight.ts` (new), `src/room/RoomCanvas.tsx`
- Do: Create `src/room/nightLight.ts` exporting `lampCentres(ops)`, which returns `{ x, y }` for each draw op whose sprite key contains `lamp`, using the sprite's width and height as in design.md, and `drawNightLight(ctx, centres, night, lamp)`, which draws the shade and the three diamond bands exactly as design.md says. Diamonds are fillRect rows, never arc(). In `RoomCanvas.tsx`, call it right after `drawFrontWalls(...)` and before `drawSelection(...)`, reading `--night` and `--lamp` from `getComputedStyle(el)` with `#1B1230` and `#F6B25A` as fallbacks. Change nothing else in the draw order, pointer code or props.
- Check: `npm test` and `npm run build` pass. With a lamp in the room the area around it is warm and the rest is dark. With no lamp there is no glow.

**T2. Night sky and bold type** (R3, R4, R5)
- Status: done (run 20261204-093025)
- Status: pending
- Agent: designer
- Files: `src/styles/pages.css`, `src/styles/base.css`
- Do: Add the night sky layer and the moon on `.home`, and the bold readout and title sizes, as design.md says. Tokens only. Keep every existing rule that is not about these looks.
- Check: `npm test` (including `src/styles/rules.test.ts` and `src/guards.test.ts`) and `npm run build` pass. Stars and moon never cover text or buttons and never catch clicks.

**T3. Brighter night: shade only the art, stronger lamp pool** (R1, R2, R5)
- Status: done (run 20261204-093425)
- Status: pending
- Agent: frontend
- Files: `src/room/nightLight.ts`, `src/room/nightLight.test.ts`
- Do: The room is too dark and the shade also paints the empty canvas around the room. In `drawNightLight`, draw the shade with globalCompositeOperation 'source-atop' and alpha 0.38, so only pixels that already hold art get darker and the canvas stays transparent around the room. Draw the lamp bands with 'source-atop' too, radius 56, 38 and 20, alpha 0.16, 0.22 and 0.30, so the warm pool lands on the walls, floor and furniture only. Keep fillRect diamonds, one centre per lamp, and the composite and alpha reset. Update the existing test values to match.
- Check: `npm test` and `npm run build` pass.

**T4. Sky around the room, not behind the panel** (R3, R5)
- Status: done (run 20261204-093527)
- Status: pending
- Agent: designer
- Files: `src/styles/pages.css`
- Do: The stars and moon on `.home::before` and `.home::after` hide behind the opaque hero panel. Remove those two rules. Put the night sky on the element that holds the room canvas (the room area around `.room-stage`, the one with the --night background), behind the canvas, so it shows around the room at 375, 768 and 1280: about 30 stars as 3px squares spread over the whole area in var(--bone-dim) and var(--wall-light), and a 24px pixel moon in var(--bone) with a var(--bone-dim) crater in the top right corner of that area. pointer-events none, tokens only, no gradient, blur, opacity or images. The canvas itself and its pointer handling stay as they are.
- Check: `npm test` (including `rules.test.ts` and `guards.test.ts`) and `npm run build` pass.

**T5. Softer, rounder lamp glow and a brighter room** (R1, R2, R5)
- Status: done (run 20261204-095510)
- Status: pending
- Agent: frontend
- Files: `src/room/nightLight.ts`, `src/room/nightLight.test.ts`
- Do: The owner finds the glow too strong and blocky and the room too dark. Lower the shade alpha from 0.38 to 0.24. Draw each lamp band as a pixel circle (dx*dx + dy*dy <= r*r) built from 1-view-pixel fillRect rows, not a diamond, with radius 48, 32 and 18 and alpha 0.07, 0.10 and 0.14. Keep 'source-atop', one centre per lamp, never arc(), and the composite and alpha reset. Update the test values and shape checks to match.
- Check: `npm test` and `npm run build` pass.

**T6. Bigger moon, more and brighter stars** (R3, R5)
- Status: done (run 20261204-095651)
- Status: pending
- Agent: designer
- Files: `src/styles/pages.css`
- Do: The owner wants a more striking sky in `.room-fit`. Make the moon a 48px pixel moon in var(--bone) with two var(--bone-dim) craters (8px and 4px), in the top right corner of the area, built with box-shadow squares. Raise the stars to about 50, spread over the whole area at 375, 768 and 1280, with most at 3px and about 8 bright ones at 6px in var(--bone). Keep pointer-events none and the layer behind the canvas. Tokens only, no gradient, blur, opacity or images.
- Check: `npm test` (including `rules.test.ts` and `guards.test.ts`) and `npm run build` pass.

**T7. Night sky on the Shop page** (R3, R5)
- Status: done (run 20261204-100817)
- Status: pending
- Agent: designer
- Files: `src/styles/pages.css`
- Do: Carry the same night mood to the Shop. Give `.page--shop` a star layer behind its content (a `::before` with pointer-events none and z-index below the content, with `isolation: isolate` on `.page--shop`), with the same star style and colours as `.room-fit`, so stars show in the page background and gutters around the head, sidebar and grid at 375, 768 and 1280. Add a smaller 24px pixel moon in the top right of `.page--shop`, never over the coin pill or text. Cards, buttons, the buy bar and their colours stay as they are. Tokens only.
- Check: `npm test` (including `rules.test.ts` and `guards.test.ts`) and `npm run build` pass. Stars and moon never cover text or controls or catch clicks.

**T8. Twinkling stars** (R3, R5)
- Status: done (run 20261204-101005)
- Status: pending
- Agent: animator
- Files: `src/styles/motion.css`
- Do: Make the stars in `.room-fit::before` and `.page--shop::before` twinkle: one `@keyframes star-twinkle` that swaps the star box-shadow colours between var(--bone-dim), var(--wall-light) and var(--bone) in `steps(1)` jumps, 3.2s, infinite, on those two layers only. Add `animation: none` for both in the existing reduced-motion block. No opacity, no transform, no other rule changes.
- Check: `npm test` (including `rules.test.ts`) and `npm run build` pass.
