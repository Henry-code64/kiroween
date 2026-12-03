# Custom study and break timer: design

Owner (2026-12-03): "when you need to custom your timer, you can set both study and break timer".

Scope: the idle timer panel on Home. No timer rules change (`setStudyMinutes` 1-120, `setBreakMinutes` 1-60 already exist). No new colours, fonts, animation or assets. Everything below follows `design.md` in the steering files.

## What the player sees

| Situation | Today | After |
| --- | --- | --- |
| Idle, preset 25/5 or 55/15 chosen | Presets, study wheel, Start session | Same. Nothing moves. |
| Idle, player presses Custom | Study wheel gets focus, nothing else changes | Study wheel and break wheel both show, each with a visible label. Focus goes to the study wheel. |
| Study running or paused, break running | No wheels | Same |
| Session ended (`breakPending`) | Break wheel, Start break, Skip break | Same. Only the break wheel shows, as today. |

Custom stays a mode button in the presets row. `aria-pressed` is true while the custom wheels are open. It does not toggle off; choosing a preset closes custom and sets both values, as presets do now.

Only one mode button is pressed at a time. When the custom wheels are open, Custom wins: it is `aria-pressed="true"` even if the wheels hold exactly 25/5 or 55/15, and the matching preset button is `aria-pressed="false"`. A preset button is pressed only when `!custom` and the minutes match it. Pressing that preset closes custom and presses it.

The custom wheels open in two cases: the player presses Custom, or the panel first loads with saved minutes that match no preset (for example 40/10). They do not open by themselves when the player scrolls the study wheel away from a preset, because the panel would change shape under their finger.

## Layout

One rule at every width except below 360px: the two wheels sit side by side and Start session stays in the third column, beside the wheels, where it is today. No extra row, so the panel grows only by the label line. Below 360px, Start moves to its own row (see the list below).

```
Study timer
25:00
[ 25 / 5 ] [ 55 / 15 ]
[        Custom       ]
----------------------------
Study min  Break min
 +-----+    +-----+   +-----+
 | 24  |    |  4  |   |Start|
 |=25==|    |==5==|   |sess-|
 | 26  |    |  6  |   |ion  |
 +-----+    +-----+   +-----+
Scroll each wheel or use the arrow keys ...
```

- Phone 375 wide (panel content about 267px): two wheels about 87px each, Start column 76px or more. Start wraps to two lines ("Start" / "session") and fills the wheel height. Below 360px the Start button drops to its own row under the wheels.
- Tablet 600-1023: the timer panel changes from two columns to one while custom is open, so the wheels and Start keep enough width. The wheel block sits under the presets with the usual top border.
- Desktop 1024 and up: the panel is 480px wide at most. Wheels are 112px, Start takes the rest.
- Wheel height, row height (48px), band and the 3-row look are unchanged. Only the width shrinks (`width: 100%` inside the column).
- The unit text "min" inside the band is hidden in custom mode, because it would touch 3-digit numbers in an 80px wheel. The visible label carries the unit.

Phone height: the label line is the only added height, about 17px text plus an 8px gap (`var(--space)`), so 25px. The side block's top padding drops from 16px to 8px (`var(--space)`), which pays back 8px. Net growth is about 17px. Start session must end at or above y = 812 at 375x812. The frontend agent must measure this in the browser. If it overshoots by a few pixels, in this order: (1) reduce the gap between `.timer__main` items in custom mode, (2) tell the owner. Do not shrink the room strip or hide the hint to cheat; the hint sits below Start and may fall off screen.

## Labels and copy

Visible labels, 14px bold `--bone` (14px is the smallest allowed size), above each wheel:

- "Study min"
- "Break min"

Accessible names stay "Study minutes" and "Break minutes" (the `aria-label` on each listbox). Each visible label is a prefix of its accessible name, so voice control ("click Study min") works.

Hint line under the controls (`statusLine`, idle, no break pending):

| State | Text |
| --- | --- |
| Custom closed, not first visit | Pick a preset, or press Custom to set study and break minutes. |
| Custom open | Scroll each wheel or use the arrow keys to set study and break minutes. |
| First visit, custom closed | Unchanged ("Study for a set time to earn coins. ...") |
| First visit, custom open | The custom-open text above |
| Break pending, running, paused | Unchanged |

Both new lines are under 80 characters. Labels on buttons stay as they are: "Start session", "Start break", "Skip break", "Custom".

## States

- Default, hover, press, focus: the wheel keeps its current states. Lamp border on hover and `:focus-within`, 3px lamp outline with 2px offset from the global `:focus-visible` on the listbox. The 8px gap between wheels is wider than the 5px the outline reaches, so two outlines never touch.
- Disabled: not reachable. Wheels render only while idle; when a session or break starts they unmount, as now.
- Loading and error: the timer panel has no loading or error state. The wheels are local and the reducer clamps every value, so a bad value cannot show. Nothing is added.
- Empty: not applicable. A wheel always has a selected value.
- Offline: the timer, presets and both wheels need no network. Webcam model loading and cloud sync are separate and unchanged.
- Keyboard: Tab order is presets, Custom, study wheel, break wheel, Start session. Each wheel is a focusable scroll box and the arrow keys scroll it and snap to a row, as the study wheel does now. Pressing Custom while it is already open just moves focus to the study wheel again.
- Reduced motion: no new motion. Opening custom is an instant layout change, with no entrance animation (design.md allows none for sections). Scroll snapping is unchanged.
- Colour: lamp only on things the player can act on (wheel borders, band lines, Start, pressed Custom). Labels are `--bone`, not lamp. No slime green.

