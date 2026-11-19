# Pet pop-out: tasks

- [x] 1. Pure core: `petSnapshot.ts`, `petWalk.ts`, `petDrag.ts`, `clickReaction.ts` with unit and property tests.
- [x] 2. Bridges: extend `desktopBridge.ts`, add `petBridge.ts`; extend `preload.ts`; add `pet-preload.ts`.
- [x] 3. Build: add esbuild bundling for `desktop/`, `tsc --noEmit` for types.
- [x] 4. Pet page: second Vite entry `pet.html`, `PetWindow.tsx`, `petPalette.ts`, `pet.css`, faces in `SlimePlaceholder`.
- [x] 5. Main process: `desktop/src/pet.ts` (window, walk loop, drag, fall, display changes, context menu, jumpscare, notification), wire into `main.ts` (tray item, close rules, quit, autoplay policy).
- [x] 6. Main window: `useTimer.finishCount`, `chime.ts`, `usePetPopout.ts`, Home "Pop out" button, "Slime is out" room note, App wiring.
- [x] 7. README "Pop out" section, `docs/ASSETS.md`, update `desktop-wrapper` spec notes.
- [x] 8. Check: `npm test`, type-check, web build, then `desktop:dev` end to end with Playwright driving Electron: pop out, walk and edge turn, click, rapid click, drag and fall, right-click menu, tooltip, session end bubble and notification, audio while hidden, jumpscare resize and restore, return. Record what could not be verified.
