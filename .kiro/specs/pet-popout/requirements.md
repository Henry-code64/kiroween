# Pet pop-out: requirements

The slime leaves the room and walks alone on the desktop in its own small transparent window. The main website window hides to the tray. The main window stays the brain (timer, webcam focus detection, rewards, pet state). The pet window is only a view of that state.

## Constraints
- The web version keeps working. Everything desktop-only stays behind `window.desktop` / `window.petBridge`.
- No change to website game logic (`src/core/timer.ts` reducer, rewards, focus rules).
- Whisper audio, escalation stages, Gentle mode, rewards and the break step are not built yet. This step builds the desktop side of those hooks, defaults to the safe value (Gentle on, no jumpscare), and does not invent the missing logic. See "Known gaps".

## Requirements

### 1. Pet window
1.1 A second `BrowserWindow`: 192x192, frameless, transparent, always on top, `skipTaskbar`, not resizable, no shadow, `focusable: false`. Shown with `showInactive()`. It never takes keyboard focus.
1.2 macOS: `setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })`.
1.3 It loads `pet.html`, a second Vite entry, which renders only the slime on a transparent background. It reuses the existing slime sprite component and palette variables from `src/room`, and the whole-number scaling and `image-rendering: pixelated` rules.
1.4 It uses its own preload `pet-preload.ts` exposing only `window.petBridge = { onSnapshot, sendEvent, startDrag, dragMove, endDrag }`. `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`.

### 2. Pop out and return
2.1 `window.desktop` gains `popOut()`, `returnPet()`, `updatePet(snapshot)`, `onPetEvent(cb)`.
2.2 Home shows a "Pop out" button next to "Edit room" only when `window.desktop` exists. Clicking it creates the pet window and hides the main window to the tray. The room then shows empty with a "Slime is out" note and a "Call slime back" button.
2.3 "Return slime to room" (tray menu, pet right-click menu, "Call slime back") closes the pet window, shows the main window and puts the slime back in the room.
2.4 Quitting the app closes the pet window.

### 3. State flow
3.1 The main window pushes a small snapshot: pet state (`idle | walk | study | sleep | happy | angry | sad | dizzy | held`), colour, equipped outfit item ids, optional bubble text, mood. It is sent only when a field changes, never per frame.
3.2 The pet window sends events: `clicked`, `rapidClick`, `pickedUp`, `dropped`, `returnRequested`, `openAppRequested`. The main window applies them.
3.3 Clicking the pet never earns stitches or EXP.

### 4. Walking
4.1 The main process moves the pet window along the bottom of the primary display's work area, about 30 updates per second.
4.2 Movement is a pure function in `src/core/petWalk.ts`: given work area, x, direction, speed, pet state and a random seed, it returns next x, direction and whether to pause. The slime walks only in state `walk`, pauses randomly, turns at the edges, and stands still in `study`, `sleep`, `held` and `dizzy`.
4.3 Every move calls `setBounds({ x, y, width: 192, height: 192 })` with integers. The work area is recomputed on display changes.

### 5. Interaction
5.1 Click: happy reaction and a bubble with the time left for 3 seconds. About 5 clicks within 2 seconds: dizzy for 2 seconds, then a cooldown. The detector is pure code in `src/core`, reusable by the website room.
5.2 Drag: manual, through IPC with screen coordinates (no `-webkit-app-region`). State is `held` while dragging. The position is clamped by a pure function. On release the slime falls to the bottom edge and continues.
5.3 Right-click: a small menu with "Return to room" and "Open Study Slime".

### 6. Focus reactions and jumpscare
6.1 The main window decides everything (escalation, once per session, Gentle mode). The pet window only displays a frown, red eyes (angry) or the sad face.
6.2 Whisper audio and chimes play from the main window, also while it is hidden.
6.3 Jumpscare happens only when the main window sends it, so never in Gentle mode. The main process saves the pet bounds, resizes the window to cover the display, ignores mouse events, plays a 400ms lunge with no flashing or strobing, then restores the bounds and mouse behaviour.

### 7. Timer feedback while hidden
7.1 The tray tooltip keeps showing time left. Clicking the slime shows it in a bubble.
7.2 When a session ends: a bubble ("Session done. Take a break?"), a system notification and a chime. Clicking the bubble opens the main window.

### 8. Tests
8.1 Property tests for `petWalk`: x stays in `[workArea.x, workArea.x + workArea.width - 192]`, direction flips at edges, no movement in `study`, `sleep`, `held`, `dizzy`, never NaN.
8.2 Property test for the drag clamp: the result is always inside the work area.
8.3 Unit test for rapid-click detection: 5 clicks in 2 seconds triggers, cooldown prevents retriggering.

### 9. Platforms and docs
9.1 Windows and macOS full support. Linux works under X11 (`--ozone-platform=x11`). Native Wayland cannot position windows (known limitation, documented).
9.2 README "Pop out" section. New assets listed in `docs/ASSETS.md`.

## Known gaps (not built yet, so only the desktop side exists)
- Focus detection, escalation stages, Gentle mode setting, jumpscare trigger, whisper audio: the snapshot carries `gentle` (default `true`) and `jumpscareSeq` (stays 0), so the website cannot trigger a jumpscare today.
- Break step: only the study-session end is handled.
- Outfit and colour art: the placeholder slime has no outfit layers. The ids are passed through.
- Save/colour/outfit state does not exist yet: colour is `green` and outfit is empty.
