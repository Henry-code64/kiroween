# Design: UI polish

Follows steering `design.md` (tokens only, no radius, no blur, no gradient, no `!important`, flat selectors, layers `base, components, pages, motion`). All new CSS goes in `src/styles/pages.css` (layer `pages`). No new tokens. No new components outside `src/pages`.

## What exists today (read from code)

- `Home.tsx` returns `<main>` with no width. `.hero` spans the window. `.nav__inner` is `max-width: var(--page-width)` with 24px padding, so the edges differ (R1).
- `Home.tsx` has `.hero__top` (timer pill, desktop buttons, Edit room), the room, `.hero__bottom` (webcam), `.hero__timer` (panel or editor). The pill always renders.
- Below 1024px `.hero` has `min-height: 100svh - 64px` and rows `auto, minmax(196px,1fr), auto, auto`. The webcam row sits between room and timer. At 1024px and up `.hero__top` and `.hero__bottom` are absolutely placed and `.hero__timer` has 96px top and bottom padding to clear them.
- `.timer__side` is a wrapping flex; `.timer__start` is `flex: 1 1 160px; align-content: start`, so the buttons sit at the top beside the 150px wheel (R5).
- `.buybar` is `position: sticky; bottom: 16px` (R7). `.sidebar__list` has `padding-bottom: 4px` and `overflow-x: auto` on narrow screens.
- `Shop.tsx` builds the detail line from `priceText` and `where`, with no owned case (R8).
- Vitest runs `src/**/*.test.ts` only, in node. Component tests use `renderToStaticMarkup(createElement(...))`. CSS tests read the file text, like `src/styles/account.test.ts`.

## Home layout

```
<main class="home">                      one column, 1120px max, 24px side padding, gap 24px
  <section class="hero">                 grid; border var(--border)
    <div class="hero__top">
      <div class="hero__status">         NEW: CoinPill, then timer pill when a session exists
      <div class="hero__actions">        desktop buttons, Edit room (unchanged)
    <RoomCanvas/>                        .room-fit (unchanged)
    <div class="hero__timer">            panel or editor, then the webcam slot
      <TimerPanel/> | <RoomEditor/>
      <div class="webcam-slot">          NEW
        <p class="webcam-slot__hint small muted">Optional. Video stays on this device.</p>
        <WebcamPanel/>
  </section>
  (account panel mounts here, as a sibling, in the other run)
</main>
```

At 1024px and up the grid is unchanged: timer column left (360 to 480px), room right. `.hero__top` stays absolute at the top. `.hero__timer` bottom padding drops to 16px because the webcam slot is now inside it.

Below 1024px: `.hero` rows are `auto auto auto`, no `min-height`. `.hero__top` padding is 16px 16px 0, gap 8px, `flex-wrap: wrap`. Rough height at 375px, idle: nav 64, top bar 64, room 245, panel about 420, so Start session ends near 800px.

## New and changed classes (designer, `pages.css`)

| Class | Rule |
| ----- | ---- |
| `.home` (new) | `display: grid; gap: calc(var(--space) * 3); max-width: var(--page-width); margin: 0 auto; padding: 0 calc(var(--space) * 3) calc(var(--space) * 3);` |
| `.hero` (changed) | `border: var(--border)` instead of `border-bottom`. Below 1024px: no `min-height`, `grid-template-rows: auto auto auto`. |
| `.hero__status` (new) | `display: flex; flex-wrap: wrap; align-items: center; gap: var(--space);` |
| `.hero__top` (changed) | Below 1024px: `flex-wrap: wrap; gap: var(--space); padding: calc(var(--space) * 2) calc(var(--space) * 2) 0`. |
| `.hero__timer` (changed) | `align-content: start; gap: calc(var(--space) * 2)`. Below 1024px padding `calc(var(--space) * 2)`. At 1024px+ bottom padding `calc(var(--space) * 12)` becomes `calc(var(--space) * 2)`; top stays to clear the top bar. |
| `.webcam-slot` (new) | `display: grid; gap: var(--space); justify-items: start;` |
| `.webcam-slot__hint` (new) | `margin: 0;` Colour and size come from `.small.muted` in the markup. |
| `.webcam` (changed) | Remove `margin-left: auto`. |
| `.webcam__panel` (changed) | `position: static;` remove `right`, `bottom`; `width: 100%; max-width: 420px;` keep `display: grid; gap`. Drop `z-index`. |
| `.timer__side` (changed) | `display: grid; grid-template-columns: 144px 1fr; gap: calc(var(--space) * 3); align-items: stretch;` At 480px and below, gap `calc(var(--space) * 2)`. |
| `.timer__start` (changed) | `display: grid; grid-template-rows: 1fr; grid-auto-rows: 48px; gap: var(--space);` Remove `flex` and `align-content`. The first button stretches to the wheel's height. |
| `.timer` (changed) | At 480px and below, panel padding `calc(var(--space) * 2)`. Use a new rule on `.panel`-free selector only if flat; otherwise put `padding` on `.timer` (pages layer wins over components). |
| `.buybar` (changed) | At 767px and below: `position: static;`. |
| `.sidebar`, `.sidebar__list` (changed) | At 767px and below: `.sidebar { padding: var(--space) }`; `.sidebar__list { padding-bottom: 0; scrollbar-width: thin; }`. |

