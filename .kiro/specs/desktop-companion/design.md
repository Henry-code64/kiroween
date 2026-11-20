# Desktop companion: design

## Processes
```
Browser tab (website, brain)                     Electron app (companion, no website, no camera)
  desktopLink.ts  <--- ws://127.0.0.1:47821..5 --->  main process: ws server, tray, protocol, windows
  snapshot selector                                    |            |
                                                       | IPC        | IPC (narrow contextBridge)
                                                  overlay window   timer window (M3)
                                                  (pet.html)       (timer.html)
```
The Electron app is useful alone (M1): the overlay runs on a local "view" model with fake state, so the slime roams with no website.

## Modes
- Companion (default): overlay, timer window, tray. Never loads the website.
- `--standalone`: the old main window that loads the web app (kept for development and Linux). It uses the original three-member `window.desktop` preload (`setTrayTooltip`, `onTrayCommand`, `isDesktop`). Camera permission is allowed only in this mode. In companion mode every permission is denied.

## Main process files (`desktop/src`)
```
main.ts          entry: switches, single-instance lock, picks standalone or companion
config.ts        ports, origin allowlist, PRODUCTION_ORIGIN placeholder, protocol name
helpers.ts       pure: URL checks, parseLaunchUrl, tooltip sanitising (tested)
security.ts      lockDown(webContents), session permission and network rules
store.ts         settings.json in userData (validated on read)
standalone.ts    the old main window and tray
companion.ts     protocol registration, launch handling, overlay + tray wiring
overlay.ts       overlay window controller (bounds, click-through, context menu, IPC)
overlay-preload.ts  window.overlayBridge (narrow)
preload.ts       standalone bridge only
```
M2 adds `link.ts` (ws server, auth, schemas use `src/core/desktopLink.ts`). M3 adds `timerWindow.ts`, `timer-preload.ts`.

## Protocol launch
`parseLaunchUrl(url)` accepts only `studyslime://launch?token=<16-128 chars of [A-Za-z0-9_-]>`. The token is kept in memory as the current one-time token (used in M2). Sources: process `argv` at startup, `second-instance` argv (Windows), `open-url` (macOS, may arrive before ready, so it is queued). A launch while running shows the overlay again. Dev registration passes `process.execPath` and the app path. On macOS only a packaged app can own the scheme (Info.plist `CFBundleURLTypes`, declared by electron-builder `protocols`), so a dev build cannot be opened with a link there.

## Overlay window
- Bounds = primary display `workArea` (not `bounds`), recomputed on `display-metrics-changed`, `display-added`, `display-removed`; the renderer is told the new size and rebuilds its canvas.
- Click-through: `setIgnoreMouseEvents(true, { forward: true })`. Renderer sends `setInteractive(boolean)`; the main process applies it unless a jumpscare is running (M4).
- The page never gets Node APIs. `window.overlayBridge` has: `onMessage`, `setInteractive`, `showContextMenu(target)`, `homeReached()`, `openWebsite()`, `showTimer()`.
- Context menu is built in the main process from a fixed template. The renderer can only name the target (`slime` or `room`).

## Overlay renderer (`src/overlay`)
- `pet.html` -> `src/overlay/main.ts` (plain TS, no React).
- `stage` canvas: logical size `ceil(workArea / PIXEL_SCALE)`, CSS size = logical * `PIXEL_SCALE`, `image-rendering: pixelated`, on top. `room` canvas below it at 1 CSS px per room pixel (`ROOM_SCALE = 1`), docked 16px from the bottom-right corner. The stage is above the room so the slime can step in front of the doorway.
- The room renderer draws a 320x180 frame whose art only fills x 76..244, y 12..168. The miniature canvas is cropped to that art box (`ROOM_ART`) so the 16px dock margin is real.
- Bubble is a DOM button (crisp Atkinson text), positioned above the slime each frame.
- Loop: `setTimeout` based. 33ms while animating, 200ms while idle or asleep. A render key (position, facing, face, scale, hop frame, bubble) skips redraws when unchanged.
- Sprite: `src/room/slimeSprite.ts` holds the placeholder body rows and face pixels. The website's `SlimePlaceholder` (SVG) and the canvas renderer both read it. Palette swaps come from `petPalette.ts`. The placeholder is 22x9 sprite pixels. `SLIME_SCALE` (3) draws it 3 logical pixels per sprite pixel, so 132x54 screen pixels. Change that one constant to resize it.

## Pure core (`src/core`)
- `petState.ts` pet states. `rng.ts` seeded generator (mulberry32).
- `roam.ts` `stepRoam`. States that random-roam: idle, walk. States that only move toward an explicit target: study, rest, angry. Never move: sleep, held, dizzy, sad, happy. Collision: slide along one axis, else pick a new waypoint. An overlapping start is pushed out. `passThrough` lets the slime cross the room rectangle while entering or leaving.
- `roomTrip.ts` phases `outside -> entering -> inside -> leaving -> outside`, progress 0..1, and the scale curve (full size to `MINI_SCALE = ROOM_SCALE / PIXEL_SCALE`).
- `hitTest.ts` point-in-rect with margin, topmost target, `interactiveStep` (immediate on, 100ms hold before off).
- `drag.ts` `clampBoxToArea`, `groundFor` (screen bottom, or the top of an obstacle below), `fallStep`.
- `overlayLayout.ts` room box, doorway points, study spot, screen centre, in one place so tests and renderer agree.
- `clickReaction.ts` (kept) rapid-click detection.

## Behaviour mapping (renderer)
| view state | movement | look |
| --- | --- | --- |
| idle, walk | random roam, 40 px/s, pauses | hop offset while moving |
| study | walk to the study spot (or slow roam with `roamWhileStudying`) | sits, book |
| rest, sleep | to doorway, enter, rest corner | shrinks, closed eyes, z |
| angry | march to the centre at about 3x speed | ember eyes, frown |
| sad | none | sits low, tear |
| dizzy | none | spin for 2 seconds |
| happy | none | hop, bubble |
| held | follows the pointer | stretched |
Local reactions (happy after a click, dizzy after rapid clicks) override the view state for a short time. They are cosmetic and never reported as rewards.

## M1 offline model
The overlay holds a `view` object (`state`, `colour`, `roamWhileStudying`, `connected: false`). M1 changes it only from the tray's Demo submenu (shown when the app is not packaged) and the "Roam while studying" checkbox. Its shape is the future `pet` plus `settings` part of the snapshot, so M2 replaces the source and not the renderer.

## Security
- Companion windows: `contextIsolation`, no `nodeIntegration`, `sandbox`, no remote content, all permissions denied, navigation locked.
- Network: only `file:`, `data:`, `blob:` and the dev server host.
- WebSocket (M2): `127.0.0.1` only, `Origin` allowlist checked in `verifyClient`, 64KB `maxPayload`, per-connection rate limit, zod validation, one authenticated client.

## Replaced from the pop-out work
Removed: `desktop/src/pet.ts`, `pet-preload.ts`, `src/core/petWalk.ts`, `petDrag.ts` (old), `petSnapshot.ts`, `petBridge.ts`, `src/room/PetWindow.tsx`, `usePetPopout.ts`, the "Pop out" button and the `popOut`, `returnPet`, `updatePet`, `onPetEvent` bridge members. Kept: `clickReaction.ts`, `trayTooltip.ts`, `chime.ts` (reused by the overlay in M4), tray icon, security helpers, packaging.
