# Design: UI redesign (replaces ui-polish)

**Changed after this was written (2026-12-03).** Sign-in is now a button in the nav that opens a dialog (`src/pages/Account.tsx`, `src/pages/useCloudSave.ts`, styles `.account-form` in `pages.css`). `AccountPanel`, `ConflictChoice`, `useCloud` and `account.css` no longer exist. Every account-panel part below is void: the sketch, the `account.css` rows, the `AccountPanel.tsx` and footer rows, the account copy and states, A5, A11 and the account half of B8. Use R15 to R19 in `requirements.md` instead. The minutes wheel and the timer pill also use Atkinson Hyperlegible (R6.5).

Follows steering `design.md` (tokens only, no radius, blur, gradient or `!important`, flat selectors, layers `base, components, pages, motion`). No new fonts, packages, images, colours or tokens. Breakpoints are plain px: 480, 768, 1024.

**Method notes.** The launcher was not run (asked not to). I read steering `product.md` and `design.md` as PRODUCT.md and DESIGN.md, and the reference files `critique.md`, `critique-rubric.md`, `operate.md`, `layout.md`, `typeset.md`, `onboard.md`, `distill.md`, `craft-floor.md`. All loaded; skills `impeccable`, `frontend-design`, `ui-ux-pro-max`, `ux-copy` loaded (their search scripts were not run: no shell this run). Nothing was viewed in a browser by me; the 1280x800 and 375x812 findings come from the owner. No build was run (no code or CSS changed). Mode: Operate, so familiar patterns and precision over expression. Home.tsx today has none of the ui-polish changes (no `.home`, no `HeroStatus`), so ui-polish is dropped. Kept from it: `.home` column, in-flow webcam slot, wheel/button grid, `shopDetail.ts` owned text.

## 1. Critique (worst first)

1. **Start is buried on a phone.** `Home.tsx`, `pages.css` `.hero` (`min-height: 100svh`, webcam row between room and timer). The player scrolls past a room and a webcam button before they can begin. They feel lost on the first screen.
2. **The timer shows dead controls while you focus.** `TimerPanel.tsx` keeps presets, a disabled wheel and Custom during a session, and shows the time 3 times when idle (pill, readout, wheel). The one number that matters competes with three controls you cannot use.
3. **The payoff is hidden.** `Home.tsx` has no coins and `.room-reward` is absolutely placed over the canvas, so at 375px it wraps over the slime. No `<h1>` on Home. The reward moment is the weakest screen.
4. **The account panel is bolted on.** `App.tsx` renders it after `<main>`, outside any width wrapper (edges differ from the nav). `AccountPanel.tsx` shows a four-sentence note before the form. `account.css` marks status with a one-side bar. It reads as a login wall after the game.
5. **Webcam asks without a reason.** `WebcamPanel.tsx` / `.webcam__panel`: a floating "Set up webcam" button, an absolute popup with no focus handling or Escape, and error copy that names no next step.
6. **Shop fights the phone and 0 coins.** `Shop.tsx`: 11 category buttons; the detail bar is about 190px tall; owned items show a price; "Not enough coins" gives no number; 0 coins gives no direction. An empty sub-category would throw (`selected` is undefined, `selected.id` is read).
7. **Navigation is thin.** `NavBar.tsx`: no skip link; the current page is shown by an underline only; page titles do not change.
8. **The room editor scrolls inside the page.** `.room-editor` has its own `max-height` and scroll. On a phone "Finish editing" sits far above the chips.

## 2. Direction

One task per screen, shown first. Home idle is "pick a time, press Start". While studying, everything except the countdown, Pause and Stop leaves the panel. After a session the reward appears in the page flow, beside the coin balance, instead of over the art. The coin balance is always in the top row, at the right, on Home and Shop. Optional things (webcam, online save) sit after the main task and say in one line why they exist and that nothing leaves the device. The Shop becomes a short list of cards plus one compact action bar; at 0 coins it points back to the timer. Look stays as is: flat bordered panels, hard shadows, lamp only on things you can act on, slime for coins and success, ember for problems.

## 3. Layout by screen

Page column: `max-width: var(--page-width)`, padding 16px (24px from 768px). Nav and page share it, so edges line up. Sketches show order, not exact size.

### Home idle