Do not remove `.hero__bottom` rules yet (Home.tsx uses it until T4). Do not touch `.timer__readout` (R9).

## Components (frontend, `src/pages`)

`src/pages/HomeParts.tsx` (new), no hooks, no browser APIs, safe for `renderToStaticMarkup`:

```ts
export type TimerPhase = 'idle' | 'study' | 'break'
export function showTimerPill(phase: TimerPhase): boolean            // phase !== 'idle'
export function HeroStatus(props: { coins: number; time: string; label: string; phase: TimerPhase }): JSX.Element
// <div className="hero__status"><CoinPill amount={coins}/>{showTimerPill(phase) && <div className="timer-pill" role="timer" aria-label={`Timer ${time}, ${label}`}>...same inner markup as today...</div>}</div>
export function WebcamSlot(props: { children: ReactNode }): JSX.Element
// <div className="webcam-slot"><p className="webcam-slot__hint small muted">Optional. Video stays on this device.</p>{children}</div>
```

`TimerPhase` is imported as a type from `core/timer` if it is exported there; otherwise it is `TimerState['phase']`. No copy of the union.

`Home.tsx` changes: `<main className="home">`; replace the pill markup with `<HeroStatus coins={game.coins} time={time} label={label} phase={phase} />` inside `.hero__top`; delete the `.hero__bottom` div; render `<WebcamSlot><WebcamPanel .../></WebcamSlot>` after the panel or editor inside `.hero__timer`. WebcamPanel props are unchanged. The other run edits `Home.tsx` too (account panel), so T4 re-reads the file just before editing and changes only those lines.

`src/pages/shopDetail.ts` (new, pure):

```ts
export interface DetailInput { state: ItemState; price: number; isAccessory: boolean; kind?: string }
export interface Detail { text: string; showCoin: boolean }
export function shopDetail(i: DetailInput): Detail
```

- `owned`: `{ text: "Owned. <Sentence> [Add it with Edit room on Home.]", showCoin: false }`, per R8.2 and R8.3.
- other states: `{ text: "<price text>, <where>" [+ ". Add it with Edit room on Home." never, since only owned adds it], showCoin: !isAccessory }`, the same text as today (`"20 coins, covers your walls"`, `"A reward for finishing a study session, your slime wears it"`).
- `WHERE` moves here from `Shop.tsx`. `ItemState` is imported as a type from `components/ItemCard`.

`Shop.tsx` calls `shopDetail` and renders `{showCoin && <CoinIcon />} {text}` in the `small muted` line. Nothing else changes.

## Tests

- `src/styles/home.test.ts` (designer): reads `pages.css` and `index.css`; checks R1.1, R1.3, R4.1, R4.3, R5.1, R5.2, R6.4.
- `src/styles/shop.test.ts` (designer): R7.2, R7.3.
- `src/pages/homeParts.test.ts` (frontend): R2.1, R2.2, R3.1, R3.2, R6.2, R6.3 (hint markup before a stub child).
- `src/pages/homeSource.test.ts` (frontend): reads `Home.tsx`; R4.2 (source order), no `hero__bottom`, `className="home"`, `HeroStatus` and `WebcamSlot` used.
- `src/pages/shopDetail.test.ts` (frontend): R8 for every kind plus a fast-check property: for any price and kind, an owned detail never contains the price digits as "coins" and `showCoin` is false.
- `src/styles/polish.test.ts` (tester): R9 and R10.1 to R10.4 over `pages.css`. Today `pages.css` has exactly one `transition` (on `.subtab`), no `animation`, no `outline`, no `opacity`; the test allows no more than that.

## Risks

- `pages.css` is edited by two designer tasks, so T2 depends on T1.
- Whole-number room scale leaves slack (Open question 5).
- The sticky bar removal on phones costs a scroll (Open question 4).
