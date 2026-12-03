# UI redesign: tasks

Source: `design.md` (the designer's spec, do not edit) and `requirements.md`. Section 4 of `design.md` has the exact rows for each task.

Agents: designer edits only `src/styles/**`. Frontend edits `src/**` except `src/styles`, `src/cloud`, `src/assets`. Tester edits only `*.test.ts` and `.kiro/workflow-output/**`. The designer cannot run `npm test`, only `npm run build`. The loop script runs both after every task, so every task's check includes both passing.

Tests run in node only: pure functions, `renderToStaticMarkup` with `createElement`, or reading file text. Test files are `*.test.ts`. Write the failing test first.

Order and parallel work:
- Chain on `pages.css` (one after another): T1, T2, T3, T4.
- T5 touches only `account.css` and can run next to the chain.
- After T3: T6 (TimerPanel) and T8 (WebcamPanel) can run at the same time. After T4: T9 (Shop). They touch different files.
- T7 (Home) waits for T6 because Home passes a new prop to `TimerPanel`.
- T10 touches `AccountPanel.tsx`, `NavBar.tsx` and `App.tsx`. It waits for U11, T5 and T9.
- T11 is the coverage review and runs last.

## Steps for the user

Browser checks (B1 to B10 of `design.md` section 7). No task depends on them. Run them after T10 at 375x812, 768x1024 and 1280x800.

- U1. Home idle at 375x812 after a fresh load: Start session is fully inside the screen with no scroll. At 1280x800 the hero edges match the nav content edges (same x). Idle shows the time once, as the readout, with no timer pill. (B1, B2 first half)
- U2. Start a session: the pill appears in the bar, presets and wheel disappear, Pause and Stop sit side by side. (B2)
- U3. Finish a session (shortest custom time): the reward block is in the page flow, the coin balance changes with a "+N" beside it, the break wheel with Start break and Skip break shows, and nothing covers the slime. (B3)
- U4. Shop at 375: select the last card. Its picture and price stay visible above the bar, the bar is under 100px tall, the Room tab shows one select, the Clothes tab shows a row of 2 buttons, and cards are 2 per row. (B4)
- U5. Shop with 0 coins: the notice shows and Start studying goes to Home. An owned item shows no price. (B5)
- U6. Tab through Home and Shop at every size: the skip link is first and moves focus to the page, the focus ring shows on every control, no focus hides behind the buy bar, no target is under 44px. (B6)
- U7. Webcam: open the setup box, press Escape, and check focus returns to "Set up webcam". Reopen it and check focus lands on "Allow camera". Block the camera: the error shows with Try again. Allow it: the preview and a status word show. Stop the session: the camera turns off. (B7)
- U8. Account panel: closed by default with a status word. It opens by itself for a conflict and for a logout or delete question, and you can still close and reopen it by hand. (R15.3)
- U9. Offline in DevTools: Home and Shop still work, Account shows Offline and a disabled form. With `prefers-reduced-motion: reduce`: no intro, no hover lift, no coin rise, colour changes remain. (B8, B9)
- U10. Contrast: spot-check status text and badges at 4.5:1 or more (`--ember` on `--night`, `--bone-dim` on `--wall`). (B10)
- U11. Before any task starts: wait until the other runs that change `AccountPanel.tsx`, `App.tsx`, `useCloud.ts` and `account.css` are finished and merged into `kiro-agents`.

## Tasks

**T1. Skip link, notice, nav and the CSS guard test** (R1, R14, R20)
- Agent: designer
- Depends on: U11
- Files: `src/styles/base.css`, `src/styles/components.css`, `src/styles/rules.test.ts`, `src/styles/shell.test.ts`
- Do: Write `rules.test.ts` first (A1). It reads `base.css`, `components.css`, `pages.css` and `account.css` with comments removed and asserts: no `!important`, no `gradient`, no `blur(`, no raw hex or `rgb(`/`hsl(`, no `font-size` below 14px, every `border-radius` value is 0, and `opacity` appears only in the rule `.card--locked .card__sprite`. It must pass on today's files. Then write `shell.test.ts` and change the CSS as in `design.md` section 4: `.skip-link` and `.notice` (with `--ok` and `--error`) in `base.css`; in `components.css` the `.nav__inner` (56px, padding 16px, 64px and 24px from 768px), `.nav__link` (8px padding below 768px, `[aria-current='page']` gets `background: var(--wall-light)`), `.nav__brand` (16px below 480px) and `.card` (padding `var(--space)` below 768px). Reuse tokens only. No transition on `.skip-link`.
- Check: `npm test` runs `rules.test.ts` and `shell.test.ts` (skip-link position and focus rule, notice modifiers, nav padding and height at both widths, current-page background). `npm run build` passes.

**T2. Home frame and room editor CSS** (R1, R2, R3, R7, R8)
- Agent: designer
- Depends on: T1
- Files: `src/styles/pages.css`, `src/styles/home.test.ts`
- Do: Write `home.test.ts` first (A2, A3 and the other CSS text rules below). In `pages.css` apply the Home rows of `design.md` section 4 for: the shared `.home`, `.page`, `.foot` rule (merge the old `.page` rule, add `.foot:empty`); `.hero` (border and shadow, no `min-height`, no `100vh` or `100svh`, two columns from 1024px); the new `.hero__bar` and `.hero__status`, and `.hero__actions`; remove `.hero__top` and `.hero__bottom` and every absolute rule of them; `.room-fit` (208px below 512px, `256 / 192` with `max-height: 400px` from 512px to 1023px, `--night` background, column 2 and `min-height: 480px` from 1024px); `.hero__timer` (no 96px padding); `.room-reward` (static, no transform); `.room-editor` (`max-height: 560px` and scroll only from 1024px). Do not touch the timer, wheel, webcam, shop or confirm rules.
- Check: `npm test` runs `home.test.ts`: `.hero` has no `vh`, `svh` or `min-height`; `.hero__top` and `.hero__bottom` are gone; `.nav__inner` and `.home` have the same max-width and horizontal padding at each breakpoint (A3); `.room-reward` is not absolute; `.room-editor` max-height is only inside the 1024px query. `rules.test.ts` still passes. `npm run build` passes.

**T3. Timer, wheel and webcam CSS** (R6, R9)
- Agent: designer
- Depends on: T2
- Files: `src/styles/pages.css`, `src/styles/timer.test.ts`
- Do: Write `timer.test.ts` first. In `pages.css` apply the rows of `design.md` section 4 for: `.timer` (no max-width below 1024px, padding 16px at 480px and below), `.timer__main`, `.timer__side` (grid `144px 1fr`, gap 24px, 16px at 480px and below, two-column panel from 600px to 1023px with `border-left`), `.timer__start` (grid, two equal columns for `data-phase` study and break), `.timer__readout` (64px, `var(--font-body)`, tabular-nums, `data-paused` colour), `.timer__status`, `.wheel` (`:hover` and `:focus-within` lamp border, `.wheel__band::after` "min"), `.webcam-slot`, `.webcam` and `.webcam__panel` (no `position: absolute`, no `margin-left: auto`, `max-width: 420px`), `.webcam__list`, `.webcam__live`. Leave `.timer-pill` and `.wheel__item` fonts as they are (Open question 2).
- Check: `npm test` runs `timer.test.ts`: readout font, size and tabular-nums; paused colour; `.timer__side` columns; the `data-phase` two-column rule; the wheel hover and focus-within rule; `.webcam__panel` has no `position: absolute`; no new transition or animation; every `var(--x)` exists in `tokens.css`. `rules.test.ts` still passes. `npm run build` passes.

**T4. Shop CSS** (R3, R11, R20)
- Agent: designer
- Depends on: T3
- Files: `src/styles/pages.css`, `src/styles/shop.test.ts`
- Do: Write `shop.test.ts` first (A4). In `pages.css` apply the Shop rows of `design.md` section 4: `.shop__head` (title and coin pill on row 1, tabs on their own row), the new `.sidebar__select` (48px, `display: none` from 768px), `.sidebar--long .sidebar__list` (`display: none` below 768px), `.sidebar--short .sidebar__list` (no bottom padding, thin scrollbar), `.grid` (144px below 768px, 176px from 768px) and `.grid > li` (`scroll-margin-bottom: 120px`, `align-self: start`), `.buybar` (sticky at `bottom: 0`, no wrap, padding 8px 16px, `margin: 0 -16px`, name 16px below 768px; from 768px as today), `.page--shop` (72px bottom padding).
- Check: `npm test` runs `shop.test.ts`: `.buybar` is sticky below 768px with padding of 16px or less; `.grid > li` has `scroll-margin-bottom`; `.sidebar__select` is 48px high and hidden from 768px; `.sidebar--long .sidebar__list` hidden below 768px; both `.grid` minimums. `rules.test.ts` still passes. `npm run build` passes.

**T5. Account panel CSS** (R15, R17, R19)
- Agent: designer
- Depends on: U11
- Files: `src/styles/account.css`, `src/styles/account.test.ts`
- Do: Re-read `account.css` and `account.test.ts` first, because other runs changed them. Keep every class and rule they added. Then apply the `account.css` rows of `design.md` section 4: `.account__summary`, `.account__badge`, `.account__fine`, and the status lines with a full `var(--border)` instead of `border-left` (synced `--slime`, offline dashed with `--bone-dim` colour, error `--ember`, conflict `--ember` border with `--bone` bold text). Update `account.test.ts` where the design changes it (the status modifier cases now check `border-color`; no `border-left` on `.account__status*`; the new classes are in the list). Keep the 48px input and 44px status checks.
- Check: `npm test` runs `account.test.ts` with the new expectations, and `rules.test.ts` (when T1 has run) still passes on `account.css`. `npm run build` passes.

**T6. Timer panel shows only usable controls** (R5)
- Agent: frontend
- Depends on: T3
- Files: `src/pages/TimerPanel.tsx`, `src/pages/TimerPanel.test.ts`
- Do: Write `TimerPanel.test.ts` first (A8), rendering with `renderToStaticMarkup` and `createElement` and a hand-made `TimerController` for idle, study, paused study, break, and break choice. Then edit `TimerPanel.tsx`: add `data-phase` and `data-paused` on `.timer`; render the presets row, Custom and the study wheel only when idle and not `breakPending`; render the break wheel when `breakPending`; show `.timer__status` (role status, text Studying, Paused or Break) between the title and the readout while a session or break exists; move the hint `<p>` under `.timer__side` and use the copy of R5.3 and R5.5; add an optional prop `firstVisit?: boolean` (default false) that selects the first-visit hint. Keep the ids, `listRef`, button order and labels, handlers and the dialog. Do not change when coins are paid.
- Check: `npm test` runs `TimerPanel.test.ts`: study phase has no `class="presets"` and no `role="listbox"`; idle has both; break choice has the break wheel and no presets; `data-phase` and `data-paused` values; the three status words; both hint texts; button labels. Existing timer tests pass unchanged. `npm run build` passes.

**T7. Home bar, reward in flow and editor button** (R2, R3, R4, R7, R8, R9)
- Agent: frontend
- Depends on: T6
- Files: `src/pages/HomeParts.tsx`, `src/pages/HomeParts.test.ts`, `src/pages/Home.tsx`, `src/pages/Home.test.ts`, `src/room/RoomEditor.tsx`, `src/room/RoomEditor.test.ts`
- Do: Write the tests first (A6, A7, and the RoomEditor text and button). Create `HomeParts.tsx` with no hooks: `showTimerPill(phase)`, `isFirstVisit(game)` (`exp === 0`), `HeroBar`, `HeroStatus` (timer pill when shown, `CoinPill`, a `coin-pop` "+N" only while a gift reaction exists) and `WebcamSlot` (the line "Optional. Video stays on this device." in `.small.muted`, then its children). Edit `Home.tsx`: `<main id="main" className="home">`; one visually hidden `<h1>` "Your slime's room"; replace `.hero__top` and `.hero__bottom` with `.hero__bar`; move the reward `<p className="room-reward" role="status">` into `.hero__timer` above the panel with the same text as today; render `WebcamSlot` around `WebcamPanel` after the panel or editor; pass `firstVisit` to `TimerPanel`; pass `onDone` to `RoomEditor`. Edit `RoomEditor.tsx`: the `onDone` prop, a primary "Finish editing" button as the last child, and the two selected-item texts of R8.2. Do not edit `WebcamPanel.tsx` or `TimerPanel.tsx`.
- Check: `npm test` runs the new tests: `showTimerPill` for every phase; idle markup has no `role="timer"`; "0 coins" and "130 coins"; `coin-pop` only with a gift; `Home.tsx` text has one `<h1`, `id="main"`, `RoomCanvas` before `TimerPanel` before `WebcamSlot`, and no `hero__top` or `hero__bottom`; the editor renders the last button and both texts. `npm run build` passes.

**T8. Webcam setup box and copy** (R9, R10)
- Agent: frontend
- Depends on: T3
- Files: `src/room/WebcamPanel.tsx`, `src/room/WebcamPanel.test.ts`
- Do: Write `WebcamPanel.test.ts` first (A12): render with `open` true. Then change markup, focus, Escape and copy only. The box becomes `<Panel role="group" aria-labelledby>` with an `<h3>` "Use your camera to check focus?", a `<ul className="webcam__list">` with the three bullets of R9.3, and the buttons "Allow camera" and "Start without webcam". Move focus to "Allow camera" when the box opens, and close it on Escape with focus back on "Set up webcam" (use refs and `onOpenChange(false)`). While asking, the allow button reads "Waiting for your browser…" and is disabled. After an error, show `<div className="notice notice--error" role="alert">` with the text of R9.6 and the allow button reads "Try again". Use the loading and failed texts of R9.7. Do not touch the `request` counter, `stop`, the timer cleanup, the unmount cleanup, `allow` or `turnOff` logic, or any prop.
- Check: `npm test` runs `WebcamPanel.test.ts`: the three bullets, both buttons, `role="group"`, no `role="dialog"`, no `role="alert"` before an error; a source text test finds the texts for asking, error, loading and failed, `Escape`, `request.current++` and the cleanup effects still present. Focus and Escape are left to U7. `npm run build` passes.

**T9. Shop detail logic and page** (R3, R11, R12, R13)
- Agent: frontend
- Depends on: T4
- Files: `src/pages/shopDetail.ts`, `src/pages/shopDetail.test.ts`, `src/pages/Shop.tsx`, `src/pages/Shop.test.ts`
- Do: Write the tests first (A9, A10). Create `shopDetail.ts`, pure: `shopDetail({ state, kind, isAccessory, price })` returning `{ text, showCoin }` with the owned texts of R13.2 and R13.3 and today's text for items not owned (R13.4); `buyLabel(state, price, coins, isAccessory, level)` as in R12.3; `pickSelected(items, id)` returning the item with that id, else the first item, else null. Edit `Shop.tsx`: `<main id="main" className="page page--shop">`; `.shop__head` with the `<h1>` and `CoinPill` first and the tabs after; a `.notice` for an empty sub-category and for 0 coins (R12.1, R12.2) with "Start studying" calling an optional `onNavigate` prop, shown only when the prop is given (T10 passes it); `sidebar--long` with a native `<select>` plus the button list when the tab has more than 4 sub-categories, else `sidebar--short`; use `shopDetail` and `buyLabel`; never read `selected` when it is null. Keep the Buy, Wear and Take off rules and the dev button. Render `Shop` in the test with a store of `defaultSave()` and a no-op dispatch.
- Check: `npm test` runs the tests: owned text for each kind with no price or "coins" (property test over kinds), `buyLabel` for every state with the exact difference (property test), `pickSelected([], '')` is null, `Shop` markup with 0 coins has the notice and with 130 coins does not, an empty sub-category renders without throwing, the Room tab has a select and the Clothes tab has none. If `Shop` cannot be imported in node, test the notice texts through `shopDetail.ts` instead and say so in the final report. `npm run build` passes.

**T10. Account panel disclosure, skip link and page titles** (R14, R15, R16, R17, R18)
- Agent: frontend
- Depends on: U11, T5, T9
- Files: `src/components/AccountPanel.tsx`, `src/components/AccountPanel.test.ts`, `src/components/NavBar.tsx`, `src/components/NavBar.test.ts`, `src/App.tsx`
- Do: First re-read `AccountPanel.tsx`, `ConflictChoice.tsx`, `AccountPanel.test.ts`, `App.tsx` and `useCloud.ts` as they are now, because other agents changed them. Keep all behaviour, props, statuses, texts, choices (conflict, owner, logout, delete), and every test. Do not edit `ConflictChoice.tsx`, `useCloud.ts` or any file other runs added. Write the new tests first (A11, A13), then change `AccountPanel.tsx`: wrap the panel in `<details>` with `<summary className="account__summary">` holding the `<h2>` and `<span className="account__badge">` (badge words of R15.2); keep the existing content inside, in this order: lead, fine print, sign-in form or signed-in line, every choice and question, the status line last; split the note into the lead and fine print of R16.1 and keep any sentence other runs added in the fine print. Keep the `open` state in `useState`, set from whether attention is needed on first render, with an `onToggle` handler, and an effect that sets it to true when the attention flag changes from false to true (status `error`, `invalid`, `conflict`, `ask-owner`, or any waiting conflict, owner, logout or delete question the file has). It must not reopen while the flag stays true. In `NavBar.tsx` add the skip link before the `<header>` and export a pure `pageTitle(page)`. In `App.tsx` wrap `AccountPanel` in `<footer className="foot">`, pass `onNavigate={setPage}` to `Shop`, and set `document.title` from `pageTitle` in an effect.
- Check: `npm test` runs the tests: the details element, the badge for every status, `open` present for each of the four statuses and for a conflict and an owner question and absent for the others, the note and fine print before the first `<button`, `<input` and `<form`, one `role="status"` after the last button, the offline disabled field and button, skip link first with `href="#main"`, one `aria-current="page"`, `pageTitle('home')` is "Study Slime" and `pageTitle('shop')` is "Shop · Study Slime". All earlier `AccountPanel.test.ts` cases still pass. Reopen-by-hand is left to U8. `npm run build` passes.

**T11. Coverage review of every requirement** (R1 to R22)
- Agent: tester
- Depends on: T1, T2, T3, T4, T5, T6, T7, T8, T9, T10
- Files: `.kiro/workflow-output/ui-redesign-coverage.md`, and new `src/**/*.test.ts` files only for gaps found
- Do: Read `requirements.md` and every test added by T1 to T10. For each requirement R1 to R22 and each sub-requirement, write one line in the report: the test that covers it, or the user step (U1 to U10) that covers it, or "gap". Add tests for gaps that node can check. Never delete, skip or weaken a test. Check the diffs for R10.1 (camera logic unchanged), R21.1 (files not to edit) and R21.2 (no new font, package, image, colour or token). List what could not be tested: focus and Escape in the webcam box, the skip link target, reopening the details by hand, and how anything looks.
- Check: the report has a line for every requirement and no unexplained gap. `npm test` and `npm run build` pass. End with PASS or FAIL and the reason.
