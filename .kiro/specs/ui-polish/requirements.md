# UI polish: Home and Shop

Polish the existing Home and Shop pages. No new features. No change to save data, coins, timer rules, webcam code, steering files, or the account panel files (`src/components/AccountPanel.tsx`, `src/pages/useCloud.ts`, `src/styles/account.css`).

## Open questions

Unanswered because this run is automatic. Each has the least-change choice that the spec uses.

1. **Timer digits are hard to read (25 looks like 2S).** `design.md` in steering requires Pixelify Sans for the 64px timer digits, so this spec does not change the font (R9). The owner chooses one:
   - A. Keep as is. (Used here.)
   - B. Keep Pixelify Sans, add `letter-spacing` and a heavier weight on `.timer__readout`. Needs a bundled `@fontsource` weight, and `docs/ASSETS.md` must list it.
   - C. Show the 64px readout in Atkinson Hyperlegible (`--font-body`). This needs the owner to edit the Type section of steering `design.md` first.
   - D. Keep Pixelify Sans for the pill and wheel, and add a small Atkinson line "25 minutes" under the readout. No steering change.
2. **Where the timer pill shows.** Used here: whenever a session or break exists, including paused (`phase !== 'idle'`). While running, the pill repeats the panel readout, but it stays useful when the panel is below the fold on a phone and while the room editor replaces the panel. Alternative: show it only while the editor is open.
3. **Where the account panel will mount.** Assumed: as a sibling after `.hero`, inside the same `<main className="home">` column. If it goes inside the hero, the other run must adjust `.hero__timer` spacing.
4. **Shop detail panel on phones (R7).** Used here: the panel stops being sticky below 768px and sits under the grid, so it never covers a card. Cost: after tapping a card the player scrolls down to the Buy button. Alternative: keep it sticky and shrink it to one row. It would still cover part of a card.
5. **Room slack at 375px.** The room scales in whole numbers (steering `art-and-ui.md`), so a 327px box gives scale 1 (256x192) and leaves about 35px side and 26px top and bottom empty. This spec removes the other empty space (R4) and leaves this. Alternative: make `RoomCanvas` pick the scale from width only on narrow screens. That edits canvas code, so it is not done here.
6. **Dead CSS.** `.hero__bottom` rules become unused after R6. They stay until a later cleanup.

## Steering conflicts

- Problem 9 conflicts with steering `design.md` (Pixelify Sans for timer digits). Not changed. See Open question 1.
- No other conflict found. The coin pill uses `--slime` (coins), actions keep `--lamp`, and no new entrance animation is added.

## Requirements

**R1. Home column lines up with the nav bar.**
- R1.1 The Home `<main>` has the class `home`. The `.home` rule sets `max-width: var(--page-width)`, centres itself, and uses the same horizontal padding as `.nav__inner` (`calc(var(--space) * 3)`).
- R1.2 At 1280px the left and right edges of the hero box equal the left and right edges of the nav bar content (same x). Browser check U1.
- R1.3 `.home` lays its children out in a single column with a gap, so a second child after `.hero` (account panel) sits under it without overlap.

**R2. Home shows the coin balance.**
- R2.1 Home renders the existing `CoinPill` with `game.coins`, in the hero's top bar, at every width.
- R2.2 With 0 coins the text reads "0 coins". With 130 it reads "130 coins".
- R2.3 The balance stays correct after a session payout (it reads `store.game.coins`, no second copy).

**R3. The timer pill shows only when it adds something.**
- R3.1 `showTimerPill('idle')` is false. It is true for `'study'` and `'break'`, paused or not.
- R3.2 With phase `idle` the Home markup has no element with role `timer`. While a session is running it has one, with `aria-label` "Timer mm:ss, studying" (as today).
- R3.3 The Study timer panel is unchanged and always visible when not editing.

**R4. Start session is reached sooner at 375px.**
- R4.1 Below 1024px `.hero` has no `min-height` tied to the viewport (`100vh` or `100svh`), and its rows size to content.
- R4.2 The webcam control is not between the room and the timer panel. In `Home.tsx` the source order is `RoomCanvas`, then `TimerPanel`, then the webcam slot (R6).
- R4.3 Below 1024px the top bar uses 8px gaps and `calc(var(--space) * 2)` padding or less, and keeps coins and Edit room on one row at 375px when no desktop buttons show.
- R4.4 The room stays visible and above the timer below 1024px. At 1024px and wider the timer is beside the room, as today.
- R4.5 At 375x812, idle, the Start session button is fully visible after scrolling at most one screen height (812px) from the top. Browser check U2. Before the change it is further down.

