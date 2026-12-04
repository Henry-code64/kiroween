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
