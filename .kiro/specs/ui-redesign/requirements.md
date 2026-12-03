# UI redesign: requirements

Turns `design.md` (sections 2 to 7) into testable requirements. It replaces `ui-polish`, which will be deleted, so the owned-item texts of its R8.2 and R8.3 are copied into R13. The account-panel rules of `cloud-save/requirements.md` (R14, R15 and the conflict, logout and delete choices) are kept in R15 to R19.

No code, steering file or `design.md` was changed to write this.

## Open questions

This run could not ask. Each question has the choice that changes least, and the spec uses it.

1. **A button label without a verb.** Steering `design.md` says button labels start with a verb. The design copy "Need 15 more coins" for an unaffordable item does not. Used: "Earn 15 more coins". The existing label "Owned" has the same problem and is left as it is (disabled button, today's text). Alternative: the owner relaxes the rule for disabled buttons.
2. **Timer digits outside the readout.** Steering says all timer numbers use Atkinson Hyperlegible (readout, hero timer pill, minutes wheel). `design.md` changes only the 64px readout. Used: only the readout changes. The pill (`.timer-pill`) and the wheel items (`.wheel__item`) stay in Pixelify Sans, as today. Alternative: add those two rules to T3.
3. **The sync status is not announced while the account panel is closed.** The `role="status"` line sits inside the closed `<details>`, and browsers do not announce hidden content. Used: keep one `role="status"` line as today, show the status word in the closed summary, and open the panel by itself for every state that needs a decision (R15.3). Alternative: put `role="status"` on the summary badge, which changes the cloud-save R14 test that expects one status line, last in the panel.
4. **Text other runs add to the account panel.** Other agents are changing `AccountPanel.tsx` (logout and delete questions, possibly a sentence about deleting the online save). Used: any sentence they add to the privacy note goes into the fine print, and their controls and questions go inside the opened details, between the sign-in form and the status line. T10 re-reads the file to see what exists.
5. **Where the running status word goes.** The sketch in `design.md` puts it above the readout. The table says the order is title, readout, presets. Used: the sketch (title, status word, readout). Tests check that the word exists, not where it is.
6. **Sizes off the 8-step spacing scale.** `design.md` uses a 56px nav height and `scroll-margin-bottom: 120px`. Steering lists the spacing scale as 8, 16, 24, 32, 48, 72. Used: as written, because they are a height and an offset, not gaps.
7. **Focus and Escape cannot be tested in node.** Focus moving to "Allow camera", Escape returning focus to "Set up webcam", and the skip link target are checked in the browser (U7, U6). The node tests check the markup and the source text.

## Steering conflicts

- Question 1: button labels need a verb. The spec follows the steering rule.
- Question 2: timer digits in the pill and the wheel already break the Atkinson rule. Not changed here.
- `product.md`: Demo Mode and Gentle mode (MUST) have no UI yet, and the redesign adds none. The desktop pop-out controls (LATER) already exist and are kept untouched. The redesign starts no new item from a tier.
- No conflict found with colour meaning, motion, privacy or the CSS rules. The design adds no font, package, image, colour or token.

## Requirements

Each requirement names how it is checked. A1 to A13 and B1 to B10 are the checks in `design.md` section 7. Browser checks B1 to B10 are user steps U1 to U10 in `tasks.md`.

**R1. One page column.**
- R1.1 `.nav__inner`, `.home`, `.page` and `.foot` have `max-width: var(--page-width)`, are centred, and use the same horizontal padding: 16px below 768px, 24px from 768px. Check: A3.
- R1.2 `.foot:empty` is `display: none`. Check: CSS text test.
- R1.3 The Home and Shop `<main>` elements have `id="main"`. Home also has class `home`. Check: A7, A10.
- R1.4 At 1280px the left and right edges of the hero equal those of the nav content. Check: U1.

**R2. Home first screen.**
- R2.1 `.hero` has no `100vh`, `100svh` or `min-height`. `.hero__top` and `.hero__bottom` do not appear in `pages.css` or `Home.tsx`. Check: A2.
- R2.2 In `Home.tsx` the source order is `RoomCanvas`, then `TimerPanel` (or `RoomEditor` while editing), then `WebcamSlot`. Check: A7.
- R2.3 Home has exactly one `<h1>`, visually hidden, with the text "Your slime's room". Check: A7.
- R2.4 At 375x812, idle, after a fresh load, the Start session button is fully inside the first 812px without scrolling. Check: B1 (U1).
- R2.5 `.room-fit` is a `--night` tile below 1024px: height 208px under 512px, and from 512px to 1023px `aspect-ratio: 256 / 192` with `max-height: 400px`. From 1024px the hero has two columns (left 360px to 480px, room on the right, min-height 480px) and the bar spans both. Check: CSS text test.

**R3. Hero bar and coin balance.**
- R3.1 `.hero__bar` holds `.hero__actions` (desktop controls and the Edit room button) and `.hero__status` (timer pill when shown, then the coin pill). No bar piece is `position: absolute`. Check: A2, A6.
- R3.2 The coin pill on Home shows `game.coins`: "0 coins" with 0 and "130 coins" with 130. Check: A6.
- R3.3 On Shop the `<h1>` and the coin pill share the first row, and the tabs sit on their own row below. Check: A10 and the `.shop__head` CSS text test.

**R4. Timer pill only while something runs.**
- R4.1 `showTimerPill('idle')` is false. It is true for `'study'` and `'break'`, paused or not. Check: A6.
- R4.2 Idle Home markup has no `role="timer"`. While running it has one with `aria-label` "Timer mm:ss, studying" (or "paused", "on a break"), as today. Check: A6.

**R5. Timer panel shows only what can be used.**
- R5.1 Idle, not in break choice: the panel shows the presets 25 / 5 and 55 / 15, Custom, the "Study minutes" wheel and "Start session". Check: A8.
- R5.2 While a session or break exists (study or break phase, paused or not): no `.presets`, no Custom, no `role="listbox"`. The panel shows the status word (Studying, Paused or Break), the readout, and two buttons side by side: "Pause session" or "Resume session" and "Stop session", or "Pause break" or "Resume break" and "Stop break". Check: A8.
- R5.3 Break choice (idle with `breakPending`): no presets and no Custom. The panel shows the "Break minutes" wheel, "Start break", "Skip break" and the text "Session done. Choose your break time." Check: A8.
- R5.4 `.timer` has `data-phase` set to the phase, and `data-paused` set only while paused. Check: A8.
- R5.5 The idle hint reads "Pick a preset or scroll the minutes." When `exp === 0` it reads "Study for a set time to earn coins. Spend them in the Shop on things for your slime." Check: A8.
- R5.6 The stop dialog keeps its copy ("Stop session?", "Keep studying", "Stop without coins"), its focus handling and Escape meaning "keep studying". Check: existing behaviour kept, A8 markup.
- R5.7 Timer rules, `useTimer`, `src/core/timer.ts` and the moment coins are paid do not change. Check: no edits to those files, existing tests pass.

**R6. Timer look.**
- R6.1 `.timer__readout` is 64px in `var(--font-body)` with `font-variant-numeric: tabular-nums`. `.timer[data-paused] .timer__readout` is `--bone-dim`. Check: CSS text test.
- R6.2 `.timer__side` is a grid of 144px and 1fr. From 600px to 1023px the timer panel is two columns with the side column separated by a left border. Check: CSS text test.
- R6.3 `.timer[data-phase='study'] .timer__start` and `.timer[data-phase='break'] .timer__start` have two equal columns. Check: CSS text test.
- R6.4 `.wheel` has a `--lamp` border on `:hover` and `:focus-within`. `.wheel__band::after` shows the unit "min" in `--bone-dim`, 14px. Check: CSS text test.

**R7. Reward in the page flow.**
- R7.1 After a finished session, `Home.tsx` renders the reward line inside `.hero__timer`, above the panel, with `role="status"` and class `room-reward`. Text: "Session done! +12 coins. You unlocked: Bow." With one coin it says "coin". When no accessory is left it says "You have every accessory." Check: A7 (source) and the `.room-reward` CSS text test.
- R7.2 `.room-reward` is `position: static` and keeps the 3px `--slime` border and the hard shadow. Check: CSS text test.
- R7.3 While the reaction is `gifting`, `HeroStatus` shows `<span class="coin-pop">+N</span>` beside the coin pill. At other times it does not. Check: A6.

**R8. Room editor.**
- R8.1 `RoomEditor` takes an `onDone` prop. Its last child is a primary button "Finish editing" that calls it. The bar keeps the "Finish editing" toggle. Check: RoomEditor markup test.
- R8.2 The selected-item text reads "Select an item in the room, or pick one below." with nothing selected, and "Drag it, or use the arrow keys. Use the buttons above it to put away, place or rotate." with an item selected. Check: RoomEditor markup test.
- R8.3 Below 1024px `.room-editor` has no `max-height` and no inner scroll. From 1024px it has `max-height: 560px` and `overflow-y: auto`. Check: CSS text test.

**R9. Webcam setup and live view.**
- R9.1 `WebcamSlot` shows "Optional. Video stays on this device." in `.small.muted` above the webcam control, and sits after the timer panel (or the editor). Check: A6, A7.
- R9.2 The opened setup box is in the page flow (`.webcam__panel` is not `position: absolute`). It has `role="group"` with `aria-labelledby` and no `role="dialog"`. Check: A12 and the CSS text test.
- R9.3 The opened box has the heading "Use your camera to check focus?" and three bullets: "Video is checked on this device only.", "Nothing is recorded, saved or sent.", "Only a label like "Focused" is used, and it is never kept." It has the buttons "Allow camera" and "Start without webcam". Check: A12.
- R9.4 When the box opens, focus moves to "Allow camera". Escape closes the box and returns focus to "Set up webcam". Check: U7 (not testable in node).
- R9.5 While the browser prompt is open, the allow button reads "Waiting for your browser…" and is disabled. Check: source text test.
- R9.6 After the camera is blocked or missing, an element with `role="alert"` and classes `notice notice--error` says "Camera blocked or not found. Allow it in your browser settings, or study without it." The allow button reads "Try again". "Start without webcam" is still offered. Check: source text test and U7.
- R9.7 While the focus model loads the live view says "Loading focus check…". When it fails it says "Focus check could not load. Studying still works. If you are offline, reconnect and turn the camera off and on." Check: source text test.
- R9.8 `.webcam__live` stays 224px wide with a status word. Check: CSS text test.

**R10. Webcam privacy and camera logic stay as they are.**
- R10.1 In `WebcamPanel.tsx` only markup, focus, Escape and copy change. The `request` counter, `stop`, the stream cleanup when the timer ends, the unmount cleanup, `allow` and `turnOff` keep their behaviour. Check: review of the diff (T11).
- R10.2 The explanation (R9.3) is shown before the browser asks for permission. "Start without webcam" is offered in every state of the box. Nothing is stored, uploaded or sent. Check: A12, review.

**R11. Shop layout.**
- R11.1 At 767px and below, a tab with more than 4 sub-categories (Room) renders one native `<select>` (48px) in `.sidebar--long` and hides its button list. A tab with 4 or fewer (Clothes) renders the buttons in `.sidebar--short` and no select. From 768px the list shows at 220px and the select is hidden. Check: A10 and the CSS text test.
- R11.2 `.grid` has `minmax(144px, 1fr)` columns below 768px and `minmax(176px, 1fr)` from 768px. Each `.grid > li` has `scroll-margin-bottom: 120px`. Check: A4.
- R11.3 `.buybar` below 768px is `position: sticky; bottom: 0`, does not wrap, and has padding of 16px or less. From 768px it stays sticky at 16px. `.page--shop` has 72px bottom padding. Check: A4.
- R11.4 The selected card keeps its `--lamp` border. Check: existing `ItemCard` behaviour, U4.

**R12. Shop states.**
- R12.1 `pickSelected([], '')` returns null, and `Shop` renders an empty sub-category without throwing. It shows a `.notice` with "Nothing here yet. Try another category." Check: A9, A10.
- R12.2 With 0 coins, a `.notice` above the grid says "You have 0 coins. Finish a study session to earn some." and offers the button "Start studying", which calls `onNavigate('home')`. With more than 0 coins the notice is absent. Check: A10, U5.
- R12.3 `buyLabel` returns: "Buy for N coins" for an affordable item; "Earn M more coins" when the item costs more than the balance, where M is the price minus the balance (see Open question 1); "Study to unlock" for a locked accessory, with the card line "Study reward"; "Needs level L" for a level-locked item; "Owned" for an owned item. Check: A9. Property: for any price above the balance, the label contains the exact difference.
- R12.4 The Buy, Wear and Take off buttons keep their rules (disabled states, which button shows). Check: A10.

**R13. Owned items show ownership, not price** (copied from `ui-polish` R8.2 and R8.3).
- R13.1 For an owned item the detail line does not contain the price or the word "coins", and does not show the coin icon. It starts with "Owned." Check: A9. Property: no owned detail text contains "coins".
- R13.2 Texts: wall "Owned. Covers your walls."; floor "Owned. Covers your floor."; rug "Owned. Goes on your floor."; addon "Owned. Goes on a table top."; other furniture "Owned. Goes in your room."; accessory "Owned. Your slime wears it." Check: A9.
- R13.3 Owned furniture, rugs and add-ons add " Add it with Edit room on Home." Walls and floors do not. Check: A9.
- R13.4 Items not owned show the price and where the item goes, as today ("25 coins, goes in your room"). Locked accessories show "A reward for finishing a study session" instead of a price. Check: A9.

**R14. Navigation and page titles.**
- R14.1 `NavBar` renders `<a class="skip-link" href="#main">Skip to main content</a>` before the `<header>`. Check: A13.
- R14.2 Exactly one nav link has `aria-current="page"`. Its CSS adds `background: var(--wall-light)` to the underline. Check: A13 and the CSS text test.
- R14.3 `.skip-link` is off screen (`top: -72px`) and at `top: 8px` on `:focus`, 48px high, `--lamp` background, with no transition. Check: CSS text test, U6.
- R14.4 `document.title` is "Study Slime" on Home and "Shop · Study Slime" on Shop. The title comes from an exported pure function in `NavBar.tsx`. Check: unit test of that function.
- R14.5 `.nav__inner` is 56px high below 768px and 64px from 768px. `.nav__brand` is 16px below 480px and 24px above. Check: CSS text test.

**R15. Account panel: shape and opening** (keeps cloud-save R14 intent: the panel never blocks play).
- R15.1 `AccountPanel` renders a `<details>` with a `<summary class="account__summary">` holding the `<h2 class="account__title">Online save</h2>` and `<span class="account__badge">`. It is closed by default. Check: A11.
- R15.2 The badge says: "Not signed in" (signed-out), "Checking…" (checking), "Saved online" (synced), "Offline" (offline, or signed out with the browser offline), "Needs attention" (error, invalid, conflict, ask-owner). Check: A11.
- R15.3 The `<details>` is open when it first renders, and opens by itself when the state changes into one of: status `error`, `invalid`, `conflict` or `ask-owner`; a conflict or owner question waiting for the player; a logout question; a delete question. While the state stays the same, the player can still open and close it by hand, and the panel does not reopen. Check: A11 (open attribute in the markup for each case, absent otherwise) and U8.
- R15.4 The panel renders nothing when the status is `off`. It sits in the same column as the page, at most 70ch wide, in `<footer class="foot">` in `App.tsx`, on Home and Shop. Check: A11, CSS text test.
- R15.5 The behaviour, props and statuses of `AccountPanel`, `useCloud` and `App` that exist when T10 starts are kept. Check: the existing `AccountPanel.test.ts` cases still pass, updated only where the markup changes.

**R16. Privacy note before any sign-in control** (cloud-save R14).
- R16.1 Inside the details, the note comes before every `<button>`, `<input>` and `<form>`. It is split in two: a lead (`.account__note`, 16px) "Optional. Keep a copy of your progress online and use it on other devices." and a fine print (`.account__fine`, 14px, `--bone-dim`) "We store your progress and your sign-in email. We never send or save anything from your camera." Check: A11.
- R16.2 Together they say what is uploaded (game progress), what is not (anything from the camera), and what personal data is stored (the sign-in email). Any extra sentence that exists in the note when T10 starts is kept in the fine print (Open question 4). Check: A11.
- R16.3 The player can ignore the panel and keep playing as a guest. Check: the panel is closed by default and no other control depends on it.

**R17. Status and offline** (cloud-save R14 and R15).
- R17.1 The panel has exactly one element with `role="status"`, after every button in the panel. Its text for each status is unchanged: signed-out "Not signed in. Your progress is saved on this device."; checking "Checking your online save…"; synced "Saved online"; offline "You are offline. Your progress is saved on this device."; error "We could not reach your online save. Your progress on this device is safe."; invalid "We could not read your online save. Your progress on this device is safe."; conflict "Your online save and this device differ. Nothing was changed."; ask-owner "This device has progress from another account." A one-off sign-in message still shows there only while signed out. Check: A11.
- R17.2 The status is words first. Each modifier has a full 3px border, not a left bar: synced `--slime`; offline dashed `--bone-dim`; error and invalid `--ember`; conflict and ask-owner `--ember` border with `--bone` bold text. Check: A5.
- R17.3 When the browser is offline, the email field and the "Send sign-in link" button are disabled and `aria-describedby="account-status"` points to the reason. Nothing else in the app changes. Check: A11.

**R18. Choices in the account panel** (cloud-save D1, D2, D4, R16, R17; they stay as built).
- R18.1 Conflict: the two saves show side by side (coins, level, last change), one secondary button each ("Use this device's save", "Use online save"), neither primary, with the note that the save not picked is kept as a backup on this device. When the device progress came from another account, the panel says so. Check: existing `AccountPanel.test.ts` cases.
- R18.2 Another account's progress: "Use this device's progress" first, then "Start fresh". Check: existing test.
- R18.3 Logout and delete questions that exist when T10 starts keep their wording, order (the safe choice first), confirmation and results. Logout asks "Keep progress on this device" or "Clear this device" and says when the last change is not online yet. Delete uses a verb label, asks for confirmation in a second row, signs out after it succeeds, and leaves the player signed in with a message that nothing was deleted when it fails. Check: the tests of those other runs still pass.
- R18.4 Every choice sits between the sign-in or signed-in line and the status line, inside the details. Check: A11.

**R19. Account styles.**
- R19.1 `account.css` defines `.account__summary` (flex row, 48px min height, no list marker, `::-webkit-details-marker` hidden), `.account__badge` (14px, `--bone-dim`), `.account__fine`, and keeps every class that `account.test.ts` lists. Check: A5 and `account.test.ts`.
- R19.2 `.account__status*` has no `border-left`. Check: A5.
- R19.3 Under 480px the choices stack and the account buttons fill the row, as today. Check: `account.test.ts`.

**R20. Design-system guards.**
- R20.1 In `base.css`, `components.css`, `pages.css` and `account.css`: no `!important`, no `gradient`, no `blur(`, no raw hex or `rgb`/`hsl` colour, no `font-size` below 14px, every `border-radius` is 0, and `opacity` appears only in the existing `.card--locked .card__sprite` rule. Check: A1.
- R20.2 New CSS adds no animation, `@keyframes` or transition, and does not set `outline`. Every var(--name) it uses exists in `tokens.css`. Check: CSS text tests.
- R20.3 New interactive elements are 44px or more (buttons and the select 48px). Check: CSS text tests.
- R20.4 Reduced motion: no new movement. The existing `.coin-pop` and hover rules in `motion.css` already apply. Check: U9.

**R21. What does not change.**
- R21.1 Not edited: `src/core`, `src/cloud`, `src/pages/useGame.ts`, `useTimer.ts`, `useSessionReward.ts`, `useCloud.ts`, `tokens.css`, `motion.css`, steering files, and the room and slime art and `RoomCanvas`. Check: review of the diff (T11).
- R21.2 No new font, package, image, colour or token. `docs/ASSETS.md` needs no entry. Check: T11.
- R21.3 The save format, coins, EXP, the confirm dialog, "Start without webcam", whole-number room scaling and 128px shop icons are unchanged. Check: existing tests pass.

**R22. Browser checks.** Done by the user at 375x812, 768x1024 and 1280x800. They are U1 to U10 in `tasks.md` (B1 to B10 of `design.md`). No task depends on them.

## Out of scope

- Demo Mode, Gentle mode, locked items, export and import of pets, and any change to the desktop pop-out. The pop-out controls stay as they are in `.hero__actions`.
- Changing timer rules, coins, EXP, the save format, camera logic or sync logic.
- A new font, package, token, colour, image or sound.
- The room art, the slime art, `RoomCanvas` and room scaling.
- Pill and wheel fonts (Open question 2) and any steering change.
- New entrance animations, spinners, shimmer or tours.
- Browser test tooling (jsdom, Playwright). Tests run in node only.
- Running the launcher or viewing the app in a browser. That is the user's part (U1 to U10).
