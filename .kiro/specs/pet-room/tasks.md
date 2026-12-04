# Pet room: tasks

**P1. Send the wall and floor style to the desktop** (R1, R2)
- Status: done (run 20261204-133548)
- Status: pending
- Agent: frontend
- Files: `src/core/desktopLink.ts`, `src/core/desktopLink.test.ts`
- Do: Add `wallStyle` and `floorStyle` (strings, 1 to 64 characters) to the `room` object of the snapshot schema next to `placed`, and fill them from the save's `wallStyle` and `floorStyle` where the snapshot is built. Keep `strictObject` and every other field. Update the existing tests that build a snapshot so they include the two fields.
- Check: `npm test` and `npm run build` pass.

**P2. Draw the website room in the overlay corner** (R1, R2, R3)
- Status: pending
- Agent: frontend
- Depends on: P1
- Files: `src/overlay/main.ts`
- Do: Replace the placeholder `drawRoom(ctx, { doorway: true })` room with the website's room art. Use the same pieces as `src/room/RoomCanvas.tsx`: the wall and floor style through `roomDef(...)?.style` (fallback 'sage' and 'oak'), `drawBackScenery`, the item draw ops from `src/core/roomLayout.ts` for the snapshot's `placed` items, sprite images from `spriteImage` (redraw when a sprite loads), then `drawFrontWalls`. Draw into the existing room canvas at its existing scale, with image smoothing off. Include the wall and floor style in the key that decides when to redraw. Keep the room box position, size and click handling.
- Check: `npm test` and `npm run build` pass.
