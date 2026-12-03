# Angry alert: design

Requirements: `requirements.md` (R1 to R17). The design follows the existing rift pattern: a pure function in `src/core`, a hook in `src/pages`, a CSS rule in `src/styles/motion.css`.

## Flow

```
Home.tsx  mood, studying (already there)
   |  angry = mood === 'angry', studying
   v
useAngryAlert(angry, studying)          src/pages/useAngryAlert.ts   (side effects)
   | every 250 ms and on change: stepAlert(state, { nowMs, angry, studying })
   v
stepAlert                               src/core/angryAlert.ts       (pure)
   | play: true
   +--> shouldShake(play, reducedMotion) --> shaking = true for SHAKE_MS --> Home: data-shake on .home
   +--> playAngryTone()                  src/pages/angrySound.ts      (Web Audio)
```

## Core: `src/core/angryAlert.ts`

```ts
export const ALERT_REPEAT_MS = 10_000
export const SHAKE_MS = 400

export interface AlertState { startedMs: number | null; plays: 0 | 1 | 2 }
export const initialAlertState: AlertState = { startedMs: null, plays: 0 }

export interface AlertInput { nowMs: number; angry: boolean; studying: boolean }

/** Returns the next state and whether to play the alert now. */
export function stepAlert(state: AlertState, input: AlertInput): { state: AlertState; play: boolean }

/** The shake is skipped with reduced motion. The sound is not. */
export function shouldShake(play: boolean, reducedMotion: boolean): boolean
```

Rules for `stepAlert`:

1. `angry && studying` false: return `initialAlertState`, `play: false`. This ends the run (R5, R6) and makes the next run fresh (R4).
2. Active and `plays === 0`: return `{ startedMs: nowMs, plays: 1 }`, `play: true` (R1).
3. Active, `plays === 1` and `nowMs - startedMs >= ALERT_REPEAT_MS`: return `{ startedMs, plays: 2 }`, `play: true` (R2).
4. Otherwise return the same state, `play: false` (R3).

A non-finite `nowMs` is treated as no change: same state, `play: false`.

The state has no timers. The hook supplies `nowMs` from `Date.now()`, so tests pass any numbers.

## Sound: `src/pages/angrySound.ts`

```ts
/** Plays a short two-step tone. Returns a function that stops it. Never throws. */
export function playAngryTone(): () => void
```

- Uses one lazily created `AudioContext` (`globalThis.AudioContext`). If it does not exist, returns a no-op.
- Two square-wave steps, 220 Hz then 165 Hz, 150 ms each, 300 ms total (under 600 ms, R10).
- A `GainNode` at 0.12, with a short linear ramp to 0 over the last 40 ms so it does not click.
- If the context is `suspended`, it calls `resume()`. After the `await`, it starts the tone only if the stop function has not been called (lesson: check the request is still wanted).
- The stop function sets a `stopped` flag, calls `oscillator.stop()` inside try/catch, and disconnects. Calling it twice is safe (R11).
- All errors are caught and ignored (R13).

No file, no package, no `docs/ASSETS.md` entry.

## Hook: `src/pages/useAngryAlert.ts`

```ts
export function useAngryAlert(angry: boolean, studying: boolean): { shaking: boolean }
```

- Holds the `AlertState` in a `useRef`.
- A `useEffect` keyed on `[angry, studying]` runs `stepAlert` at once. While `angry && studying`, a 250 ms `setInterval` keeps calling it, which finds the 10-second repeat. The same interval cadence as `useTimer`.
- On `play`: reads `window.matchMedia('(prefers-reduced-motion: reduce)').matches` as `useRift` does. If `shouldShake`, sets `shaking` true and clears it after `SHAKE_MS`. Calls `playAngryTone()` and keeps the stop function.
- When `angry && studying` becomes false and on unmount: clears the interval, calls the stop function, sets `shaking` false.
- Does not import `DEMO`, `useGame`, `src/cloud` or touch storage (R14, R17).

## Home wiring: `src/pages/Home.tsx`

```tsx
const { shaking } = useAngryAlert(mood === 'angry', studying)
<main id="main" className="home" data-shake={shaking ? '' : undefined}>
```

`mood` is `'angry'` only when no reaction is showing and `studying` is true, so R12 holds. `main.home` is the single element that shakes (R16). The nav bar is outside it.

## Style: `src/styles/motion.css`

```css
/* ---------- Angry alert: the page content shakes once ---------- */
.home[data-shake] {
  animation: angry-shake 400ms steps(8) both;
}

@keyframes angry-shake {
  0%   { transform: translate(0, 0); }
  25%  { transform: translate(-4px, 0); }
  50%  { transform: translate(4px, 0); }
  75%  { transform: translate(-2px, 0); }
  100% { transform: translate(0, 0); }
}
```

- Duration 400 ms, under 500 ms. Largest move 4 px. `steps(8)` timing (R7).
- Only `transform` changes: no opacity, filter or colour (R8).
- In the existing `@media (prefers-reduced-motion: reduce)` block, add `.home[data-shake]` to the `animation: none` group (R9).
- A flat selector (one class plus an attribute), no `!important`. It sits in the `motion` layer, which wins over `pages`.
- A transform on `.home` makes it the containing block for `position: fixed` children while the 400 ms animation runs. R16's CSS test makes sure the rule adds no `position`, `overflow` or `pointer-events`.

UI direction already held by `design.md`: hard steps, no flashing, no entrance animation added, colours unchanged.

## Tests

| File | Covers |
| ---- | ------ |
| `src/core/angryAlert.test.ts` | R1 to R6, R9 (`shouldShake`), R14, R15. Unit cases plus a fast-check property: at most 2 plays per run, and never a play while `studying` is false |
| `src/pages/angrySound.test.ts` | R10, R11, R13 with a fake `AudioContext` |
| `src/styles/angryShake.test.ts` | R7, R8, R9 (CSS), R16 (CSS). Reads `motion.css` from disk like `rift.test.ts` |
| `src/pages/angryAlert.coverage.test.ts` | R12, R14, R16 (Home), R17 by source read, and any gap found in R1 to R17 |

Hook behaviour (interval, cleanup) has no React test library in the repo, so it is checked by source read, the way `useRift.test.ts` does.

## Risks

- Audio can be blocked by the browser. The shake still plays (R13).
- The hook runs only while Home is mounted. Going to Shop ends the run, which matches how `distractedMs` already resets.
- Tab in the background: browsers slow intervals to 1 s or more. The repeat may come a little late, never early.
