# Desktop wrapper: tasks

- [x] 1. Scaffold `/desktop`: `package.json`, `tsconfig.json`, `.gitignore` entries, root scripts, install dependencies.
- [x] 2. Pure helpers in `desktop/src/helpers.ts` with unit tests. Web-side `src/core/trayTooltip.ts` with unit and property tests.
- [x] 3. Preload with the three-member bridge. `src/core/desktopBridge.ts` typed wrapper.
- [x] 4. Main process: single-instance lock, switches, window, menu removal, external links, navigation and network blocking, permission handlers.
- [x] 5. Tray: placeholder icon, tooltip IPC, menu, hide-to-tray on close while a session runs.
- [x] 6. Wire the web app: one effect in `App.tsx` sends the tooltip from timer state.
- [x] 7. electron-builder config (Windows portable, macOS dmg, Linux AppImage), `popout.ts` stub, `docs/ASSETS.md` entry.
- [x] 8. README "Desktop version" section.
- [x] 9. Check: `npm test`, web `npm run build`, `desktop:dev` end to end (window loads, `window.desktop` present, close-to-tray during a session, camera permission), `desktop:start` against a production build. Record what could not be verified.

Notes:
- Task 7: the `popout.ts` stub was replaced by the real pop-out in `.kiro/specs/pet-popout`.
- The bridge now has more members than the three listed here (see pet-popout).
- `desktop/` is bundled with esbuild (tsc only type-checks) because the main process shares `src/core` code.
- Task 8 (README) was only written during the pop-out step.
