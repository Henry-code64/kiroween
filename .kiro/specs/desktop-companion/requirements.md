# Desktop companion: requirements

The Electron app becomes a COMPANION to the website. The website, in the user's normal browser (Chrome or Edge), stays the brain: timer, webcam focus detection, rewards, shop, save data and pet state. The Electron app never loads the website and never touches the camera. It shows a roaming slime across the desktop, a miniature of the corner room in the bottom-right corner, and a small timer window, and stays connected to the website tab over a local WebSocket.

This spec replaces `.kiro/specs/pet-popout/` (192x192 pet window, `setBounds` walking, window-drag IPC, main-window-as-brain wiring). Kept: rapid-click logic, tray, security settings, packaging, and the old Electron main window behind `--standalone`.

## Constraints
- No change to website game rules. The website only gains `src/core/desktopLink.ts`, a snapshot selector and the UI listed below.
- With no desktop app present, the website behaves exactly as before.
- Windows and macOS only. On Linux the companion is disabled (use `--standalone`).
- Milestones M1 to M4 are delivered one at a time. Stop after each for testing.

## Milestones
- **M1** launch plus a self-moving slime: `studyslime://` protocol launch, overlay window, roaming slime and room miniature, offline with fake local state, tray.
- **M2** the link: WebSocket server and website client, pairing and security, snapshot sync, website UI states.
- **M3** the timer window and action handling.
- **M4** focus reactions (angry, sad, jumpscare), session-end feedback, tests, README.

## Protocol (M2 builds it, M1 designs for it)
P1. The main process runs a WebSocket server (`ws`) bound to `127.0.0.1`, default port 47821, fallback 47822 to 47825. The website tries them in order.
P2. Origin allowlist in `desktop/src/config.ts`: `PRODUCTION_ORIGIN` (placeholder) plus `http://localhost:5173` in development. Any other origin is rejected.
P3. The website's first message is `{ type: "hello", v: 1, token? }`. A valid one-time token from a protocol launch approves automatically. Otherwise a native dialog asks "<origin> wants to control your desktop slime. Allow?" and the answer is remembered per origin in userData.
P4. Only one authenticated website client at a time. A newer one replaces the older, which receives `{ type: "replaced" }` and shows "Desktop slime is controlled by another tab".
P5. Every message is validated with zod in both directions (versioned). Max 64KB, rate limited, unknown or malformed messages are rejected without throwing. Overlay and timer windows talk to the main process only through narrow `contextBridge` APIs (`contextIsolation`, no `nodeIntegration`, `sandbox`).
P6. Snapshot, website to desktop, on change, at most 4 per second: `timer {phase idle|study|break, endsAtMs, studyMinutes, breakMinutes, paused, pausedRemainingSeconds}`, `focus {status focused|lookingAway|away|noCamera|stale, updatedAtMs}`, `pet {state idle|walk|study|rest|sleep|happy|angry|sad|dizzy|held, mood, energy, colour, outfit, bubbleText?}`, `economy {stitches, level, expProgress}`, `room {placed items}`, `settings {gentleMode, roamWhileStudying}`, `consent {webcam unknown|granted|declined}`. The desktop computes the countdown locally from `endsAtMs`.
P7. Actions, desktop to website, whitelisted and validated: `timer.start|pause|resume|stop`, `timer.setStudyMinutes(n)`, `timer.setBreakMinutes(n)`, `timer.preset(id)`, `settings.set(key, value)`, `pet.clicked|rapidClick|pickedUp|dropped|sendHome`. Clicking the pet or room never earns stitches or EXP.
P8. No website connection: the slime keeps roaming, the timer window says "Website not connected", a bubble says "Open the website to study with me". When the tab disconnects: "Website closed".

## 1. Launching
1.1 Register `studyslime://` (`setAsDefaultProtocolClient`, with the dev `execPath` and args branch on Windows; `second-instance` on Windows, `open-url` on macOS; single-instance lock). A `studyslime://launch?token=...` launch opens ONLY the overlay, the timer window and the tray, never the website.
1.2 electron-builder: Windows NSIS installer (not portable) so the protocol registers; macOS dmg with the protocol declared.
1.3 Website `src/core/desktopLink.ts`: connect with port fallback, hello, snapshot sending (selector over the existing store), action handling, reconnect with exponential backoff (pure, tested), state machine `unavailable | notConnected | launching | connected | replaced`. "Launch desktop slime" shows only in desktop Chrome or Edge on Windows or macOS.
1.4 Click flow: try connecting first. If that fails, open `studyslime://launch?token=<random one-time token>` and retry for about 5 seconds. Then show "Desktop slime not found. Install it, or run it from source." with a download link (placeholder GitHub Releases URL) and a README link.
1.5 Before launching, the webcam consent screen must have been answered (granted or "Start without webcam"). Camera permission and consent stay in the browser tab.
1.6 When connected, the hero room is empty with a "Slime is out" note and a "Call slime back" button (`pet.sendHome`; the overlay slime walks into the miniature and the overlay hides, the tray keeps running; the hero room shows the slime again).

## 2. Browser-tab reliability (website)
2.1 The timer uses `endsAtMs` timestamps, never counted ticks.
2.2 Focus inference at about 2 Hz. Pure `focusStatus(lastSampleAtMs, nowMs, lastLabel)` returns `stale` when the last sample is older than 5 seconds. `stale` and `noCamera` are neutral: they never anger the pet, reset the streak, or trigger whisper or jumpscare.
2.3 Manual test: 10 minutes with the tab in a background window and camera on. The result goes in the README.