```
375                              768                            1280
[Study Slime]  [Home][Shop]      nav                            nav (same column as page)
[Edit room]      [ 0 coins]      [Edit room]          [0 coins] [Edit room]               [0 coins]
+----------------------+         +-----------------------+      +------------+-----------+
| room 256x192 (208 h) |         | room 512x384 (<=400h) |      | Study timer|           |
+----------------------+         +-----------------------+      | 25:00      |  room     |
| Study timer          |         | Study timer           |      | [25/5][55/15][Custom]  |  512x384  |
| 25:00                |         | 25:00 | [wheel][Start]|      | [wheel][Start]         |           |
| [25/5][55/15][Custom]|         | presets| min  session |      | hint line  |           |
| [wheel ][ Start    ] |         +-----------------------+      | Webcam slot|           |
| hint line            |         Webcam slot (full width)       +------------+-----------+
| Webcam slot          |         Online save (details)          Online save (details)
| Online save (details)|
```

- 375: nav 56px, bar 64, room 208, panel. Start's bottom edge lands near 735px, inside 812. The hint line moves under the buttons so it does not push Start down.
- 768: room is capped at 400px tall (scale 2). Panel is two columns: readout and presets left, wheel and buttons right.
- 1280: bar spans the hero. Left column 360 to 480px, room right (scale 2). No absolute pieces, so the old 96px padding hack goes.
- First visit (`exp === 0`): hint line reads the first-visit copy (section 4). No tour, no modal.

### Home running, paused, break

```
375 / 768 / 1280 (panel only)
+-- Study timer ---------------+
| Studying                     |   status word, 16px bold (replaces the long hint)
|        24:31                 |   64px readout, --bone; paused: --bone-dim
| [Pause session] [Stop session]|  two columns, 48px
+------------------------------+
Webcam live preview (224px) under it
```

- Presets, wheel and Custom are not rendered while `phase !== 'idle'` (break choice excepted). The wheel re-syncs on mount.
- Timer pill shows in the bar (`phase !== 'idle'`), so it stays visible if the panel is off screen and while the editor is open.
- Paused: status "Paused", primary button "Resume session". Break running: status "Break", buttons "Pause break" / "Stop break".
- Stopping a session keeps the confirm dialog (`.confirm`) as is.

### Session finished and break choice

```
+ Reward (slime border, in flow, role=status) -----+
| Session done. +12 coins. You unlocked: Bow.       |
+---------------------------------------------------+
+ Study timer: "Choose your break" -----------------+
| 05:00   [wheel: Break minutes] [Start break]      |
|                                [Skip break]       |
+---------------------------------------------------+
```

- The reward block sits in `.hero__timer` above the panel (not over the canvas). `.coin-pop` shows "+12" next to the coin pill for the same time as the reaction (800ms, steps; none under reduced motion).
- The slime gift stays in the canvas. The text no longer covers it.

### Room editor (replaces the timer panel)

```
375: [Finish editing]      [0 coins]     1280: left column = editor panel, room right
     room
     Edit room panel (no inner scroll)       Editor scrolls inside the column (max-height = room height)
       selected line / message
       In your room (chips) / Put away / Walls / Floor
       [Finish editing]  (primary, bottom)
```

- "Finish editing" is in the bar and again at the bottom of the panel, so a phone player does not scroll back up.
- Below 1024 `.room-editor` has no `max-height`. At 1024 and up it keeps one.

### Shop

```
375                          768                           1280
Shop            [12 coins]   Shop                [12 coins]   Shop                         [12 coins]
[Room][Clothes]              [Room][Clothes]                   [Room][Clothes]
[Walls            v] select  +------+---------------------+   +------+-----------------------------+
[card][card] 2 columns       |Walls |[card][card]         |   |Walls |[card][card][card][card]     |
[card][card]                 |Floors|[card][card]         |   |...   |                             |
(bar sticks to bottom)       +------+---------------------+   +------+-----------------------------+
[Name  state text][Button]   bar: name 24px, text, button     bar: same, sticky bottom 16px
```

