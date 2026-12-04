# Funny messages: tasks

**F1. Funny messages** (R1–R5)
- Status: done (run 20261204-191232)
- Status: pending
- Agent: frontend
- Files: `src/core/funnyText.ts` (new), `src/core/funnyText.test.ts` (new), `src/room/WebcamPanel.tsx`, `src/pages/shopDetail.ts`, `src/pages/shopDetail.test.ts`, `src/pages/Home.tsx` or `src/pages/HomeParts.tsx` (where the sad, stopped-early reaction shows), `src/App.tsx`
- Do: Export the four texts exactly as in requirements.md from `src/core/funnyText.ts` (`CAMERA_DENIED`, `PURSE_HAUNTED`, `STOPPED_EARLY`, `LOST_PATH`) plus `isUnknownPath(pathname: string, base: string): boolean` (true unless pathname is the base, base + 'index.html' or base + 'pet.html'). Show `CAMERA_DENIED` in the WebcamPanel error notice (keep the existing how-to-fix sentence after it). In `shopDetail.ts` make the unaffordable label `${PURSE_HAUNTED} Earn N more coins` (keep the count). Where the sad reaction after an early stop is shown on Home, show `STOPPED_EARLY` as a visible `role="status"` line (reuse an existing status/notice class). In `App.tsx`, when `isUnknownPath(location.pathname, import.meta.env.BASE_URL)`, render a `<main id="main">` with an `<h1>` of `LOST_PATH` and an `<a href={import.meta.env.BASE_URL}>Back to the room</a>` instead of the pages (NavBar stays). Test each text and `isUnknownPath`; update the existing shopDetail test.
- Check: `npm test` and `npm run build` pass.
