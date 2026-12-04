# Haunt: design

Night, lit by a flashlight. The cursor is the light source: the page is a little dim, and where you point is fully lit.

- Flashlight (R3): one fixed canvas over the page, `pointer-events: none`, z-index below dialogs. On mouse move (pointerType 'mouse', and only when `(pointer: fine)` matches), redraw in a requestAnimationFrame: fill the canvas with --night at alpha 0.30, then clear a pixel circle (dx*dx + dy*dy <= r*r, drawn as 4px blocks) of radius 150px with 'destination-out' fully, and a 40px ring outside it at half strength. Before the first move, or when the mouse leaves the window, draw nothing. No gradients.
- Hover and press (R4): buttons and cards lift 2px with a --lamp hard shadow on hover; press uses `--press` and drops back; nav links and tabs get an --ember underline on hover. All with `steps()`.
- Halloween pieces (R4): box-shadow pixel art only, `pointer-events: none`, never over text or controls.