- 375: sub-categories are one native select (48px) when a tab has more than 4 (Room). Clothes has 2, so its buttons stay as a row. Cards are 2 columns (144px min, 128px icon). Bar is one compact row: text left, button right, 8px padding, `position: sticky; bottom: 0`.
- Selected card always keeps its lamp border. Each card has `scroll-margin-bottom: 120px`, so tab focus or scroll never leaves it behind the bar.
- 768 and up: sub-category list at 220px (as today).
- 0 coins: a `.notice` above the grid (section 4) with "Start studying".

### Account panel (Home and Shop, after the main content)

```
+ Online save  (optional)            [Not signed in] v +   closed by default (details)
+------------------------------------------------------+
| Optional. Keep a copy of your progress online ...     |  opened: lead, fine print, form, status
| Email address [__________________] [Send sign-in link]|
| status line (full border, words first)                |
```

- Closed summary is one 48px row: heading left, short status word right. It opens by itself for `error`, `invalid`, `conflict`, `ask-owner` (they need a decision).
- Width: same column as the page, max 70ch. Inputs and buttons stack at 480px and below (existing rule).

### Webcam setup and live view (inside the timer column, after the panel)

```
Idle      : "Optional. Video stays on this device."   [Set up webcam]
Opened    : + Use your camera to check focus? ----------+     (in flow, not a popup)
            | Video is checked on this device only.     |
            | Nothing is recorded, saved or sent.       |
            | Only a label like "Focused" is used, never kept. |
            | [Allow camera] [Start without webcam]     |
Live      : 224px preview, status word, [Turn off camera]
```

### First visit, 0 coins

Home: "0 coins" in the bar, first-visit hint under the buttons, everything else as idle. Shop: the `.notice` points back to Home. Cards show prices, buttons say how many more coins are needed.

## 4. Changes

### Designer (`src/styles` only)

**`base.css`**

| Rule | Change |
| ---- | ------ |
| `.skip-link` (new) | `position: absolute; left: 16px; top: -72px; min-height: 48px; padding: 0 24px; display: inline-flex; align-items: center; background: var(--lamp); color: var(--night); font-weight: 700; z-index: 20`. On `:focus` `top: 8px`. No transition. |
| `.notice` (new) | `display: grid; gap: 8px; padding: 16px; background: var(--night); border: var(--border)`. Modifiers: `.notice--ok` `border-color: var(--slime)`; `.notice--error` `border-color: var(--ember)`. Text stays `--bone`. |

**`components.css`**

| Rule | Change |
| ---- | ------ |
| `.nav__inner` | `padding: 0 16px; height: 56px`; from 768px `padding: 0 24px; height: 64px`. |
| `.nav__link` | `padding: 0 8px` below 768px. `[aria-current='page']` gets `background: var(--wall-light)` besides the underline, so the current page is not shown by a line alone. |
| `.nav__brand` | 16px below 480px (multiple of 8), 24px above. |
| `.card` | Below 768px: `padding: var(--space)`. `.grid` min column 144px below 768px (see pages). |
| `.btn` | No change. |

**`pages.css`** (Home)

