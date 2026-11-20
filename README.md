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

## Desktop version (optional, work in progress)

The website needs no install. The desktop app is a **companion** to it: the website in your normal browser stays the brain (timer, webcam focus check, rewards, shop, save data) and the desktop app only shows the slime roaming across your desktop, a miniature of your room in the bottom-right corner, and (later) a small timer window. The desktop app never loads the website and never uses the camera. Windows and macOS only.

Milestone status: **M1 (launch, overlay, roaming slime, tray) is done.** The link to the website (M2), the timer window (M3) and focus reactions, jumpscare and session-end feedback (M4) come next. Until M2, the slime runs on its own and says "Open the website to study with me".

Run from source (install once with `npm --prefix desktop install`):

```sh
npm run desktop:dev                # Vite dev server + the companion (overlay and tray)
npm run desktop:web && npm run desktop:start   # run the built companion
npm run desktop:dev:standalone     # old mode: an Electron window that loads the website itself
npm run desktop:build              # installer: NSIS on Windows, dmg on macOS (into desktop/release)
```

Using it: the overlay is click-through everywhere except the slime, the room miniature and speech bubbles. Click the slime for a bubble, click it five times quickly to make it dizzy, drag it and let go to drop it, right-click it for a menu. The tray icon has "Send slime home" and "Bring slime out". Development builds also show a "Demo state" menu in the tray to make the slime study, rest, get angry and so on without the website.

Launching: installed builds register the `studyslime://` link. Opening `studyslime://launch?token=...` starts only the overlay and the tray. A development build can only register the link on Windows; on macOS only an installed (packaged) app can own it, so start the dev build from the terminal there.

Notes: builds are unsigned, so Windows SmartScreen and macOS Gatekeeper show a warning the first time. Linux is not supported by the companion (use `--standalone`).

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
