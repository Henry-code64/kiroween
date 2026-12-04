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
