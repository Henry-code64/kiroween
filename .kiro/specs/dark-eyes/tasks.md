# Dark eyes: tasks

**E1. Eyes in the dark** (R1–R3)
- Status: done (run 20261204-192306)
- Status: pending
- Agent: frontend
- Files: `src/pages/Flashlight.tsx`, `src/core/darkEyes.ts` (new), `src/core/darkEyes.test.ts` (new)
- Do: In `darkEyes.ts` export `placeEyes(count, w, h, avoid: {x,y,w,h}[], rand)` (random spots at least 40px from edges and outside every `avoid` rect) and `litEyes(eyes, mouse, radius)` (indexes inside the light circle). In `Flashlight.tsx`, when the flashlight is active and reduced motion is off, keep 3 pairs of eyes (avoid the room canvas rect, `document.querySelector('.room-fit')`, and the nav). Draw each pair on the same canvas after the dark veil as two 4x4 `--lamp` pixel squares 8px apart (skip pairs inside the light circle). When the light reaches a pair, show a 2-frame blink (eyes as 4x1 lines for 150 ms) and then move it with `placeEyes`. Keep `pointer-events: none`. Test both helpers.
- Check: `npm test` and `npm run build` pass.