| Rule | Change |
| ---- | ------ |
| `.home`, `.page`, `.foot` | One shared selector list: `display: grid; gap: calc(var(--space) * 2); max-width: var(--page-width); margin: 0 auto; padding: 16px 16px calc(var(--space) * 6)`; from 768px side padding 24px and `gap: calc(var(--space) * 3)`. `.foot:empty { display: none }`. Existing `.page` rule is merged. |
| `.hero` | `border: var(--border); box-shadow: var(--shadow)`; remove `min-height` and `border-bottom`. Grid rows `auto auto auto`. From 1024px: `grid-template-columns: minmax(360px, 480px) 1fr; grid-template-rows: auto 1fr`. |
| `.hero__bar` (new, replaces `.hero__top`/`.hero__bottom`) | `display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space); padding: 16px`. From 1024px `grid-column: 1 / -1`. Drop the absolute rules. |
| `.hero__actions` | Left group: Edit room, desktop buttons. `justify-content: flex-start`. |
| `.hero__status` (new) | Right group: `display: flex; flex-wrap: wrap; align-items: center; gap: var(--space)`. Holds timer pill and coin pill; `margin-left: auto`. |
| `.room-fit` | Below 512px `aspect-ratio: auto; height: 208px`. From 512 to 1023px `aspect-ratio: 256 / 192; max-height: 400px`. From 1024px `grid-column: 2; grid-row: 2; min-height: 480px`. `background: var(--night)` so a loading room is a dark tile, never a gap. |
| `.hero__timer` | `display: grid; align-content: start; gap: calc(var(--space) * 2); padding: 16px`. From 1024px `grid-column: 1; grid-row: 2; align-self: start`. Remove the 96px padding. |
| `.timer` | `max-width: none`. From 1024px `max-width: 480px`. At 480px and below padding 16px. |
| `.timer__main` | Order inside it: title, readout, presets. The status line moves to the end of `.timer` in markup. |
| `.timer__side` | `display: grid; grid-template-columns: 144px 1fr; gap: 24px; align-items: stretch`. At 480px and below gap 16px. From 600px to 1023px the panel is `grid-template-columns: 1fr auto`; `.timer__side` loses `border-top`, gains `border-left: var(--border); padding: 0 0 0 24px`. |
| `.timer__start` | `display: grid; grid-auto-rows: 48px; gap: var(--space)`. First button stretches: `grid-template-rows: 1fr` (idle). `.timer[data-phase='study'] .timer__start, .timer[data-phase='break'] .timer__start { grid-template-columns: 1fr 1fr; grid-template-rows: none }` so Pause and Stop sit side by side. |
| `.timer__readout` | 64px, `font-family: var(--font-body)`, `font-variant-numeric: tabular-nums` (Atkinson, per steering; today it is Pixelify). `.timer[data-paused] .timer__readout { color: var(--bone-dim) }`. |
| `.timer__status` (new) | 16px bold `--bone` for the one-word status while running; `.small.muted` hint stays for idle. |
| `.wheel` | `:focus-within` and `:hover` border `var(--lamp)` (it is actionable). `.wheel__band::after { content: 'min'; position: absolute; right: 8px; top: 50%; transform: translateY(-50%); font: 14px/1 var(--font-body); color: var(--bone-dim) }`. The `min` unit is decoration; the listbox keeps its `aria-label`. |
| `.room-reward` | `position: static; transform: none; margin: 0`; keep the 3px slime border and shadow. Sits in `.hero__timer`. |
| `.webcam-slot` (new) | `display: grid; gap: var(--space); justify-items: start`. `.webcam-slot__hint` has no own styles (uses `.small.muted`). |
| `.webcam`, `.webcam__panel` | Remove `margin-left: auto` and `position: absolute`. Panel `width: 100%; max-width: 420px`, in flow. `.webcam__list` (new): `display: grid; gap: 8px; padding-left: 24px; list-style: disc`. |
| `.webcam__live` | Keep. Add a visible status word colour pairing as today. |
| `.room-editor` | `max-height: none` below 1024px. From 1024px `max-height: 560px; overflow-y: auto`. |

**`pages.css`** (Shop)

| Rule | Change |
| ---- | ------ |
| `.shop__head` | Row 1 is `h1` and coin pill, `justify-content: space-between`. Tabs sit on their own row below (`flex-basis: 100%`). |
| `.sidebar__select` (new) | `min-height: 48px; width: 100%; padding: 0 16px; background: var(--wall); color: var(--bone); border: var(--border); font: 700 16px/1.3 var(--font-body)`. Hover border `--lamp`. `display: none` from 768px. |
| `.sidebar--long .sidebar__list` | `display: none` below 768px. `.sidebar--short .sidebar__list` keeps the horizontal strip: `padding-bottom: 0; scrollbar-width: thin`. |
| `.grid` | `minmax(144px, 1fr)` below 768px, `minmax(176px, 1fr)` above. `.grid > li { scroll-margin-bottom: 120px; align-self: start }`. |
| `.buybar` | Below 768px: `position: sticky; bottom: 0; flex-wrap: nowrap; padding: 8px 16px; gap: 8px; margin: 0 -16px`. `.buybar__name` 16px below 768px, 24px above. `.buybar .btn` `flex: none`. From 768px as today (sticky, bottom 16px). |
| `.page--shop` | Bottom padding 72px so the last row clears the bar. |

**`account.css`**

