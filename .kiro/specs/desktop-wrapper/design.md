# Desktop wrapper: design

## Layout
```
desktop/
  package.json            own deps: electron, electron-builder, typescript, dev tools
  tsconfig.json           CommonJS output to desktop/dist
  electron-builder.yml
  assets/tray.png         placeholder 32x32 slime
  src/main.ts             windows, tray, permissions, IPC
  src/preload.ts          contextBridge, self-contained (sandboxed preloads cannot import files)
  src/helpers.ts          pure helpers (URL checks, permission rule, close rule, tooltip sanitising)
  src/helpers.test.ts
  src/popout.ts           documented stub for step 2
  web-dist/               web build for production (generated, ignored)
src/core/desktopBridge.ts typed access to window.desktop, no-ops on the web
src/core/trayTooltip.ts   pure formatter "24:10 left, focused"
```

## Loading
- Dev: `desktop:dev` starts Vite on `http://127.0.0.1:5173` and Electron with `STUDY_SLIME_DEV_URL` set. Electron loads that URL.
- Production: `desktop:web` runs `vite build --base=./ --outDir desktop/web-dist`. The `--base=./` flag makes asset paths work from `file://` and only applies to this build, so the normal web build is unchanged. Electron loads `web-dist/index.html`. If it is missing, show an error that names the command to run.

## Security
- Window: `contextIsolation`, `sandbox`, no `nodeIntegration`.
- Bridge: three members only. IPC channels `tray:set-tooltip` (renderer to main) and `tray:command` (main to renderer). The preload forwards only whitelisted command strings and never exposes `ipcRenderer`.
- Main validates every IPC message: the sender frame URL must be our own content, and the tooltip must be a string, stripped of control characters and capped in length.
- Permissions: `setPermissionRequestHandler` and `setPermissionCheckHandler` allow `media` only when the URL is our own content and no audio is requested. Everything else is denied.
- Network: `webRequest.onBeforeRequest` cancels any request that is not `file:`, `data:`, `blob:`, `devtools:` or the dev server host. Fonts are bundled, so nothing needs the network.
- Navigation: `will-navigate` away from our content is blocked. `window.open` and external links go to the system browser, `http` and `https` only.

## Keep running when hidden
`backgroundThrottling: false`, switches set before `app.whenReady()`, and on Windows `disable-features=CalculateNativeWinOcclusion`. The web app's timer keeps ticking in a hidden window.

## Tray and session state
The bridge is limited to three members, so there is no separate "session running" message. The web app calls `setTrayTooltip(text)` once per second while a session runs and `setTrayTooltip('')` when it is not running. Main treats a non-empty tooltip as "session running". It uses that to decide whether closing hides to the tray (running) or quits (not running). Tray "Quit" and `before-quit` set a quitting flag that always lets the window close.

Tray menu "Return slime to room" sends `tray:command` with `'return-slime'`. The web app has no handler yet.

## Web side
- `src/core/trayTooltip.ts`: `formatTrayTooltip(remainingSec, focus?)` returns `"MM:SS left"` or `"MM:SS left, focused"`. Non-finite or negative input is treated as 0.
- `src/core/desktopBridge.ts`: `isDesktop()`, `setTrayTooltip(text)`, `onTrayCommand(cb)`, each a no-op when `window.desktop` is missing. This file touches `window`, which the `src/core` rule forbids for logic. It is an explicit exception requested for the bridge, kept to this one file, and all rules stay in pure files.
- `App.tsx` has one effect that sends the tooltip from the existing timer state. Timer logic is untouched.

## Platform notes
- macOS: removing the menu also removes the Cmd+Q shortcut. Tray tooltips are not shown by macOS. The dmg sets `NSCameraUsageDescription`.
- Windows: portable target. Unsigned builds show SmartScreen.
- Linux: AppImage, best-effort. Tray support depends on the desktop environment.

## Step 2 (done)
The pop-out is specified in `.kiro/specs/pet-popout/`. The text below is the original plan.

`src/popout.ts` exports `openPopout()`, which only logs. Planned: a small transparent, frameless, always-on-top window showing the pet, opened from a tray item. Not wired up in step 1.
