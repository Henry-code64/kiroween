# Desktop companion: tasks

## M1 launch and a self-moving slime
- [x] 1.1 Remove the pop-out code (see design, "Replaced") and trim the bridge to the standalone members.
- [x] 1.2 Pure core with tests: `petState`, `rng`, `roam`, `roomTrip`, `hitTest`, `drag`, `overlayLayout`.
- [x] 1.3 Shared sprite data, canvas slime renderer, palette helper, room renderer doorway option and `ROOM_ART`.
- [x] 1.4 Overlay renderer (`pet.html`, `src/overlay`): stage and room canvases, behaviour, click-through hit-testing, click, rapid click, drag and fall, bubble.
- [x] 1.5 Main process split: `main.ts`, `config.ts`, `security.ts`, `store.ts`, `standalone.ts`, `companion.ts`, `overlay.ts`, `overlay-preload.ts`; `parseLaunchUrl` with tests.
- [x] 1.6 Protocol registration and launch handling; tray (status line, Roam checkbox, Demo submenu in dev); Linux disabled.
- [x] 1.7 electron-builder: NSIS for Windows, dmg with protocol on macOS. Scripts for companion and standalone.
- [x] 1.8 Check M1 (see below), then STOP.

## M2 the link
- [x] 2.1 `src/core/desktopLink.ts` message schemas (zod), `backoff`, state machine; `focusStatus`.
- [x] 2.2 Main process ws server, Origin allowlist, hello and token, native confirm dialog, remembered origins, single client with `replaced`.
- [x] 2.3 Website: client with port fallback, snapshot selector, "Launch desktop slime", not-found panel, consent gate, "Slime is out" note, "Call slime back".
- [x] 2.4 Overlay reads snapshots; "Website not connected", "Website closed" bubbles.
- [x] 2.5 Tests for protocol, backoff, focusStatus. Check M2, then STOP.

## M3 timer window and actions
- [ ] 3.1 `timer.html`, remote-store adapter, controls, wheel, focus line, economy line, keep on top, remembered position.
- [ ] 3.2 Action routing main -> ws -> website and website handling. Check M3, then STOP.

## M4 focus reactions, feedback, tests, README
- [ ] 4.1 angry, sad, dizzy states from `focus`; jumpscare lunge (never in Gentle mode, no flashing).
- [ ] 4.2 Session-end bubble, notification, chime; click opens the timer window.
- [ ] 4.3 Remaining tests (timer display seconds), README, `docs/ASSETS.md`, 10-minute background-tab test. Check M4.

## M1 check list
Protocol registered; opening the link starts overlay and tray only; the slime roams the whole screen, avoids the room miniature, sleeps in it; clicks pass through everywhere except the slime, the room and the bubble.

## M2 notes
- Chrome slows down WebSocket connections after about 20 failed attempts in a row (port-scan protection). The website scans all ports once, then polls only the main port while waiting for the app, and never abandons a delayed attempt early.
- Overlay fix found during M2 testing: the window stays clickable for the whole press, and a mouse move with no button held ends a press whose release was missed. Before this, a press on a moving slime could stick and turn the next clicks into drags.
- Not built (website features that do not exist yet): stitches, level, placed decor, Gentle mode setting, focus detection. The snapshot sends neutral values.