| Rule | Change |
| ---- | ------ |
| `.account` | Add `max-width: 70ch`; summary row: `.account__summary { display: flex; align-items: center; justify-content: space-between; gap: 16px; min-height: 48px; cursor: pointer; list-style: none }`, `::-webkit-details-marker { display: none }`. |
| `.account__badge` (new) | 14px `--bone-dim`, same colours as the status modifiers. |
| `.account__title` | 24px as today. |
| `.account__fine` (new) | `.small.muted` look: 14px `--bone-dim`. `.account__note` stays 16px. |
| `.account__status` | Replace `border-left: 6px` with `border: var(--border)`. `--synced` `border-color: var(--slime)`; `--offline` `border-style: dashed`; `--error` and `--conflict` `border-color: var(--ember)`; conflict text `--bone`, 700 weight. No side bar. `account.test.ts` expectations on `border-left` change with it. |

**`motion.css`** (reduced motion block): add `.coin-pop` (already covered), `.btn` and `.nav__link` hover `transform: none` stays; no new animations are added by this spec. `.sidebar__select` and `.account__summary` have no transitions.

### Frontend (`src` except styles, cloud, assets, slime)

| File | Change |
| ---- | ------ |
| `pages/HomeParts.tsx` (new, no hooks) | `showTimerPill(phase)`; `isFirstVisit(game)` = `game.exp === 0`; `HeroBar` (edit button slot, desktop controls, `HeroStatus`); `HeroStatus` (timer pill when `showTimerPill`, `CoinPill`, optional `.coin-pop`); `WebcamSlot` (hint then children). |
| `pages/Home.tsx` | `<main id="main" className="home">`; add `<h1 className="visually-hidden">Your slime's room</h1>`; replace `.hero__top` and `.hero__bottom` with `.hero__bar`; move the reward `<p>` into `.hero__timer` above the panel; render `WebcamSlot` after panel or editor. Wrap the whole in `.hero`. Pass `firstVisit` to `TimerPanel`. |
| `pages/TimerPanel.tsx` | Add `data-phase={timer.phase}` and `data-paused={timer.paused || undefined}` on `.timer`. Render presets row, Custom and the wheel only when `idle` (or `breakPending`, wheel only). Add `.timer__status` with the status word while running. Move the status `<p>` under `.timer__side`. Keep ids, `listRef`, dialog, button order, handlers. Idle hint uses the copy table. |
| `room/WebcamPanel.tsx` | Heading `<h3>` and `<ul className="webcam__list">`; replace `role="dialog"` with `role="group"` and `aria-labelledby`; focus "Allow camera" when opened; Escape closes and returns focus to "Set up webcam"; asking label; error recovery; offline note. Camera logic, `request` counter and cleanup unchanged. |
| `room/RoomEditor.tsx` | Add `onDone` prop and a primary "Finish editing" button as the last child; shorten the selected-item text. |
| `pages/Shop.tsx` | `shop__head` with `h1` and `CoinPill` on one row; `<main id="main">`; `pickSelected(items, id)` returns null when empty; empty and 0-coin notices; sub-category select (`sidebar--long` when subs > 4, else `sidebar--short`); `buyLabel` and `shopDetail` from `shopDetail.ts`; `onNavigate` prop. |
| `pages/shopDetail.ts` (new, pure) | `shopDetail` as in ui-polish (owned text, `showCoin`), plus `buyLabel(state, price, coins, isAccessory, level)` and `pickSelected`. |
| `components/NavBar.tsx` | Add `<a className="skip-link" href="#main">Skip to main content</a>` before the header. |
| `components/AccountPanel.tsx` | `<details>` with `<summary className="account__summary"><h2 className="account__title">…</h2><span className="account__badge">…</span></summary>`; `open` by default for `error`, `invalid`, `conflict`, `ask-owner`. Split the note into lead and fine print (copy table). Behaviour, props and statuses unchanged. |
| `App.tsx` | Wrap `AccountPanel` in `<footer className="foot">`; pass `onNavigate` to `Shop`; set `document.title` per page (`Study Slime`, `Shop · Study Slime`). |

### Copy (ux-copy)

Buttons start with a verb. Keep the term "session" for study and "break" for rest. No emoji.

