# Study Slime

A Halloween-themed study timer with a pixel-art slime pet (Kiroween 2026, Frankenstein category). The pet lives in an isometric corner room. While you study, your webcam feeds a Teachable Machine model that runs in the browser and checks whether you are focused. Focused time earns coins and EXP, which you spend in the Shop on food, furniture and clothes for the pet. Progress is saved in your browser; optional email and password sign-in also saves it online. Webcam video never leaves your device.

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

## Online saves (optional)

The app works without this. To turn on email and password sign-in with [Supabase](https://supabase.com):

1. Create a project and run `supabase/schema.sql` in its SQL Editor.
2. Under Authentication, keep the Email provider on. Set Site URL and redirect URLs to your site address.
3. Copy `.env.example` to `.env.local` and fill in the project URL and publishable key. Never use the secret or `service_role` key.

For a deployed site, set the same two variables in the host's settings and redeploy.
## Demo Mode

For judges and the demo video. Open the site with `?demo` in the address, for example `http://localhost:5173/?demo`.

- Study timer and breaks run 6 times faster (a 25 minute session ends in about 4 minutes).
- The slime turns angry after about 5 seconds of looking away or being away.
- A "Demo Mode" label shows on Home and Shop.
- Progress is saved under its own key (`studySlime.demo.save`). Your normal save is never read or changed.
- Sign-in is hidden and nothing is sent to Supabase. The desktop launch button is hidden.
- The camera works the same: it asks first, offers "Start without webcam", and video never leaves your device.
- Add `&dev` (`?demo&dev`) to get the "Add 100 coins" button in the Shop.

Without `?demo` the app behaves as usual.

## Desktop version (optional, work in progress)

The website needs no install. The desktop app is a **companion** to it: the website in your normal browser stays the brain (timer, rewards, shop, save data) and the desktop app only shows the slime roaming across your desktop and a miniature of your room in the bottom-right corner. The desktop app never loads the website and never uses the camera. Windows and macOS only.

Status: **M1 (overlay, roaming slime, tray) and M2 (the link to the website) are done.** The timer window (M3) and focus reactions, jumpscare and session-end feedback (M4) come next.

### Connect the website and the desktop slime

1. Start the desktop app (see "Run from source" below). A slime appears on your desktop.
2. Open the website in **Chrome or Edge** on Windows or macOS and press **Launch desktop slime** (top right of the room). The button does not show on phones, Linux or other browsers.
3. If you have not answered the camera question yet, it shows first. Pick either answer.
4. The first time, the desktop app asks "http://localhost:5173 wants to control your desktop slime. Allow?". The answer is remembered. "Forget allowed websites" in the tray menu clears it.
5. The room on the website now says **Slime is out**. Start, pause or stop a session on the website and the desktop slime follows: it sits by its room while you study and roams otherwise. Click it to see the time left. The tray tooltip shows it too.
6. **Call slime back** walks the slime into its room and hides it. **Let slime out** brings it back.

If the app is not running, the button tries to start it with a `studyslime://` link (installed builds only) and after about 5 seconds says "Desktop slime not found" with download and run-from-source links. Only one tab controls the slime: a newer tab takes over and the older one says "Desktop slime is controlled by another tab". When the tab closes, the slime keeps roaming and says "Website closed".

Keep the website tab open while you study. It can be in another window or behind other windows, but not closed.

### Run from source

```sh
npm --prefix desktop install       # once
npm run desktop:dev                # website dev server + the companion (overlay and tray)
npm run desktop:web && npm run desktop:start   # run the built companion
npm run desktop:dev:standalone     # old mode: an Electron window that loads the website itself
npm run desktop:build              # installer: NSIS on Windows, dmg on macOS (into desktop/release)
```

With `desktop:dev`, open the website at http://localhost:5173.

### Using the slime

The overlay is click-through everywhere except the slime, the room miniature and speech bubbles. Click the slime for a bubble, click it five times quickly to make it dizzy, drag it and let go to drop it, right-click it for a menu. Development builds have a "Demo state" tray menu (only while no website is connected).

### How it connects (and what it can't do)

The desktop app listens on `ws://127.0.0.1:47821` (falls back to 47822 to 47825), on this computer only. It accepts connections only from the website's own address (`PRODUCTION_ORIGIN` in `desktop/src/config.ts`, a placeholder for now, plus `http://localhost:5173` in development builds). Every message is checked, and anything unknown, malformed, binary, over 64 KB or too frequent closes the connection. A launch link carries a one-time token that skips the question once.

The website sends only the timer and the pet state. It does not have coins, levels, placed decor, Gentle mode or camera focus detection yet, so the desktop gets neutral values for those (Gentle mode on, no focus reading).

### Notes

Builds are unsigned, so Windows SmartScreen and macOS Gatekeeper show a warning the first time. On macOS only an installed (packaged) app can receive `studyslime://` links; start the dev build from the terminal. Linux is not supported by the companion (use `--standalone`).

## Pomodoro page (static prototype)

`pomodoro/` holds a separate static page: a Pomodoro timer with short and long breaks and a layered slime that reacts to your posture through the webcam. It needs no build step and uses the model in `ai detection/` and the art in `slime asset/`.

```sh
python3 -m http.server 8000   # run from the repo root, not from pomodoro/
```

Then open <http://localhost:8000/pomodoro/> and allow camera access when asked. Its tests use Node's built-in test runner with `fast-check` and run with `npm run test:pomodoro`.

## Room art

Furniture uses the COZY INTERIORS pixel-art pack at its large size. Its licence (`src/assets/cozy/LICENSE.txt`) allows use in this game but not redistributing the files, so the PNGs are not in this repository. To run with furniture, put the pack's large prop PNGs (named as in `src/data/cozySprites.json`) in `src/assets/cozy/props/`; without them the app still runs and the room shows no furniture. The art is not covered by this repository's MIT licence. Walls, floors and shop icons are drawn in code from the room art. The slime's parts come from `SLIME PIXEL/`; after changing that art, run `python3 scripts/make-slime-assets.py` (needs Pillow).

## Layout

- `src/core`: pure game logic, no UI or DOM
- `src/room`: canvas room and pet
- `src/pages`: Home and Shop
- `src/components`: shared UI (Button, Panel, Tabs, ItemCard, NavBar, CoinPill)
- `src/styles`: design tokens and layered CSS (see `.kiro/steering/design.md`)
- `src/data`: item catalog JSON
- `.kiro/steering`: project rules for Kiro
- `desktop/`: optional Electron wrapper (main process, preloads, pet window controller)
- `legacy/`: the earlier desktop-pet prototype, kept for reference
- `pomodoro/`: the static Pomodoro page (see above)

## License

MIT
