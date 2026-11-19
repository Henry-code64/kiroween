# Study Slime

A Halloween-themed study timer with a pixel-art slime pet (Kiroween 2026, Frankenstein category). The pet lives in an isometric corner room. While you study, your webcam feeds a Teachable Machine model that runs in the browser and checks whether you are focused. Focused time earns stitches and EXP, which you spend in the Shop on food, furniture and clothes for the pet. Progress is saved in your browser. There are no accounts, and webcam video never leaves your device.

## Requirements

Node.js 20 or newer.

## Commands

```sh
npm install      # install dependencies
npm run dev      # start the dev server
npm test         # run unit and property-based tests
npm run build    # type-check and build to dist/
npm run preview  # serve the production build
```

## Desktop version (optional)

The website needs no install: `npm run dev` (or any hosted build) is the full app. The desktop version is an Electron wrapper around the same web code, in `desktop/`. It adds a tray icon with the time left, keeps the timer and webcam running when the window is hidden, and has the slime "Pop out" (see below).

Run from source (installs dependencies in `desktop/` first):

```sh
npm --prefix desktop install
npm run desktop:dev     # Vite dev server + Electron on the dev URL
npm run desktop:web && npm run desktop:start   # run the built app (no dev server)
```

Build an installer or portable app into `desktop/release/` (not committed):

```sh
npm run desktop:build
```

Platforms: Windows (portable build) and macOS (dmg) are fully supported. Linux (AppImage) is best-effort, see the Pop out limits below. Builds are unsigned, so Windows SmartScreen and macOS Gatekeeper show a security warning the first time you run one. Choose "Run anyway" (Windows) or right-click, Open (macOS).

The camera is allowed only for the app's own pages, and the app's own explanation screen still shows before the camera starts. Nothing is recorded or uploaded.

## Pop out (desktop version)

"Pop out" (Home, next to "Edit room") puts the slime alone on your desktop in a small transparent window and hides the main window to the tray. The main window keeps running (timer, webcam focus check, rewards), so the slime only shows what the main window tells it.

- The slime walks along the bottom of the primary screen (above the taskbar or Dock), pauses now and then, and turns at the screen edges. It stands still while you study.
- Click the slime to see the time left. Click it quickly 5 times and it gets dizzy for 2 seconds (then a short cooldown). Clicking never gives stitches or EXP.
- Drag it with the mouse. When you let go it falls back to the bottom edge.
- Right-click for "Return to room" or "Open Study Slime".
- When a session ends you get a bubble ("Session done. Take a break?"), a system notification and a soft chime. Click the bubble to open the app.
- The tray tooltip always shows the time left. "Return slime to room" (tray menu, slime menu, or "Call slime back" in the app) brings everything back. Quitting the app closes the slime too.

Limits:
- The whole 192x192 pet window catches mouse clicks, including its transparent corners.
- The slime walks on the primary display only.
- Linux works under X11. Start with `--ozone-platform=x11` (for example `npm --prefix desktop run start -- --ozone-platform=x11`, or `./Study-Slime.AppImage --ozone-platform=x11`). Native Wayland does not let apps position their windows, so the slime cannot walk there. Not tested on Linux.
- On macOS the Dock icon may flicker briefly when the slime pops out.
- The jumpscare path (full-screen lunge) is built on the desktop side but nothing in the website triggers it yet, and it never runs in Gentle mode or when the system asks for reduced motion.

## Layout

- `src/core`: pure game logic, no UI or DOM
- `src/room`: canvas room and pet
- `src/pages`: Home and Shop
- `src/components`: shared UI (Button, Panel, Tabs, ItemCard, NavBar, StitchPill)
- `src/styles`: design tokens and layered CSS (see `.kiro/steering/design.md`)
- `src/data`: item catalog JSON
- `.kiro/steering`: project rules for Kiro
- `desktop/`: optional Electron wrapper (main process, preloads, pet window controller)
- `legacy/`: the earlier desktop-pet prototype, kept for reference

## License

MIT