## CSS for `src/styles/pages.css`

Add after the existing `.wheel` and `.timer__start` rules. `src/styles/tokens.css` and the other layers do not change.

```css
/* ---------- Custom timer: study and break wheels side by side ---------- */
/* Without a label the field disappears, so the study wheel is laid out exactly as before. */
.wheel-field {
  display: contents;
}

.wheel-field--labelled {
  display: grid;
  gap: var(--space);
  align-content: start;
  min-width: 0;
}

.wheel-field__label {
  font: 700 14px/1.2 var(--font-body);
  color: var(--bone);
}

.timer[data-custom] .timer__side {
  grid-template-columns: repeat(2, minmax(76px, 112px)) minmax(76px, 1fr);
  gap: var(--space);
  padding-top: calc(var(--space) * 3);
}

.timer[data-custom] .wheel {
  width: 100%;
}

.timer[data-custom] .wheel__band::after {
  content: none;
}

.timer[data-custom] .timer__start .btn {
  padding-inline: var(--space);
  text-align: center;
}

@media (max-width: 480px) {
  .timer[data-custom] .timer__side {
    padding-top: var(--space);
  }
}

/* Very narrow phones: Start moves under the wheels. */
@media (max-width: 359px) {
  .timer[data-custom] .timer__side {
    grid-template-columns: 1fr 1fr;
  }
  .timer[data-custom] .timer__start {
    grid-column: 1 / -1;
  }
}

/* Tablets: one column while custom is open, so three controls have room. */
@media (min-width: 600px) and (max-width: 1023px) {
  .timer[data-custom] {
    grid-template-columns: 1fr;
  }
  .timer[data-custom] .timer__side {
    padding: calc(var(--space) * 3) 0 0;
    border-left: 0;
    border-top: var(--border);
  }
}
```

The hint paragraph already spans `1 / -1` through `.timer__side > p`.

## Component changes for the frontend agent

`src/pages/TimerPanel.tsx`
1. Add `const [custom, setCustom] = useState(() => !isPreset)` (initial value from the saved minutes). `isPreset` is computed before it, so move the `useState` below that line.
2. Custom button: `aria-pressed={custom}`, `onClick` runs `setCustom(true)` then `listRef.current?.focus()`.
3. Each preset button: `onClick` also runs `setCustom(false)`, and its `aria-pressed` becomes `!custom && minutes match`.
4. `const showBreakWheel = showPresets && custom`. Put `data-custom={showBreakWheel ? '' : undefined}` on the `.timer` Panel.
5. Add a second ref, `breakListRef`. Use it for the break wheel in both places it renders (break pending, and custom).
6. Wrap every wheel in `<div className={labelled ? 'wheel-field wheel-field--labelled' : 'wheel-field'}>`. The study wheel must always sit inside the wrapper, with the same element type and position in the tree whether or not custom is open. Otherwise React remounts it when Custom is pressed and focus is lost. When `labelled` (study and break wheels in custom mode only), render `<span className="wheel-field__label">Study min</span>` or `Break min` before the wheel. Do not label the wheel in the break-pending step.
7. Render order in `.timer__side`: study field, break field (only when `showBreakWheel`), `.timer__start`, hint paragraph. The break field must not render while `breakPending` unless it is the single break wheel from today.
8. `statusLine`: pass `custom` and apply the copy table above.

`src/pages/MinutesWheel.tsx`
9. Option ids are `wheel-${n}`. Two wheels would repeat ids, which breaks `aria-activedescendant` and the "selected" announcement. Add a required `idPrefix` prop and use `${idPrefix}-${n}` for both `id` and `aria-activedescendant`. Pass `"wheel-study"` and `"wheel-break"`.
10. Nothing else in the wheel changes. `ROW` stays 48.

No other component, core or token file changes.

## Tests (frontend agent)

In `src/pages/TimerPanel.test.tsx` or the closest existing file:

- Idle with 25/5: one listbox, "Study minutes". No "Break minutes".
- Press Custom: both listboxes, "Study minutes" and "Break minutes", plus the visible labels "Study min" and "Break min". `aria-pressed` on Custom is true. The study wheel has focus. With 25/5 held, the 25/5 preset is not pressed.
- Scroll or key the study wheel: only `studyMinutes` changes. Same for the break wheel and `breakMinutes`.
- The option ids of the two wheels are all unique.
- With custom open, press 55/15: both values are 55 and 15, Custom is not pressed, the break listbox is gone. Press 25/5: both values are 25 and 5.
- Saved minutes 40/10 on first render: both wheels show with no click.
- Start session with custom values: timer runs with those study minutes. After it ends, only the "Break minutes" wheel shows, with Start break and Skip break, and the chosen break length is used.
- Tab order: Custom, study wheel, break wheel, Start session.

## Do not change

- Preset values (25/5, 55/15), their markup and the "study / break" sub label. Their `aria-pressed` logic changes only by the `!custom` condition above.
- Start session, Start break, Skip break, Pause, Resume and Stop labels and positions in the running states.
- `src/core/timer.ts`, its limits, and the break step after a session.
- The 150px wheel height, 48px rows, lamp band, and the single-wheel layout while custom is closed.
- Tokens, the layer order in `src/styles/index.css`, and `motion.css`.

## Notes

- The impeccable reference folder was not read. The shell tool was refused in this run and the folder cannot be opened without it. The design follows the steering `design.md`.
- Phone fit (Start session at or above y = 812) is estimated, not measured. Verify it as described in Layout.
