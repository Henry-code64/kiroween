# Art and UI

## Pixel art
- Sprites are 32x32.
- The room renders on a 320x180 logical canvas. Scale to the screen by whole-number factors only.
- Canvas and sprite elements use `image-rendering: pixelated`. Disable image smoothing on the 2D context.
- Isometric corner room: two back walls and a floor.

## Sprites
- Layered draw order: body, face, clothes, hat.
- Each animation frame has an anchor point (x, y) for the hat, so hats follow the body bounce.
- Colour variants are palette swaps of one base sprite, not separate drawings.
- Placeholder shapes (flat coloured rectangles or blobs) are fine until real art arrives. Keep the sprite interface stable so real art drops in without code changes.

## Palette
UI colours, type, shape and motion rules are in `design.md`. The room art uses its own palette (blue/cream wallpaper, wood floor, teal couch); the UI tokens do not change with it or with the pet colour.

## Motion and accessibility
- Respect `prefers-reduced-motion`: stop idle bouncing and walking loops, and use static poses or simple fades.
- No flashing or strobing (see safety-and-privacy.md).
- All controls are keyboard reachable with visible focus and labels.
