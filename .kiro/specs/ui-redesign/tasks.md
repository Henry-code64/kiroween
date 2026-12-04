# UI redesign: tasks

Source: `design.md` (the designer's spec, do not edit) and `requirements.md`. Section 4 of `design.md` has the exact rows for each task.

Agents: designer edits only `src/styles/**`. Frontend edits `src/**` except `src/styles`, `src/cloud`, `src/assets`. Tester edits only `*.test.ts` and `.kiro/workflow-output/**`. The designer cannot run `npm test`, only `npm run build`. The loop script runs both after every task, so every task's check includes both passing.

Tests run in node only: pure functions, `renderToStaticMarkup` with `createElement`, or reading file text. Test files are `*.test.ts`. Write the failing test first.

Order and parallel work:
- Chain on `pages.css` (one after another): T1, T2, T3, T4.
- T5 also edits `pages.css` and runs after T4.
- After T3: T6 (TimerPanel) and T8 (WebcamPanel) can run at the same time. After T4: T9 (Shop). They touch different files.
- T7 (Home) waits for T6 because Home passes a new prop to `TimerPanel`.
- T10 touches `Account.tsx`, `NavBar.tsx` and `App.tsx`. It waits for T5 and T9.
- T12 (guard tests) waits for T1 to T10, so it checks the finished files. T11 is the coverage review and runs last.

## Steps for the user

Browser checks (B1 to B10 of `design.md` section 7). No task depends on them. Run them after T10 at 375x812, 768x1024 and 1280x800.

- U1. Home idle at 375x812 after a fresh load: Start session is fully inside the screen with no scroll. At 1280x800 the hero edges match the nav content edges (same x). Idle shows the time once, as the readout, with no timer pill. (B1, B2 first half)
- U2. Start a session: the pill appears in the bar, presets and wheel disappear, Pause and Stop sit side by side. (B2)
- U3. Finish a session (shortest custom time): the reward block is in the page flow, the coin balance changes with a "+N" beside it, the break wheel with Start break and Skip break shows, and nothing covers the slime. (B3)
- U4. Shop at 375: select the last card. Its picture and price stay visible above the bar, the bar is under 100px tall, the Room tab shows one select, the Clothes tab shows a row of 2 buttons, and cards are 2 per row. (B4)
- U5. Shop with 0 coins: the notice shows and Start studying goes to Home. An owned item shows no price. (B5)
- U6. Tab through Home and Shop at every size: the skip link is first and moves focus to the page, the focus ring shows on every control, no focus hides behind the buy bar, no target is under 44px. (B6)
- U7. Webcam: open the setup box, press Escape, and check focus returns to "Set up webcam". Reopen it and check focus lands on "Allow camera". Block the camera: the error shows with Try again. Allow it: the preview and a status word show. Stop the session: the camera turns off. (B7)
- U8. Sign-in dialog at 375px and 1280px: the note is above the fields, nothing scrolls sideways, every mode (sign in, new account, forgot password) opens, and Escape closes it. (R16, R19)
- U9. Offline in DevTools: Home and Shop still work, and signing in shows an error in the form. With `prefers-reduced-motion: reduce`: no intro, no hover lift, no coin rise, colour changes remain. (B8, B9)
- U10. Contrast: spot-check status text and badges at 4.5:1 or more (`--ember` on `--night`, `--bone-dim` on `--wall`). (B10)
- U12. After T10, confirm in the diff against `main` that none of the files in R21.1 changed (`src/core`, `src/cloud`, `useGame.ts`, `useTimer.ts`, `useSessionReward.ts`, `tokens.css`, `motion.css`, `RoomCanvas`). No node test can prove this without a baseline, so it is yours. (R21.1, R15.1, R5.7)
- U11. Done: the other runs are finished and merged into `kiro-agents` (sign-in dialog, `fa181a0`).

## Tasks

**T1. Skip link, notice, nav and the CSS guard test** (R1, R14, R20)
- Status: done (run 20261203-093044)
- Agent: designer
- Depends on: U11
- Files: `src/styles/base.css`, `src/styles/components.css`, `src/styles/rules.test.ts`, `src/styles/shell.test.ts`
- Do: Write `rules.test.ts` first (A1). It reads `base.css`, `components.css` and `pages.css` with comments removed and asserts: no `!important`, no `gradient`, no `blur(`, no raw hex or `rgb(`/`hsl(`, no `font-size` below 14px, every `border-radius` value is 0, and `opacity` appears only in the rule `.card--locked .card__sprite`. It must pass on today's files. Then write `shell.test.ts` and change the CSS as in `design.md` section 4: `.skip-link` and `.notice` (with `--ok` and `--error`) in `base.css`; in `components.css` the `.nav__inner` (56px, padding 16px, 64px and 24px from 768px), `.nav__link` (8px padding below 768px, `[aria-current='page']` gets `background: var(--wall-light)`), `.nav__brand` (16px below 480px) and `.card` (padding `var(--space)` below 768px). Reuse tokens only. No transition on `.skip-link`.
- Check: `npm test` runs `rules.test.ts` and `shell.test.ts` (skip-link position and focus rule, notice modifiers, nav padding and height at both widths, current-page background). `npm run build` passes.

**T2. Home frame and room editor CSS** (R1, R2, R3, R7, R8)
- Status: done (run 20261203-093552)
- Agent: designer
- Depends on: T1
- Files: `src/styles/pages.css`, `src/styles/home.test.ts`
- Do: Write `home.test.ts` first (A2, A3 and the other CSS text rules below). In `pages.css` apply the Home rows of `design.md` section 4 for: the shared `.home`, `.page`, `.foot` rule (merge the old `.page` rule, add `.foot:empty`); `.hero` (border and shadow, no `min-height`, no `100vh` or `100svh`, two columns from 1024px); the new `.hero__bar` and `.hero__status`, and `.hero__actions`; remove `.hero__top` and `.hero__bottom` and every absolute rule of them; `.room-fit` (208px below 512px, `256 / 192` with `max-height: 400px` from 512px to 1023px, `--night` background, column 2 and `min-height: 480px` from 1024px); `.hero__timer` (no 96px padding); `.room-reward` (static, no transform); `.room-editor` (`max-height: 560px` and scroll only from 1024px). Do not touch the timer, wheel, webcam, shop or confirm rules.
- Check: `npm test` runs `home.test.ts`: `.hero` has no `vh`, `svh` or `min-height`; `.hero__top` and `.hero__bottom` are gone; `.nav__inner` and `.home` have the same max-width and horizontal padding at each breakpoint (A3); `.room-reward` is not absolute; `.room-editor` max-height is only inside the 1024px query. `rules.test.ts` still passes. `npm run build` passes.

**T3. Timer, wheel and webcam CSS** (R6, R9)
- Status: done (run 20261203-093934)
- Agent: designer
- Depends on: T2
- Files: `src/styles/pages.css`, `src/styles/timer.test.ts`
- Do: Write `timer.test.ts` first. In `pages.css` apply the rows of `design.md` section 4 for: `.timer` (no max-width below 1024px, padding 16px at 480px and below), `.timer__main`, `.timer__side` (grid `144px 1fr`, gap 24px, 16px at 480px and below, two-column panel from 600px to 1023px with `border-left`), `.timer__start` (grid, two equal columns for `data-phase` study and break), `.timer__readout` (64px, `var(--font-body)`, tabular-nums, `data-paused` colour), `.timer__status`, `.wheel` (`:hover` and `:focus-within` lamp border, `.wheel__band::after` "min"), `.webcam-slot`, `.webcam` and `.webcam__panel` (no `position: absolute`, no `margin-left: auto`, `max-width: 420px`), `.webcam__list`, `.webcam__live`. Set `.timer-pill` and `.wheel__item` to `var(--font-body)` with tabular-nums, same sizes (R6.5).
- Check: `npm test` runs `timer.test.ts`: readout font, size and tabular-nums; pill and wheel item font and tabular-nums; paused colour; `.timer__side` columns; the `data-phase` two-column rule; the wheel hover and focus-within rule; `.webcam__panel` has no `position: absolute`; no new transition or animation; every `var(--x)` exists in `tokens.css`. `rules.test.ts` still passes. `npm run build` passes.

**T4. Shop CSS** (R3, R11, R20)
- Status: done (run 20261203-094352)
- Agent: designer
- Depends on: T3
- Files: `src/styles/pages.css`, `src/styles/shop.test.ts`
- Do: Write `shop.test.ts` first (A4). In `pages.css` apply the Shop rows of `design.md` section 4: `.shop__head` (title and coin pill on row 1, tabs on their own row), the new `.sidebar__select` (48px, `display: none` from 768px), `.sidebar--long .sidebar__list` (`display: none` below 768px), `.sidebar--short .sidebar__list` (no bottom padding, thin scrollbar), `.grid` (144px below 768px, 176px from 768px) and `.grid > li` (`scroll-margin-bottom: 120px`, `align-self: start`), `.buybar` (sticky at `bottom: 0`, no wrap, padding 8px 16px, `margin: 0 -16px`, name 16px below 768px; from 768px as today), `.page--shop` (72px bottom padding).
- Check: `npm test` runs `shop.test.ts`: `.buybar` is sticky below 768px with padding of 16px or less; `.grid > li` has `scroll-margin-bottom`; `.sidebar__select` is 48px high and hidden from 768px; `.sidebar--long .sidebar__list` hidden below 768px; both `.grid` minimums. `rules.test.ts` still passes. `npm run build` passes.

**T5. Sign-in dialog CSS** (R19, R20)
- Status: done (run 20261203-095221)
- Agent: designer
- Depends on: T4
- Files: `src/styles/pages.css`, `src/styles/components.css`, `src/styles/account.test.ts`
- Do: This task failed 3 rounds because the CSS and `account.test.ts` disagreed and the designer cannot run `npm test`. Work in this order, and compare by reading, since the designer cannot run `npm test`.
  1. Read `src/pages/Account.tsx`, `src/components/NavBar.tsx`, the current `.account-form` rules in `pages.css`, and any existing `src/styles/account.test.ts`.
  2. Fix the exact declarations first, as one list written at the top of `account.test.ts` in a comment: `.account-form` has `max-height: calc(100vh - var(--space) * 12)` and `overflow-y: auto` (R19.3), labels `font-size: 14px` or more, inputs `min-height: 48px` and `border: var(--border)`, no `width` or `min-width` over 327px, no `overflow-x` other than `hidden` or `visible`; the nav list wraps (`flex-wrap: wrap`) and the status span rule has `flex-basis: 100%`.
  3. Write each test assertion as a regex on exactly one declaration from that list (same property, same value text, no extra wording). Do not assert anything not in the list.
  4. Edit `pages.css` and `components.css` so each declaration in the list appears once, in the rule the test names. Keep the `max-height` and `overflow-y` already added to `.account-form`; do not add them twice.
  5. Re-read the test and the CSS side by side and tick every assertion against its declaration before finishing. Check the same for `rules.test.ts` (no `!important`, no raw hex, no `font-size` below 14px, `opacity` only in `.card--locked .card__sprite`).
  Do not change markup or the shared `.confirm` rules of the stop dialog. Reuse tokens, no new animation.
- Check: `npm test` runs `account.test.ts` (dialog max-height and vertical scroll, input height and border, label size, no fixed width over 327px, nav wrapping and status rule) and `rules.test.ts`. `npm run build` passes. The report says which tests were compared by reading and that `npm test` is run by the loop.

**T6. Timer panel shows only usable controls** (R5)
- Status: done (run 20261203-095749)
- Agent: frontend
- Depends on: T3
- Files: `src/pages/TimerPanel.tsx`, `src/pages/TimerPanel.test.ts`
- Do: Write `TimerPanel.test.ts` first (A8), rendering with `renderToStaticMarkup` and `createElement` and a hand-made `TimerController` for idle, study, paused study, break, and break choice. Then edit `TimerPanel.tsx`: add `data-phase` and `data-paused` on `.timer`; render the presets row, Custom and the study wheel only when idle and not `breakPending`; render the break wheel when `breakPending`; show `.timer__status` (role status, text Studying, Paused or Break) between the title and the readout while a session or break exists; move the hint `<p>` under `.timer__side` and use the copy of R5.3 and R5.5; add an optional prop `firstVisit?: boolean` (default false) that selects the first-visit hint. Keep the ids, `listRef`, button order and labels, handlers and the dialog. Do not change when coins are paid.
- Check: `npm test` runs `TimerPanel.test.ts`: study phase has no `class="presets"` and no `role="listbox"`; idle has both; break choice has the break wheel and no presets; `data-phase` and `data-paused` values; the three status words; both hint texts; button labels. Existing timer tests pass unchanged. `npm run build` passes.

**T7. Home bar, reward in flow and editor button** (R2, R3, R4, R7, R8, R9)
- Status: done (run 20261203-095957)
- Agent: frontend
- Depends on: T6
- Files: `src/pages/HomeParts.tsx`, `src/pages/HomeParts.test.ts`, `src/pages/Home.tsx`, `src/pages/Home.test.ts`, `src/room/RoomEditor.tsx`, `src/room/RoomEditor.test.ts`
- Do: Write the tests first (A6, A7, and the RoomEditor text and button). Create `HomeParts.tsx` with no hooks: `showTimerPill(phase)`, `isFirstVisit(game)` (`exp === 0`), `HeroBar`, `HeroStatus` (timer pill when shown, `CoinPill`, a `coin-pop` "+N" only while a gift reaction exists) and `WebcamSlot` (the line "Optional. Video stays on this device." in `.small.muted`, then its children). Edit `Home.tsx`: `<main id="main" className="home">`; one visually hidden `<h1>` "Your slime's room"; replace `.hero__top` and `.hero__bottom` with `.hero__bar`; move the reward `<p className="room-reward" role="status">` into `.hero__timer` above the panel with the same text as today; render `WebcamSlot` around `WebcamPanel` after the panel or editor; pass `firstVisit` to `TimerPanel`; pass `onDone` to `RoomEditor`. Edit `RoomEditor.tsx`: the `onDone` prop, a primary "Finish editing" button as the last child, and the two selected-item texts of R8.2. Do not edit `WebcamPanel.tsx` or `TimerPanel.tsx`.
- Check: `npm test` runs the new tests: `showTimerPill` for every phase; idle markup has no `role="timer"`; "0 coins" and "130 coins"; `coin-pop` only with a gift; `Home.tsx` text has one `<h1`, `id="main"`, `RoomCanvas` before `TimerPanel` before `WebcamSlot`, and no `hero__top` or `hero__bottom`; the editor renders the last button and both texts. `npm run build` passes.

**T8. Webcam setup box and copy** (R9, R10)
- Status: done (run 20261203-100246)
- Agent: frontend
- Depends on: T3
- Files: `src/room/WebcamPanel.tsx`, `src/room/WebcamPanel.test.ts`
- Do: Write `WebcamPanel.test.ts` first (A12): render with `open` true. Then change markup, focus, Escape and copy only. The box becomes `<Panel role="group" aria-labelledby>` with an `<h3>` "Use your camera to check focus?", a `<ul className="webcam__list">` with the three bullets of R9.3, and the buttons "Allow camera" and "Start without webcam". Move focus to "Allow camera" when the box opens, and close it on Escape with focus back on "Set up webcam" (use refs and `onOpenChange(false)`). While asking, the allow button reads "Waiting for your browser…" and is disabled. After an error, show `<div className="notice notice--error" role="alert">` with the text of R9.6 and the allow button reads "Try again". Use the loading and failed texts of R9.7. Do not touch the `request` counter, `stop`, the timer cleanup, the unmount cleanup, `allow` or `turnOff` logic, or any prop.
- Check: `npm test` runs `WebcamPanel.test.ts`: the three bullets, both buttons, `role="group"`, no `role="dialog"`, no `role="alert"` before an error; a source text test finds the texts for asking, error, loading and failed, `Escape`, `request.current++` and the cleanup effects still present. Focus and Escape are left to U7. `npm run build` passes.

**T9. Shop detail logic and page** (R3, R11, R12, R13)
- Status: done (run 20261203-100517)
- Agent: frontend
- Depends on: T4
- Files: `src/pages/shopDetail.ts`, `src/pages/shopDetail.test.ts`, `src/pages/Shop.tsx`, `src/pages/Shop.test.ts`
- Do: Write the tests first (A9, A10). Create `shopDetail.ts`, pure: `shopDetail({ state, kind, isAccessory, price })` returning `{ text, showCoin }` with the owned texts of R13.2 and R13.3 and today's text for items not owned (R13.4); `buyLabel(state, price, coins, isAccessory, level)` as in R12.3; `pickSelected(items, id)` returning the item with that id, else the first item, else null. Edit `Shop.tsx`: `<main id="main" className="page page--shop">`; `.shop__head` with the `<h1>` and `CoinPill` first and the tabs after; a `.notice` for an empty sub-category and for 0 coins (R12.1, R12.2) with "Start studying" calling an optional `onNavigate` prop, shown only when the prop is given (T10 passes it); `sidebar--long` with a native `<select>` plus the button list when the tab has more than 4 sub-categories, else `sidebar--short`; use `shopDetail` and `buyLabel`; never read `selected` when it is null. Keep the Buy, Wear and Take off rules and the dev button. Render `Shop` in the test with a store of `defaultSave()` and a no-op dispatch.
- Check: `npm test` runs the tests: owned text for each kind with no price or "coins" (property test over kinds), `buyLabel` for every state with the exact difference (property test), `pickSelected([], '')` is null, `Shop` markup with 0 coins has the notice and with 130 coins does not, an empty sub-category renders without throwing, the Room tab has a select and the Clothes tab has none. If `Shop` cannot be imported in node, test the notice texts through `shopDetail.ts` instead and say so in the final report. `npm run build` passes.

**T10. Privacy note, skip link and page titles** (R14, R15, R16)
- Status: done (run 20261203-100824)
- Agent: frontend
- Depends on: T5, T9
- Files: `src/pages/Account.tsx`, `src/components/NavBar.tsx`, `src/components/NavBar.test.ts`, `src/App.tsx`
- Do: Write `NavBar.test.ts` first (A13). In `NavBar.tsx` add the skip link before the `<header>` and export a pure `pageTitle(page)`. Keep the `account` prop. In `App.tsx` pass `onNavigate={setPage}` to `Shop` and set `document.title` from `pageTitle` in an effect. In `Account.tsx` add only the note of R16.1. Do not edit `useCloudSave.ts`, `supabase.ts` or any sign-in handler.
- Check: `npm test` runs `NavBar.test.ts`: skip link first with `href="#main"`, one `aria-current="page"`, the account slot still renders, `pageTitle('home')` is "Study Slime" and `pageTitle('shop')` is "Shop · Study Slime"; and a source text test finds the R16.1 note before the first `<label>` in `Account.tsx`. `npm run build` passes.

**T12. Guard tests for R10.1, R21.1 and R21.2 without a shell** (R10, R21)
- Status: done (run 20261203-101415)
- Agent: tester
- Depends on: T1, T2, T3, T4, T5, T6, T7, T8, T9, T10
- Files: `src/guards.test.ts`
- Do: T11 failed 3 rounds because every shell command (`ls`, `cat`, `git status`, `git diff`) was refused. Do not use the shell, and do not use `git diff`. Write `src/guards.test.ts` first and read files only with `node:fs` inside the test. It asserts: (1) `WebcamPanel.tsx` text still contains `request.current++`, the `stop` function, the cleanup in the unmount effect and the call that stops the stream when the timer phase returns to idle, and none of these strings: `fetch(`, `XMLHttpRequest`, `sendBeacon`, `WebSocket`, `localStorage`, `sessionStorage`, `toDataURL`, `toBlob`, `getImageData`, `captureStream`, `MediaRecorder`, `ImageCapture`, `grabFrame`, `takePhoto` (R10.1, R10.2); (2) `tokens.css` has no `@font-face` and no `url(`, and every `var(--name)` used in `src/styles/*.css` is defined by a `--name:` declaration somewhere in `src/styles/*.css` (`tokens.css`, or the same stylesheet such as the `--pet-*` variables on `.room-stage`) (R21.2); (3) `package.json` `dependencies` and `devDependencies` names are all in this fixed allowlist, written into the test exactly as listed here and never rebuilt from the file: dependencies `@fontsource/atkinson-hyperlegible`, `@fontsource/pixelify-sans`, `@supabase/supabase-js`, `@teachablemachine/pose`, `@tensorflow-models/posenet`, `@tensorflow/tfjs`, `react`, `react-dom`, `zod`; devDependencies `@types/react`, `@types/react-dom`, `@vitejs/plugin-react`, `fast-check`, `typescript`, `vite`, `vitest` (R21.2); (4) no `.css` file in `src/styles` contains `@import url(` or `https://` (no external font request); (5) `src/core` files do not import from `src/room`, `src/pages` or `react` (R21.1). Do not edit any non-test file. Use the read and write tools only.
- Check: `npm test` runs `guards.test.ts` and it passes. `npm run build` passes. The report states that no shell was used and that the untouched-file list of R21.1 is only checked by U12.

**T13. Start button fits a phone, hint text uses the full row** (R2.4, R5.5)
- Status: done (run 20261203-102459)
- Agent: designer
- Depends on: T10
- Files: `src/styles/pages.css`, `src/styles/timer.test.ts`
- Do: Found in a browser at 375x812 (guest, idle, first visit). (a) The Start session button ends at 844px, and R2.4 needs it inside 812px. Save at least 48px of height above the end of that button, at max-width 480px only. The presets take two rows (25 / 5 alone, then 55 / 15 and Custom), so put the three in one row if the text still fits at 14px or more, and otherwise reduce padding and gaps of `.hero__bar`, `.timer`, `.timer__main` and `.timer__side` in 8px steps. Keep the 64px readout, the 208px room and every target at 44px or more. (b) The hint `<p>` inside `.timer__side` sits in the 144px wheel column. Make it span the whole row (`grid-column: 1 / -1`) in every phase and width. Read `timer.test.ts` first and keep its rules. Markup stays as it is.
- Check: `npm test` runs `timer.test.ts` with a test for the hint rule and one for the max-width 480px rule used in (a). `rules.test.ts` still passes. `npm run build` passes. The real height is checked in a browser after the loop.

**T14. Coin pill says 1 coin** (R3)
- Status: done (run 20261203-102846)
- Agent: frontend
- Depends on: T13
- Files: `src/components/CoinPill.tsx`, `src/components/CoinPill.test.ts`
- Do: With an amount of 1 the pill says "1 coins". Show "1 coin" for 1 and "N coins" for every other amount, 0 included. Change nothing else. Write the test first.
- Check: `npm test` runs `CoinPill.test.ts` for 0, 1 and 130. `npm run build` passes.

**T11. Coverage review of every requirement** (R1 to R22)
- Status: done (run 20261203-101458)
- Agent: tester
- Depends on: T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T12
- Files: `.kiro/workflow-output/ui-redesign-coverage.md`, and new `src/**/*.test.ts` files only for gaps found
- Do: Use the read and write tools only, never the shell. Write only the report and new test files. A refused shell command is not retried; the loop script runs `npm test` and `npm run build` itself, so do not try to run them. Find test files by reading the test names given in tasks T1 to T10 and `T12` (for example `src/styles/shop.test.ts`, `src/pages/TimerPanel.test.ts`). Read `requirements.md` and each of those tests. For each requirement R1 to R22 and each sub-requirement, write one line in the report: the test that covers it, or the user step (U1 to U10) that covers it, or "gap". R10.1, R21.1 and R21.2 are covered by `src/guards.test.ts` and the source text tests of T8; do not check them by `git diff`. Add tests for gaps that node can check. Never delete, skip or weaken a test. List what could not be tested: focus and Escape in the webcam box, the skip link target, reopening the details by hand, and how anything looks.
- Check: the report has a line for every requirement and no unexplained gap. The loop's `npm test` and `npm run build` pass. End with PASS or FAIL and the reason.
