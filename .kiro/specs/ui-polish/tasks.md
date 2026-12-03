# Tasks: UI polish

Check commands are `npm test` and `npm run build`, run one per call by the loop script. Tests run in node only: pure functions, `renderToStaticMarkup` with `createElement`, or reading file text. Test files are `*.test.ts` (Vitest does not pick up `.tsx` tests).

Order: T1 and T5 can run together (different files). T2 waits for T1 (same `pages.css`). T3 waits for T1 (class names). T4 waits for T3. T6 waits for T5 and T4. T7 is last.

**T1. Home layout CSS** (R1, R4, R5, R6, R10)
- Agent: designer
- Files: `src/styles/pages.css`, `src/styles/home.test.ts` (new)
- Do: Apply the Home rows of the class table in `design.md`: `.home`, `.hero`, `.hero__status`, `.hero__top`, `.hero__timer`, `.webcam-slot`, `.webcam-slot__hint`, `.webcam`, `.webcam__panel`, `.timer__side`, `.timer__start`, `.timer`. Keep `.hero__bottom` rules. Use tokens only. Write `home.test.ts` that reads `pages.css` text and asserts R1.1, R1.3, R4.1, R4.3, R5.1, R5.2, R6.4.
- Check: `npm test` passes with the new file. `npm run build` passes.

**T2. Shop layout CSS** (R7, R10)
- Agent: designer
- Depends on: T1
- Files: `src/styles/pages.css`, `src/styles/shop.test.ts` (new)
- Do: At 767px and below set `.buybar` to `position: static`. Trim `.sidebar` and `.sidebar__list` as in `design.md` (no bottom padding, `scrollbar-width: thin`, padding `var(--space)`). Leave `.buybar` sticky at 768px and up. Write `shop.test.ts` asserting R7.2 and R7.3 on the file text.
- Check: `npm test` passes with the new file. `npm run build` passes.

**T3. Home parts component and tests** (R2, R3, R6)
- Agent: frontend
- Depends on: T1
- Files: `src/pages/HomeParts.tsx` (new), `src/pages/homeParts.test.ts` (new)
- Do: Add `showTimerPill`, `HeroStatus` and `WebcamSlot` as in `design.md`. Reuse `CoinPill`. Keep the pill's inner markup identical to the one in `Home.tsx`. Import the phase type from `core/timer`, do not copy it. Do not edit `Home.tsx`. Tests use `renderToStaticMarkup(createElement(...))`: "0 coins" and "130 coins" appear; no `role="timer"` when idle, one with the `aria-label` when `study`, `break`; the hint text appears before a stub child and does not contain the word "camera permission".
- Check: `npm test` passes with the new file. `npm run build` passes.

**T4. Wire Home** (R1, R2, R3, R4, R6)
- Agent: frontend
- Depends on: T3
- Files: `src/pages/Home.tsx`, `src/pages/homeSource.test.ts` (new)
- Do: Re-read `Home.tsx` first (another run edits it for the account panel; change only the lines below and keep theirs). Set `<main className="home">`. Replace the pill markup in `.hero__top` with `HeroStatus`. Delete the `.hero__bottom` div. Render `WebcamSlot` around `WebcamPanel` inside `.hero__timer`, after the panel or editor. Keep every WebcamPanel prop. Write `homeSource.test.ts` that reads `Home.tsx` and asserts `className="home"`, `HeroStatus` and `WebcamSlot` used, no `hero__bottom`, and `<RoomCanvas` before `<TimerPanel` before `<WebcamSlot`.
- Check: `npm test` passes with the new file. `npm run build` passes (type check of `Home.tsx`).

**T5. Shop detail text and tests** (R8)
- Agent: frontend
- Files: `src/pages/shopDetail.ts` (new), `src/pages/shopDetail.test.ts` (new)
- Do: Add `shopDetail` as in `design.md`, with `WHERE` moved in. Unit tests for every text in R8.2 and R8.3, the non-owned texts in R8.4 (wall at 20 coins gives "20 coins, covers your walls"), and a fast-check property: for any owned state, any price and any kind, `showCoin` is false, the text starts with "Owned." and does not contain "coins". Do not edit `Shop.tsx`.
- Check: `npm test` passes with the new file. `npm run build` passes.

**T6. Wire Shop detail** (R8)
- Agent: frontend
- Depends on: T5, T4
- Files: `src/pages/Shop.tsx`
- Do: Replace `priceText`, `where` and the owned suffix in the `.buybar` paragraph with `shopDetail(...)`. Render `{showCoin && <CoinIcon />}` and the text. Remove the now-unused `WHERE` map. Buy and Wear buttons stay as they are.
- Check: `npm test` passes (existing and `shopDetail.test.ts`). `npm run build` passes.

**T7. Coverage review** (R1 to R10)
- Agent: tester
- Depends on: T2, T6
- Files: `src/styles/polish.test.ts` (new)
- Do: Write `polish.test.ts` reading `pages.css` and `tokens.css`: no `!important`, `border-radius`, gradient, blur, `opacity` or raw `#` colour in `pages.css`; at most one `transition`, no `animation`, no `outline`; every `font-size` is 14px or more; `--font-display` starts with "Pixelify Sans" and `.timer__readout` uses `var(--font-display)` at 64px (R9). Then check each requirement R1 to R10 against the tests from T1 to T5 and list any requirement with no test in the task report. Add a test only for a gap that node can check. Do not edit other files.
- Check: `npm test` passes. `npm run build` passes.

## User steps (no task depends on them)

- U1. At 1280x800 on Home: hero edges match the nav content edges, the coin pill shows, one timer readout while idle, the pill appears after Start session.
- U2. At 375x812 on Home: one top row, room, then the timer panel, Start session visible within one screen of scrolling, webcam line and button under the panel.
- U3. At 375x812 on Shop: select the last card in each list; picture and price stay visible; no empty band under the category buttons. Buy a wall, then select it: the line says "Owned. Covers your walls."
- U4. Keyboard and reduced-motion pass on both pages at both sizes: focus outline, 44px targets, no hops or intro.
- U5. Owner answers Open question 1 (timer digits) in `requirements.md`.
