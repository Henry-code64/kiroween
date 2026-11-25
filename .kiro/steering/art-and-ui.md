# Art and UI

## Room (Cozy Interiors art)
- Furniture comes from the Cozy Interiors pack at its large size only (`src/assets/cozy/props/`): pixel art, 2:1 isometric tiles of 28x14 px, four facings (SE, SW, NW, NE) and a shadow per sprite. Do not mix in the small size.
- The pack has no walls or floors. They are drawn in code in `src/room/roomScenery.ts`, in the pack's Sage, Rose and Blue palettes.
- The floor is a fixed 8x8 tile square. Tall walls on the two back sides, low walls on the two front sides. Players cannot change the room size.
- Everything placed snaps to whole tiles: furniture and rugs cover cells, table add-ons sit on one cell of a table top. Rotate turns a piece a quarter turn through the four facings.
- The room is drawn at the art's own size on a 256x192 view (`src/core/roomLayout.ts`) and shown at the largest whole-number scale that fits, with `image-rendering: pixelated`, so it follows window resizes and stays sharp.
- Shop cards show a 128x128 icon per item, made from the room art in `src/room/shopIcons.ts`, never the room sprite itself.

## Pixel art (slime and UI)
- Slime sprites are 32x32 (placeholder 22x9 until real art arrives).
- Pixel sprites use `image-rendering: pixelated` and whole-number scaling.

## Sprites
- Layered draw order: body, face, clothes, hat.
- Each animation frame has an anchor point (x, y) for the hat, so hats follow the body bounce.
- Colour variants are palette swaps of one base sprite, not separate drawings.
- Placeholder shapes (flat coloured rectangles or blobs) are fine until real art arrives. Keep the sprite interface stable so real art drops in without code changes.

## Palette
UI colours, type, shape and motion rules are in `design.md`. The room art uses its own palette (the Cozy Interiors palettes); the UI tokens do not change with it or with the pet colour.

## Motion and accessibility
- Respect `prefers-reduced-motion`: stop idle bouncing and walking loops, and use static poses or simple fades.
- No flashing or strobing (see safety-and-privacy.md).
- All controls are keyboard reachable with visible focus and labels.
