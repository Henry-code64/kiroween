# Graveyard: tasks

**Y1. Tombstone data** (R1–R3)
- Status: done (run 20261204-191354)
- Status: pending
- Agent: frontend
- Files: `src/core/save.ts`, `src/core/graveyard.ts` (new), `src/core/graveyard.test.ts` (new), `src/pages/useSessionReward.ts`, `src/pages/useGame.ts` if the store needs an action
- Do: Add optional `graves: { minutes: number; at: number }[]` to the save schema (default `[]`, max 5, old saves load with `[]`; keep SAVE_VERSION unless the save tests need a bump). In `graveyard.ts` export `addGrave(graves, minutes, atMs)` (append, keep the newest 5), `removeOldestGrave(graves)` and `graveText(g, locale?)` giving `Here lies 25 minutes · 3 Dec` (`toLocaleDateString(locale, { day: 'numeric', month: 'short' })`, "1 minute" singular). Where `useSessionReward` sets the 'sad' reaction (early stop) also add a grave with the session's study minutes; where a session finishes (the 'gifting' reaction) remove the oldest. Test the helpers and that an old save without `graves` loads.
- Check: `npm test` and `npm run build` pass.

**Y2. Tombstones in the room** (R1, R4)
- Status: done (run 20261204-191551)
- Status: pending
- Agent: frontend
- Depends on: Y1
- Files: `src/pages/Home.tsx` or `src/room/RoomCanvas.tsx`
- Do: Render the graves as a `<ul className="graves" aria-label="Quit sessions">` of `<li className="grave" title={graveText(g)}>` with a visually hidden text of `graveText(g)`, placed as an overlay along the bottom-left edge of the room box with `pointer-events: none`, so it never touches placement, the slime's path or controls. Only on Home, not while editing.
- Check: `npm test` and `npm run build` pass.

**Y3. Tombstone art** (R1, R4)
- Status: done (run 20261204-191719)
- Status: pending
- Agent: designer
- Depends on: Y2
- Files: `src/styles/pages.css`
- Do: Style `.graves` (absolute, bottom-left inside the room frame, a row with 4px gaps, `pointer-events: none`) and `.grave` (a 14x16 pixel tombstone using the same box-shadow art and `--wall-light` / `--night` colours as the existing tombstones on `.room-fit::after`, whole-number scale).
- Check: `npm test` (including `rules.test.ts`) and `npm run build` pass.