**R5. Start session lines up with the minutes wheel.**
- R5.1 `.timer__side` is a two-column grid: wheel (144px) and the button column. The button column fills the wheel's height (150px).
- R5.2 The first button in `.timer__start` (Start session, Start break, Pause, Resume) grows to fill the free height. A second button (Skip break, Stop) keeps `min-height: 48px`.
- R5.3 Button labels, order, disabled rules and handlers in `TimerPanel.tsx` do not change (the file is not edited).

**R6. Webcam setup sits by the timer with a hint.**
- R6.1 The webcam control renders inside `.hero__timer`, under the timer panel (or under the room editor while editing), in a `webcam-slot` wrapper.
- R6.2 The slot shows one line above the control: "Optional. Video stays on this device." in `.small.muted`.
- R6.3 The line is present before the explanation dialog opens, and does not replace the dialog's own text. `WebcamPanel.tsx` is not edited. "Start without webcam" is still offered.
- R6.4 `.webcam__panel` is in the normal flow (not `position: absolute`), so it cannot cover the Start button.

**R7. Shop detail panel never covers the selected card.**
- R7.1 Cause (read from `pages.css`): `.buybar` is `position: sticky; bottom: 16px` and comes after the grid in the DOM. At 375px it wraps to about 190px tall and paints over the lower cards, hiding the picture and price of the selected card.
- R7.2 At 767px and below `.buybar` is `position: static`. At 768px and above it stays sticky.
- R7.3 At 767px and below the category strip (`.sidebar`) has no extra bottom space: `.sidebar__list` has no `padding-bottom`, and `.sidebar` padding is 0 or `var(--space)` on all sides. The horizontal scroll bar does not add a gap (`scrollbar-width: thin`).

**R8. Owned items show ownership, not price.**
- R8.1 For an owned item the detail line does not contain the price or "coins", and does not show the coin icon. It starts with "Owned." and then says what the item does.
- R8.2 Texts: wall "Owned. Covers your walls."; floor "Owned. Covers your floor."; rug "Owned. Goes on your floor."; addon "Owned. Goes on a table top."; other furniture "Owned. Goes in your room."; accessory "Owned. Your slime wears it."
- R8.3 Owned furniture, rugs and add-ons add " Add it with Edit room on Home." Walls and floors do not (as today).
- R8.4 Items not owned keep today's text (price plus where it goes; locked accessories keep "A reward for finishing a study session").
- R8.5 The Buy and Wear buttons keep today's labels and rules.

**R9. Timer font is unchanged.**
- R9.1 `--font-display` in `tokens.css` still starts with "Pixelify Sans". `.timer__readout` still uses `var(--font-display)` at 64px.

**R10. Existing guarantees hold.**
- R10.1 No new rule in the new or changed CSS uses `!important`, `border-radius`, gradient, blur, `opacity`, raw colours, or `font-size` below 14px.
- R10.2 Interactive elements keep the global `:focus-visible` outline. New CSS does not set `outline`.
- R10.3 Targets keep at least 44px (buttons 48px). New text uses `--bone` or `--bone-dim`.
- R10.4 New CSS adds no animation or transition. `prefers-reduced-motion` behaviour is unchanged.
- R10.5 Files that must not change: everything under `src/core`, `src/cloud`, `src/room`, `src/desktop`, `src/pages/useGame.ts`, `useTimer.ts`, `useSessionReward.ts`, `TimerPanel.tsx`, the account panel files, and `.kiro/steering`.

## Browser checks (user steps, no task depends on them)

- U1. At 1280x800 on Home, the hero's left and right edges match the nav bar content. The coin pill shows. With no session there is one timer readout (the panel). Start a session: the pill appears.
- U2. At 375x812 on Home, the top bar is one row, the room shows, the Study timer panel starts right under it, and Start session is visible after scrolling at most one screen. The webcam line and button are under the panel.
- U3. At 375x812 on Shop, select the last card in a list. Its picture and price stay visible. The category strip has no empty band under its buttons.
- U4. Tab through Home and Shop at both sizes: focus outline visible everywhere, no element under 44px. Turn on reduced motion: no hops or intro.
- U5. The owner answers Open question 1.

## Out of scope

- Any new feature, page, setting or sound.
- Save format, coins, EXP, timer rules, focus detection, camera permission flow, cloud sync.
- Changing the timer font or any steering file (Open question 1).
- Editing `AccountPanel.tsx`, `useCloud.ts`, `account.css`, or placing the account panel.
- Changing the room's whole-number scaling (Open question 5).
- New components or tokens. Existing `Button`, `Panel`, `Tabs`, `ItemCard`, `NavBar`, `CoinPill` are reused.
- Removing the unused `.hero__bottom` CSS.
- jsdom or browser test tooling.