| Where | Copy |
| ----- | ---- |
| Idle hint (returning) | Pick a preset or scroll the minutes. |
| Idle hint (first visit) | Study for a set time to earn coins. Spend them in the Shop on things for your slime. |
| Running status | Studying / Paused / Break |
| Break choice status | Session done. Choose your break time. |
| Webcam hint | Optional. Video stays on this device. |
| Webcam heading | Use your camera to check focus? |
| Webcam bullets | Video is checked on this device only. / Nothing is recorded, saved or sent. / Only a label like "Focused" is used, and it is never kept. |
| Webcam asking | Waiting for your browser… (button label while asking) |
| Webcam error | Camera blocked or not found. Allow it in your browser settings, or study without it. Buttons: Try again, Start without webcam. |
| Focus loading / failed | Loading focus check… / Focus check could not load. Studying still works. If you are offline, reconnect and turn the camera off and on. |
| Reward | Session done! +12 coins. You unlocked: Bow. |
| Shop 0 coins | You have 0 coins. Finish a study session to earn some. Button: Start studying |
| Shop empty sub | Nothing here yet. Try another category. |
| Unaffordable button | Need 15 more coins |
| Clothes locked button | Study to unlock (disabled). Card line: Study reward |
| Owned detail | Owned. Covers your walls. (ui-polish R8.2 texts kept) |
| Account lead | Optional. Keep a copy of your progress online and use it on other devices. |
| Account fine print | We store your progress and your sign-in email. We never send or save anything from your camera. |
| Account closed badge | Not signed in / Saved online / Offline / Needs attention |
| Editor selected, none | Select an item in the room, or pick one below. |
| Editor selected | Drag it, or use the arrow keys. Use the buttons above it to put away, place or rotate. |

## 5. States

| State | Where | Treatment |
| ----- | ----- | --------- |
| Loading | Focus model | `.webcam__focus` shows "Loading focus check…" (`role=status`); the Start button is never blocked. |
| Loading | Room and shop art | `.room-fit` is a `--night` tile until the canvas draws; a card without an icon keeps the dashed placeholder. No spinner, no shimmer. |
| Loading | Online save | `checking` status line in the account badge: "Checking…". |
| Error | Camera blocked | Webcam panel `role=alert` with `.notice--error`, Try again and Start without webcam. |
| Error | Model failed | Status line in `.webcam__live`, border `--wall-light`; studying continues. |
| Error | Sync `error`, `invalid` | Account opens by itself, ember border, "Your progress on this device is safe." (as today). |
| Error | Room edit refused | `.room-editor__message` (ember text, `role=status`), unchanged. |
| Empty | Shop sub-category | "Nothing here yet" notice instead of a crash. |
| Empty | 0 coins | Home bar "0 coins". Shop notice with "Start studying". |
| Empty | Editor | "Everything you own is in the room. Buy more in the Shop." (as today). |
| Offline | Whole app | Study, shop and editor work from localStorage; nothing is blocked or announced globally. |
| Offline | Account | Form and button disabled, dashed status, badge "Offline" (as today, with `aria-describedby`). |
| Offline | Focus model | Failed copy above mentions reconnecting. |
| Keyboard | All | Skip link first. Order follows visual order: bar, room, timer, webcam, account. Wheel is a focusable listbox (arrow keys scroll). Escape closes the webcam panel and the stop dialog. Focus returns to the trigger. Selected shop card stays clear of the bar via `scroll-margin`. |
| Reduced motion | All | No hop, intro, wiggle, lunge or stamp drop. `.coin-pop` hidden, the reward block stays. Hover lift off. Colour and border changes stay. |

## 6. Do not change

- Save format, coins, EXP, timer rules, `src/core`, `src/cloud`, `useGame`, `useTimer`, `useSessionReward`, `useCloud`.
- Webcam privacy: no storage, upload or frame use; labels never saved; the stream stops as today. "Start without webcam" stays.
- Tokens, colour meanings, fonts (Pixelify for display, Atkinson for all timer numbers), `border-radius: 0`, 3px borders, 4px hard shadow.
- Room art, slime art, `RoomCanvas`, whole-number room scaling, shop icons, 128px card icons.
- Desktop pop-out controls (LATER tier): keep them in `.hero__actions` as they are. Demo Mode and Gentle mode have no UI yet; this spec adds none.
- Confirm dialog behaviour and copy ("Keep studying", "Stop without coins").

## 7. Acceptance checks

**Node tests (read CSS text or `renderToStaticMarkup`)**