## 3. Overlay window
3.1 One transparent, frameless, always-on-top window over the primary display's work area (never the taskbar): `setAlwaysOnTop(true, "screen-saver")`, `skipTaskbar`, `focusable: false`, `hasShadow: false`, not resizable, macOS `setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })`, `showInactive()`. Bounds follow display changes.
3.2 Click-through: `setIgnoreMouseEvents(true, { forward: true })`. The page hit-tests (pure `src/core/hitTest.ts`) the slime box (8px margin), the room box and the bubble, and asks the main process to switch to interactive with about 100ms hysteresis. Dragging keeps it interactive. A jumpscare ignores all mouse events.
3.3 Rendering: Vite entry `pet.html`. Low-resolution canvas of `ceil(workArea / PIXEL_SCALE)`, `PIXEL_SCALE = 2`, scaled up with `image-rendering: pixelated`, transparent. Shared sprite, palette-swap and room renderer from `src/room`. 30 fps while moving or animating, about 5 fps idle or asleep, no redraw when nothing changed.
3.4 Room miniature: second canvas docked 16px from the bottom-right corner, drawn by the room renderer at half the slime's pixel scale (`ROOM_SCALE` in one constant), with the placed decor, the rest corner and a doorway on its left edge. Click: bubble "Open the website to edit your room". Right-click: "Open website", "Send slime home".

## 4. Slime behaviour (animated in the overlay, so it works offline)
Pure movement in `src/core/roam.ts`: bounds, obstacle rectangles, position, target, state, speed, dt and a seeded random generator in; next position, facing and arrived/pause out.
- idle, walk: roam freely at about 40 logical px per second, random waypoints and pauses, avoiding the room.
- study: walk to a spot just left of the room and sit with a book; with `roamWhileStudying`, roam slowly instead.
- rest, sleep: walk to the doorway, shrink into the miniature, sleep in the rest corner; on waking walk out and grow back.
- angry: march quickly to the screen centre, face the user, red glowing eyes. sad: sit down. dizzy: spin for 2 seconds. happy: short hop and a bubble.
- Jumpscare (only when the website sends it; the website enforces Gentle mode and once per session): lunge to about 80% of screen height over about 150ms, hold briefly, return over about 100ms. No flashing or strobing. Whisper and sound effects play from the website tab. A tiny desktop-side chime is the session-end fallback.
- Click: happy and a bubble with the time left for 3 seconds. 5 clicks within 2 seconds: dizzy for 2 seconds, then a cooldown (reuse `clickReaction.ts`). Drag with pointer capture inside the canvas (`held`), clamped to the work area by a pure function; on release it falls and resumes roaming. Right-click opens a native menu built in the main process: "Send home", "Show timer", "Open website".

## 5. Timer window (a view of the website's timer, owns no state)
360x560, title bar "Study Slime Timer", not resizable, no menu, third Vite entry `timer.html`, reusing the existing Timer UI through a thin remote-store adapter, design tokens and fonts. Contents: 64px digits computed locally from `endsAtMs`, phase, presets (25 / 5, 55 / 15), Custom, minutes wheel, Start, Pause, Stop, break-time step, focus line with colour dot (slime colour focused, grey for stale or noCamera), stitches and level progress, "Keep on top" (default off). Every control sends an action. `consent.webcam == unknown`: "Choose camera access in the website tab first" and no Start. Not connected: controls disabled, "Website not connected". Closing hides it; it reopens from the tray, the slime menu or the notification. Position is remembered.

## 6. Session feedback
End of a study session or break: bubble ("Session done. Take a break?"), system notification, chime. Clicking the bubble or notification shows the timer window.

## 7. Tray
"Show timer", "Open website" (`shell.openExternal`, production URL), "Send slime home", "Roam while studying" checkbox (sent as `settings.set`), a connection status line, "Quit" (closes all windows and the server). Tooltip: time left.

## 8. Tests (Vitest, fast-check)
`roam` (inside bounds, not inside the room except entering or leaving, never NaN, no movement in study, sleep, held, dizzy except the walk to the study spot); `hitTest` and drag clamp; protocol (garbage and oversized messages rejected without throwing, valid ones pass, origin allowlist, one-time token, second client replaces the first); `focusStatus`; backoff (never decreases, capped); rapid click; timer (displayed seconds never negative).

## 9. README and assets
Update "Desktop version": companion, Windows and macOS only, install, how launching works, tab must stay open (another window is fine, not minimised), the 10-minute background test result, run from source, troubleshooting (`--disable-gpu` for flicker, unsigned build warning, fullscreen games can cover the overlay). New assets go in `docs/ASSETS.md`.

## Known gaps in the website today (the brief assumes they exist)
Added before M2 (the timer): it stores `endsAtMs`, supports pause and resume, and has a break phase with a break-time step after a study session (`src/core/timer.ts`, with tests).

Still missing, so M2 sends neutral defaults and rejects the matching actions as "not supported": Gentle mode (sent as `true`, the safe value), focus detection (`focus.status` is `noCamera`), whisper and jumpscare (never sent), a placed-item model (the default room), stitches, level and EXP (0, 1, 0), and save data. Each of these is its own feature and is not invented as part of this spec.
