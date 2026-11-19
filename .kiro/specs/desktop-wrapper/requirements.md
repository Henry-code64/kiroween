# Desktop wrapper: requirements

An optional Electron wrapper around the existing Study Slime web app. Step 1 covers the shell, tray, webcam permission and a safe bridge. The transparent pop-out overlay is step 2 and is only a documented stub here.

## Constraints
- The web app keeps working exactly as before as a normal web app. It must behave normally when `window.desktop` is absent.
- Game logic is not changed.
- All desktop code lives in `/desktop`. Nothing in `src/` imports from `/desktop`.

## Requirements

1. **Structure.** `/desktop` has its own `package.json`. Main process: `desktop/src/main.ts`. Preload: `desktop/src/preload.ts`. Electron, TypeScript, electron-builder. Root scripts: `desktop:dev` (Vite dev server plus Electron on the dev URL), `desktop:build` (build the web app, then package), `desktop:start` (run the built app). `desktop/release` and `node_modules` are in `.gitignore`. `.kiro` is never ignored.
2. **Main window.** 1280x800, minimum 900x600, background `#1B1230`. Loads the dev URL in development and the built web app in production. No default menu bar. External links open in the system browser.
3. **Security.** `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, no remote content. The preload exposes only `window.desktop = { isDesktop: true, setTrayTooltip(text), onTrayCommand(callback) }` through `contextBridge`. A small typed wrapper lives in `src/core/desktopBridge.ts`.
4. **Keep running when hidden.** `backgroundThrottling: false` on the main window. Command-line switches `disable-renderer-backgrounding` and `disable-backgrounding-occluded-windows`, plus `disable-features=CalculateNativeWinOcclusion` on Windows. Purpose: timer and webcam focus detection keep running when minimised or hidden to the tray.
5. **Webcam permission.** Only the `media` permission, only for our own app content, is allowed through the session permission handlers. Everything else is denied. The app's own explanation screen still shows before the camera starts.
6. **Tray.**
   - A tray icon from a placeholder 32x32 pixel slime image in `desktop/assets/`, listed in `docs/ASSETS.md`.
   - The tooltip shows the time left (for example "24:10 left, focused"), updated through `window.desktop.setTrayTooltip` from the timer.
   - Menu: "Open Study Slime", "Return slime to room" (sends a tray command to the web app, which does nothing yet), "Quit".
   - Closing the window hides it to the tray while a study session is running and quits normally otherwise.
   - Single-instance lock.
7. **Packaging.** An electron-builder config that builds a Windows portable build into `desktop/release` (not committed). macOS dmg and Linux AppImage targets are best-effort.
8. **Tests.** Vitest unit tests for pure helpers, such as the tray tooltip formatter. A fast-check property test that the formatter never produces negative or malformed times for any non-negative number of seconds.
9. **README.** A "Desktop version" section: run from source (`desktop:dev`, `desktop:start`), build, supported platforms (Windows and macOS full, Linux best-effort), unsigned builds show a security warning on first run, and the web version needs no install.

## Out of scope for this step
Transparent pop-out overlay, auto-update, code signing, app icons beyond the tray icon, any change to timer, focus or shop logic.
