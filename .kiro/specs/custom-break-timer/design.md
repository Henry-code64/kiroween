# Custom study and break timer: design

## Approach

Add a `custom` flag to `TimerPanel` (UI state only). When it is true and the timer is idle with no pending break, show Start session first, then two labelled wheels. The reducer, `useTimer` and the save format do not change.

## UI direction (kept from the design system)

- Wheel look stays: `--night` fill, 3px border, `--lamp` border on hover and focus, `--lamp` band, digits in `--font-body`, tabular numbers.
- Labels: 16px `--font-body`, `--bone`, above each wheel. Nothing below 14px. No new colours, no animation, no rounded corners, no gradients.
- Two wheels sit side by side, each 104px wide (`.wheel--compact`) with a 16px gap: 224px, which fits the phone panel (about 247px inside at 375px). The "min" caption on the band stays.
- Button labels are unchanged ("Start session", "Start break", "Skip break").

## Components and classes

`MinutesWheel` (`src/pages/MinutesWheel.tsx`) gets two optional props:
- `idPrefix` (default `wheel`): option ids become `<idPrefix>-<n>`. Study uses `study-wheel`, break uses `break-wheel`. Fixes the duplicate id problem (R7).
- `compact` (default false): adds the class `wheel--compact`.

`TimerPanel` (`src/pages/TimerPanel.tsx`):
- New optional prop `initialCustom?: boolean`. Default is `!isPreset`. State: `const [custom, setCustom] = useState(initialCustom ?? !isPreset)`.
- Two refs: `studyRef`, `breakRef`. The break-step wheel uses `breakRef`.
- Pressed rules (R3): preset button `aria-pressed={!custom && values match that preset}`; Custom button `aria-pressed={custom || !isPreset}`.
- Preset buttons set `custom` false and dispatch `preset`.
- Custom button: if the Custom view is already open, call `studyRef.current?.focus()`. Otherwise set `custom` true and set a ref flag `focusStudy`. A `useEffect` on `custom` focuses `studyRef.current` when the flag is set, then clears it. This is needed because the study wheel is a new element in the custom layout (R9).
- `showCustom = showPresets && custom`. The Start block (`.timer__start`) is built once and placed by case, so the DOM order is the visual order (R6):
  - `breakPending`: break wheel (one wheel, not compact, no extra label), then Start block (Start break, Skip break), then hint. Same as today.
  - `showCustom`: Start block, then `<div className="timer__wheels">` with two `<div className="timer__wheel">`, then hint. Each wheel div has `<span className="timer__wheel-label" aria-hidden="true">Study minutes</span>` (then "Break minutes") and a compact `MinutesWheel` with the same text as `label`.
  - `showPresets` without custom: study wheel, Start block, hint. Same as today.
  - Running or paused: Start block (Pause, Stop), hint. Same as today.
- `.timer__side` gets `data-custom` when `showCustom`.
- Idle hint when custom: "Scroll each wheel to set study and break minutes."

No CSS `order` property is used anywhere in the timer rules.

## CSS (`src/styles/pages.css`, `pages` layer)

All selectors are one class, or one class plus an attribute. New rules go after the existing `.timer__start` rules, so they win over the base `.wheel` and `.timer__side` rules at equal specificity. Existing rules are not edited.

- `.timer__side[data-custom]`: `grid-template-columns: 1fr`, so Start, the wheel pair and the hint stack in one column at every width.
- `.timer__wheels`: flex, `gap: calc(var(--space) * 2)`.
- `.timer__wheel`: grid, `gap: var(--space)`, `justify-items: start`.
- `.timer__wheel-label`: `font-size: 16px`, `color: var(--bone)`.
- `.wheel--compact`: `width: 104px`.
- Running phases keep the existing `.timer[data-phase]` rules.

Height at 375x812 is an estimate: Start (48px) sits above the wheels, so it is no lower than the top of the wheel row. The owner checks it by hand (U1). If it does not fit, the fallback is a shorter room strip in custom mode (needs the owner's say).

## Tests

- No DOM library. Panel tests use `renderToStaticMarkup` from `react-dom/server` with a hand-built `TimerController` (`initTimer()`, no-op dispatch, `remainingSec`).
- Reducer tests go in a new file, `src/core/timerCustom.test.ts`, so existing tests are untouched.
- Markup tests are split into three small files so they run in parallel and fail on their own: `src/pages/TimerPanel.custom.test.ts` (wheels, labels, tabindex, order), `src/pages/TimerPanel.ids.test.ts` (closed view, one wheel), `src/pages/TimerPanel.uniqueids.test.ts` (unique ids), `src/pages/TimerPanel.pressed.test.ts` (pressed states), `src/pages/TimerPanel.phases.test.ts` (break step, running phases). Each copies the small `ctl`/`html` helper and uses `import type` for `TimerController`, so `useTimer.ts` never runs.
- Panel tests that must call a wheel's `onChange` mock `MinutesWheel` with `vi.mock` (`src/pages/TimerPanel.wheels.test.ts`).
- CSS layout is locked by `src/styles/customTimer.test.ts`.
- fast-check property: for any minutes, `setStudyMinutes` keeps `breakMinutes` and `setBreakMinutes` keeps `studyMinutes`; results stay in limits.

## Risks

- Height on 375x812 is estimated, not measured (see U1).
- On tablet and desktop, Custom changes the side-by-side layout to one column while open (open question 4).
