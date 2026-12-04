# Pet room: tasks

**P1. Send the wall and floor style to the desktop** (R1, R2)
- Status: done (run 20261204-133548)
- Status: pending
- Agent: frontend
- Files: `src/core/desktopLink.ts`, `src/core/desktopLink.test.ts`
- Do: Add `wallStyle` and `floorStyle` (strings, 1 to 64 characters) to the `room` object of the snapshot schema next to `placed`, and fill them from the save's `wallStyle` and `floorStyle` where the snapshot is built. Keep `strictObject` and every other field. Update the existing tests that build a snapshot so they include the two fields.
- Check: `npm test` and `npm run build` pass.

**P2. Draw the website room in the overlay corner** (R1, R2, R3)
- Status: done (owner's manager, after 6 failed agent rounds: crop to the measured 256x192 room frame)
- Agent: frontend
- Files: `src/overlay/main.ts`
- Do: The main process now sends `{ type: 'room', room }` (see `src/core/overlayMessages.ts`), with `room.placed`, `room.wallStyle` and `room.floorStyle`, or `null` when not connected. In `handle()`, add `case 'room'`: store it and redraw the room. Build the room exactly like `src/room/RoomCanvas.tsx` does at scale 1, on one offscreen canvas of `ROOM_VIEW.w` x `ROOM_VIEW.h` (256x192): wall and floor style through `roomDef(id)?.style` with fallbacks 'sage' and 'oak'; `drawBackScenery(ctx, wall, floor)`; then the item draw ops from `src/core/roomLayout.ts` for the placed items, each drawn with `spriteImage(op.sprite, onLoad)` at `op.x, op.y` (`onLoad` redraws); then `drawFrontWalls(ctx, wall)`. Then draw that whole offscreen canvas into the existing room canvas with one `drawImage(offscreen, 0, 0, roomCanvas.width, roomCanvas.height)` and image smoothing off, so walls, floor and items share one scale. With `room` null, keep the current empty default room (sage and oak, no items). Replace the old `drawRoom(ctx, { doorway: true })` placeholder. The redraw key includes the placed items, wall and floor. Keep the box position, size and click handling.
- Check: `npm test` and `npm run build` pass.
