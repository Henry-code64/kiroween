# Custom study and break timer: requirements

Owner's words (2026-12-03): "add that when you need to custom your tiimer, you can set both study and break timer".

## Today

- `src/pages/TimerPanel.tsx`: the Custom button only moves focus to the study minutes wheel. The break wheel appears only when `breakPending` is true, after a study session ends. The Custom button shows pressed when the values match no preset.
- `src/core/timer.ts` already has `setStudyMinutes` (1 to 120) and `setBreakMinutes` (1 to 60), and the `preset` action. No timer rule changes.
- `src/pages/MinutesWheel.tsx` is the wheel. It gives every option the id `wheel-<n>`, so two wheels on one page would share ids (breaks `aria-activedescendant`).

## Requirements

**R1. Custom shows both wheels, labelled.** When the timer is idle, no break is pending and the player has chosen Custom, the panel shows a study minutes wheel and a break minutes wheel. Each has a visible text label ("Study minutes", "Break minutes") and the same text as its accessible name.
- Test: render the panel with Custom chosen; the output has two `role="listbox"` elements named "Study minutes" and "Break minutes", and both visible labels.

**R2. Each wheel changes only its own value.** Changing the study wheel changes `studyMinutes` and leaves `breakMinutes` as it was. Changing the break wheel does the reverse. Limits stay 1 to 120 (study) and 1 to 60 (break).
- Test: reducer tests for `setStudyMinutes` and `setBreakMinutes`, including values outside the limits; a property test that each action leaves the other field unchanged. Panel test with `MinutesWheel` mocked: calling the study wheel's `onChange` dispatches only `setStudyMinutes`, and the break wheel's only `setBreakMinutes`.

**R3. Presets keep working, and pressed states are defined.** Presets 25/5 and 55/15 set both values in one action. Choosing a preset closes the Custom view (one study wheel, as today). Pressed rules:
- A preset button is pressed only when Custom is closed and both values match that preset.
- The Custom button is pressed when Custom is open, or when the values match no preset (as today).
- So with Custom open and the values at 25/5, Custom is pressed and the 25/5 preset is not.
- Test: reducer test that `preset` sets both; panel renders: preset chosen gives one listbox; Custom open with 25/5 gives Custom `aria-pressed="true"` and the 25/5 button `aria-pressed="false"`; Custom closed with 25/5 gives the reverse; Custom closed with 30/5 gives Custom pressed and both presets not pressed.

**R4. The break step after a session keeps working.** When `breakPending` is true, the panel shows only the break wheel (labelled "Break minutes"), "Start break" and "Skip break". Changing the wheel changes only `breakMinutes`.
- Test: panel render with `breakPending: true` shows exactly one listbox, named "Break minutes"; the wheel's `onChange` dispatches only `setBreakMinutes`.

**R5. Start session fits on a phone.** With Custom open, "Start session" is placed above the two wheels, so on a 375x812 screen it is fully visible without page scroll. Nothing on the panel is removed (readout, presets, wheels, hint line).
- Test: a CSS test checks that the two compact wheels plus the gap are at most 224px wide, and that the custom layout is one column. A markup test checks "Start session" comes before both wheels. The real 375x812 look is a by-hand check by the owner (U1), because the project has no automated browser test.

**R6. Keyboard.** Both wheels are reached with Tab (`tabindex` 0) and change with the arrow keys, the same as the study wheel today. Focus order equals visual order: the DOM order is Start session, study wheel, break wheel, and no CSS `order` or absolute positioning changes it. The 3px `--lamp` focus outline shows on both.
- Test: panel render shows `tabindex="0"` on both listboxes and the Start button before both in the markup; a CSS test asserts no `order` property in the timer rules. The arrow keys are the browser's own list scrolling, checked by hand (U1).

**R7. Wheel ids are unique.** With two wheels on the page, every `id` in the document is unique and each wheel's `aria-activedescendant` points at an option inside that wheel.
- Test: render the panel with Custom open; no duplicate ids; each `aria-activedescendant` exists once.

**R8. Wheels are locked while a phase runs.** While a session or break is running or paused, no wheel is shown, as today. Stopping returns to idle with the values unchanged.
- Test: panel render with `phase: 'study'` has no listbox.

**R9. Choosing Custom puts focus on the study wheel**, as today, including when the Custom view has just opened.
- Test: panel source test that the Custom handler and the effect that follows it call `studyRef.current?.focus()`; by-hand check (U1).

## Out of scope

- Any change to timer rules, limits, presets, payouts, EXP or coin amounts.
- Saving the custom minutes (the timer is not part of the save format; no save version bump).
- Changing a wheel while a phase runs.
- New presets, a numeric text input, or a new Custom page.
- Webcam, Demo Mode, Shop, room and cloud code.
- New animation or sound.
- Automated browser or screenshot tests.

## Steering check

No steering rule conflicts with this idea. Design rules that apply: 14px minimum text, `--bone` and `--bone-dim` for text, `--lamp` borders on wheels (already), 48px tap targets, no new animation, flat selectors (one class plus a modifier or attribute) and no `!important`. This feature is part of the MUST timer item, so it needs no tier approval.

## Open questions (assumptions taken)

1. Does Custom stay open after a session ends? Assumed yes, until the player chooses a preset. It is UI state only and is not saved. On first load Custom is open when the values match no preset.
2. Is the Custom button shown during the break step? Assumed no, as today (presets are hidden then).
3. Should the study wheel get a visible label when Custom is closed? Assumed no, to keep the current layout. The accessible name stays.
4. Where does Start session go when two wheels are open? Assumed above the wheels at every screen width, in one column, with the DOM in that same order. This is a layout change on tablet and desktop too (today the wheel sits left of the buttons), chosen so focus order matches visual order and no CSS reordering is needed. The owner can ask for a side-by-side layout on wide screens instead.
5. The arrow-key behaviour is the browser's own scrolling of the focused wheel list, as now. Assumed this is enough ("as the study wheel is now").
6. The project has no DOM test library in `package.json`. Assumed panel tests use `react-dom/server` (`renderToStaticMarkup`) with an `initialCustom` prop, so no new dependency is added.
7. If the player scrolls the single study wheel to a non-preset value while Custom is closed, the layout stays one wheel (no jump) and the Custom button shows pressed, as today.
8. Other specs were not listed in this run, so overlap with them was not checked.
