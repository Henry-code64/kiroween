# Night room: design

Look: the room is the only warm light on a dark night. Everything outside the lamp glow sits in cool --night shade, so the lamp and the slime pop.

- Night shade (R1): after all room art and the front walls are drawn, and before the edit selection, fill the 256x192 view with --night using globalCompositeOperation 'multiply' at alpha 0.55. Reset the composite mode and alpha after.
- Lamp light (R2): for each placed lamp, take its glow centre at the sprite's horizontal middle and a quarter of its height from the top. Draw three bands as pixel diamonds (|dx| + |dy| <= r) built from 1-view-pixel fillRect rows, never arc(), with radius 44, 30 and 16, in --lamp with 'screen' at alpha 0.10, 0.14 and 0.18. Both colours are read from CSS custom properties on the canvas, with the token hex as fallback.
- Night sky (R3): .home gets a ::before layer behind the content, with pointer-events none, holding 1px stars made from box-shadow in var(--bone-dim) and var(--wall-light), scaled to 3px squares. A 24px square pixel moon in var(--bone) with a var(--bone-dim) crater sits top right. No images, gradients, blur or opacity.
- Bold type (R4): the timer readout is 88px from 1024px, 72px from 768px and 64px below. Page titles use the display font at 32px or more.