- A1 `pages.css`, `components.css`, `account.css`, `base.css`: no `!important`, no `gradient`, no `blur(`, no new `opacity`, no `font-size` below 14px, no raw hex.
- A2 `.hero` has no `100vh`/`100svh`; `.hero__top` and `.hero__bottom` are gone from CSS and `Home.tsx`.
- A3 `.nav__inner` and `.home` use the same max-width and the same horizontal padding at each breakpoint.
- A4 `.buybar` under 768px is `sticky` and has `padding` ≤ 16px; `.grid > li` has `scroll-margin-bottom`.
- A5 `account.css` has no `border-left` on `.account__status*`.
- A6 `HomeParts`: `showTimerPill('idle')` is false, true for `study` and `break`. Idle markup has no `role="timer"`. With 0 coins the markup contains "0 coins" and, with 130, "130 coins".
- A7 `Home.tsx` source: one `<h1>`, `id="main"`, source order `RoomCanvas`, `TimerPanel`, `WebcamSlot`.
- A8 `TimerPanel` markup: with phase `study` there is no `.presets` and no `role="listbox"`; with `idle` both exist; `data-phase` is set.
- A9 `shopDetail`: owned has no price text or coin; `pickSelected([], '')` returns null; `buyLabel('unaffordable', 25, 10, …)` is "Need 15 more coins"; property: owned never shows "coins".
- A10 `Shop` markup with 0 coins has the notice; with an empty sub-category it renders without throwing.
- A11 `AccountPanel` markup: `<details>` present; open attribute only for `error`, `invalid`, `conflict`, `ask-owner`; the status text for every `SyncStatus` is unchanged.
- A12 `WebcamPanel` markup (opened): the three bullets and both buttons present; no `role="dialog"`.
- A13 `NavBar` markup: skip link first, `aria-current="page"` on one link.

**Browser checks (375x812, 768x1024, 1280x800)**

- B1 Home idle at 375: after a fresh load, the Start session button is fully inside 812px with no scroll. At 1280 hero edges match nav content edges (same x).
- B2 Idle shows the time once as the readout (no pill). Start a session: the pill appears, presets and wheel disappear, Pause and Stop sit side by side.
- B3 Finish a session (shortest custom time, or a test build with a short timer): reward block in flow, coin balance changes, break wheel and Start break and Skip break visible, nothing covers the slime.
- B4 Shop at 375: select the last card; its picture and price stay visible above the bar; the bar is under 100px tall; Room tab shows one select, Clothes tab shows a row of 2 buttons. 2 cards per row.
- B5 Shop with 0 coins: notice with Start studying; the button goes to Home. Owned item shows no price.
- B6 Tab through Home and Shop at every size: skip link first, focus ring on every control, no focus hidden behind the bar, no target under 44px (buttons 48px).
- B7 Webcam: open, press Escape, focus returns to Set up webcam. Block the camera: error with Try again. Allow: preview and status word. Stop the session: the camera turns off.
- B8 Offline (DevTools): Home and Shop still work; Account shows Offline and a disabled form.
- B9 `prefers-reduced-motion: reduce`: no intro, no hover lift, no coin rise; colour changes remain.
- B10 Contrast: status text and badges at least 4.5:1 (spot-check `--ember` on `--night`, `--bone-dim` on `--wall`).

## 8. Build tasks (about 10)

1. designer: `base.css` skip link and `.notice`; `components.css` nav and card changes.
2. designer: `pages.css` Home frame (`.home`, `.hero`, `.hero__bar`, `.room-fit`, `.hero__timer`).
3. designer: `pages.css` timer, wheel, webcam slot, editor.
4. designer: `pages.css` Shop (select, grid, buybar) and `account.css`; CSS tests A1 to A5.
5. frontend: `HomeParts.tsx`, `Home.tsx`, `RoomEditor.tsx` (A6, A7).
6. frontend: `TimerPanel.tsx` (A8).
7. frontend: `WebcamPanel.tsx` (A12).
8. frontend: `shopDetail.ts`, `Shop.tsx` (A9, A10).
9. frontend: `AccountPanel.tsx`, `NavBar.tsx`, `App.tsx` (A11, A13).
10. tester or owner: browser checks B1 to B10 at the three sizes.
