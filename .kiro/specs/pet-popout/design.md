# Pet pop-out: design

## Data flow
```
main window (React, source of truth)
  usePetPopout ──updatePet(snapshot, only on change)──▶ main process ──pet:snapshot(view)──▶ pet window
       ▲                                                    │  ▲                                  │
       └──────────── pet:event (clicked, ...) ◀─────────────┘  └── pet:event / drag IPC ◀──────────┘
```
The main process owns window mechanics (position, walking, falling, drag, jumpscare). The main window owns meaning (what state the pet is in). The pet window renders a "view" = snapshot plus three flags only the main process knows: `moving`, `lunge`, `fullscreen`.

## Files
```
src/core/petSnapshot.ts   types, parsePetSnapshot (validation), snapshotsEqual
src/core/petWalk.ts       PET_SIZE, stepWalk, groundY
src/core/petDrag.ts       clampToWorkArea, fallStep
src/core/clickReaction.ts registerClick (rapid-click detector with cooldown)
src/core/petBridge.ts     window.petBridge types + safe accessors
src/core/desktopBridge.ts extended: popOut, returnPet, updatePet, onPetEvent
src/room/PetWindow.tsx    the pet page (slime + bubble + pointer handling)
src/room/petPalette.ts    palette swap: colour name to CSS variables
src/room/usePetPopout.ts  main-window side: builds snapshots, applies pet events
src/room/chime.ts         synthesised chime (no audio file)
src/pet-main.tsx, pet.html, src/styles/pet-entry.css, pet.css
desktop/src/pet.ts        pet window controller (create, walk, drag, jumpscare, IPC)
desktop/src/pet-preload.ts
desktop/build.mjs         esbuild bundle (main, preload, pet-preload), tsc only type-checks
```

## Build change
`src/core` is shared with the main process, so `desktop/` is now bundled with esbuild instead of emitted by `tsc` (a CommonJS output cannot import the ESM `src/core` files). `tsc --noEmit` still type-checks. Output paths in `desktop/dist` are unchanged.

## Pet view and snapshot
```ts
PetSnapshot = { state, colour, outfit: string[], mood: 'low'|'ok'|'good',
                bubble?: { text, kind: 'time'|'done', id }, gentle: boolean, jumpscareSeq: number }
PetView = PetSnapshot & { moving, lunge, fullscreen }
```
`gentle` and `jumpscareSeq` are the minimum needed for the jumpscare rule. The main window sends `gentle: true` and `jumpscareSeq: 0` until real Gentle mode and escalation exist. The main process triggers a jumpscare only when `jumpscareSeq` increases AND `gentle` is false AND the system does not prefer reduced motion. The first snapshot is a baseline and never triggers.

All incoming snapshots are validated by `parsePetSnapshot` (known states, length caps) before use.

## Main process (`pet.ts`)
- Window options: `width/height 192, frame false, transparent true, alwaysOnTop true ('screen-saver' level), skipTaskbar, resizable false, hasShadow false, focusable false, enableLargerThanScreen true` (needed so macOS lets the jumpscare window cover the menu bar). `showInactive()` on `ready-to-show`. The main window hides only after the pet is shown, so a failed load leaves the main window visible.
- Walk loop: `setInterval(33)`. Each tick: if dragging or jumpscaring do nothing; if falling run `fallStep`; else `stepWalk` with `Math.random()` as seed. Integer `setBounds`, skipped when unchanged.
- Drag: `startDrag(sx, sy)` stores the cursor offset to the window origin. `dragMove` sets bounds to `clampToWorkArea(cursor - offset)`. `endDrag` starts the fall.
- Display changes (`display-metrics-changed`, added, removed): recompute the work area and re-clamp.
- Right-click: `webContents 'context-menu'` pops a native menu (Return to room, Open Study Slime).
- Jumpscare: save bounds, `setBounds(display.bounds)`, `setIgnoreMouseEvents(true)`, send view with `fullscreen` and `lunge`, after 450ms restore bounds and mouse behaviour (also on window close, in a `finally`).
- Notification: when a snapshot arrives with a new `done` bubble id and the main window is not focused, show a silent system notification (the chime comes from the renderer). Clicking it shows the main window.
- Close rules: closing the main window hides it while a session runs or the pet is out. Pet window closed for any reason (not quitting) means return flow: show main window and send tray command `return-slime`.
- IPC senders are checked by `webContents` identity (main window or pet window), not just URL.

## Pet window (renderer)
- The window is one 32x32 sprite cell at 6x (192px). The slime sits at the bottom of the cell. During a jumpscare the scale is 18x and the slime is centred.
- Reuses `SlimePlaceholder` (new optional `face` prop; default unchanged), the palette CSS variables, and the existing `.lunge` animation from `motion.css`.
- Pointer handling on a hit area the size of the slime: press, move more than 4px starts a drag (`pickedUp`, `startDrag`, `dragMove`), release ends it (`endDrag`, `dropped`). Release without movement is a click, passed through `registerClick`: send `clicked`, plus `rapidClick` when triggered.
- Bubble is a button. Click sends `openAppRequested`.
- Reduced motion disables hop, wobble and lunge. Colours still change.

## Main window (`usePetPopout`)
- State: `out`, `held`, short-lived override (`happy` 1.5s, `dizzy` 2s), bubble.
- Pet state: `held` if held, else the override, else `study` while a session runs, else `walk`.
- Time bubble on `clicked`: "MM:SS left" (via `formatTrayTooltip`) or "No session running", cleared after 3s.
- Session end: `useTimer` exposes `finishCount` (incremented when a tick reaches zero, computed before dispatch; the reducer is untouched). On change: chime (desktop only), `done` bubble. The done bubble clears on session start, window focus, `openAppRequested`, pop out.
- Snapshot is sent through `updatePet` only when `snapshotsEqual` says it changed.

## Audio while hidden
The main window sets `autoplayPolicy: 'no-user-gesture-required'` and `backgroundThrottling: false`. The chime is Web Audio (two sine notes, low gain). It is generated in code, so there is no asset to license.

## Platform notes
- macOS: `setVisibleOnAllWorkspaces` with `visibleOnFullScreen` can briefly hide the Dock icon.
- Windows: `setBounds` with integers avoids size drift on scaled displays.
- Linux: X11 only (`--ozone-platform=x11`). Wayland ignores window positioning.
- The whole 192x192 window captures mouse clicks, including its transparent parts. Making only the slime clickable needs an extra bridge call (`setIgnoreMouseEvents` toggling), which the specified bridge does not include.
- Pet walks on the primary display only.
