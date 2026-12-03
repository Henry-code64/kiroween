# Custom study and break timer: tasks

**T1. Wheel id prefix and compact option** (R7)
- Status: done (run 20261203-202155)
- Agent: frontend
- Files: src/pages/MinutesWheel.tsx
- Do: add optional props `idPrefix` (default `wheel`) and `compact` (default false) to `MinutesWheel`. Option ids and `aria-activedescendant` use `<idPrefix>-<n>`. When `compact` is true the outer div also gets the class `wheel--compact`. Defaults keep today's markup exactly.
- Check: `npm test` and `npm run build` pass. With no props set, the rendered ids are still `wheel-<n>`.

**T2. Styles for two wheels** (R1, R5, R6)
- Status: done (run 20261203-202313)
- Agent: designer
- Files: src/styles/pages.css
- Do: add the rules listed in design.md under "CSS", after the existing `.timer__start` rules: `.timer__side[data-custom]` (one column), `.timer__wheels` (flex, 16px gap), `.timer__wheel`, `.timer__wheel-label` (16px, `--bone`) and `.wheel--compact` (104px wide). Use only tokens and `--space`; no `!important`, no `order` property, no selector with more than one class. Do not edit existing rules.
- Check: `npm run build` passes. `src/styles/pages.css` contains the five new selectors, and `.wheel--compact` appears after the base `.wheel` rule.

**T3. Custom shows both wheels in the timer panel** (R1, R3, R4, R6, R8, R9)
- Status: done (run 20261203-202909)
- Agent: frontend
- Depends on: T1, T2
- Files: src/pages/TimerPanel.tsx
- Do: follow design.md "Components and classes". Add the `custom` state, `initialCustom` prop, `studyRef`, `breakRef`, the `focusStudy` flag and its effect, the pressed rules for presets and Custom, the labelled wheel pair using `idPrefix` `study-wheel` and `break-wheel` with `compact`, `data-custom` on `.timer__side`, presets closing Custom, and the Custom idle hint. Build the Start block once and place it first in the custom case so DOM order is Start, study wheel, break wheel, hint. Keep the break step, running-phase buttons, readout, presets and stop dialog as they are. Rework after the failed rounds: the previous attempt left scratch files `src/pages/TimerPanel.t3tmp.test.ts` and `src/pages/TimerPanel.t3tmp.test.tsx` in the diff. If either exists, delete it. Do not create any scratch, temporary or test file in this task: the panel tests belong to T5 and T6. The only file in the final diff is `src/pages/TimerPanel.tsx`. Also confirm that `.timer__wheels`, `.timer__wheel`, `.timer__wheel-label` and `.wheel--compact` exist in `src/styles/pages.css` (T2 added them) and use exactly those class names.
- Check: `npm test` and `npm run build` pass. `src/pages/` contains no file with `t3tmp` in its name, and `TimerPanel.tsx` is the only changed file.

**T4. Reducer tests: each wheel changes only its own value** (R2, R3)
- Status: done (run 20261203-203212)
- Agent: tester
- Files: src/core/timerCustom.test.ts
- Do: new file. Unit tests: `setStudyMinutes` and `setBreakMinutes` at 0, 1, max, max + 1, NaN; both ignored when not idle; `preset` sets both. fast-check property: each set action leaves the other field unchanged and results stay within 1-120 and 1-60.
- Check: `npm test` passes and lists the new file.

**T5. Panel markup tests: Custom wheels, order and unique ids** (R1, R6, R7)
- Agent: tester
- Depends on: T3, U2
- Files: src/pages/TimerPanel.custom.test.tsx
- Do: rework after 3 failed rounds. The last round did not fail on content: the test was written, but the write tool was refused with "The permission request failed before it was answered" (non-interactive run without write approval), so nothing reached disk. U2 fixes that for the owner. The content below is unchanged and is expected to be correct. The file does not exist yet: the earlier attempts could not write `src/pages/TimerPanel.test.tsx` (the write permission was refused), so this task now uses a new file name, like the other panel test files. Make your first and only action a single file write of `src/pages/TimerPanel.custom.test.tsx` (the panel code was already read in the earlier rounds: it looks correct, and `MinutesWheel` renders `role="listbox"` and `tabindex="0"`; do not re-verify) with the cases (a) and (b) below. Do not run any shell command, not even `npm test` (the loop runs it). Do not read other files first except `src/pages/TimerPanel.tsx` and `src/pages/useTimer.ts`. Cases (c) and (d) moved to T11; pressed states, break step and running phase belong to T9 and T10. Use `import { renderToStaticMarkup } from 'react-dom/server'`, `import { createElement } from 'react'`, `import { initTimer } from '../core/timer'` and `import type { TimerController } from './useTimer'` (type import only, so `useTimer.ts` does not run). Helper in the file: `const ctl = (over = {}): TimerController => ({ timer: { ...initTimer(), ...over }, dispatch: () => {}, nowMs: 0, remainingSec: 1500, finishCount: 0 })` and `const html = (c: TimerController, initialCustom?: boolean) => renderToStaticMarkup(createElement(TimerPanel, { timer: c, initialCustom }))`. Cases: (a) `initialCustom: true` gives `aria-label="Study minutes"` and `aria-label="Break minutes"` once each on `role="listbox"` elements, both visible label texts, two `tabindex="0"`; (b) in the same markup `html.indexOf('Start session')` is lower than the index of both `aria-label="Study minutes"` and `aria-label="Break minutes"`, and the study listbox comes before the break listbox. If `initTimer()` does not default to 25/5, pass `studyMinutes: 25, breakMinutes: 5` in `over`.
- Check: `npm test` passes and lists `src/pages/TimerPanel.custom.test.tsx`.

**T11. Panel markup tests: one wheel when closed, unique ids** (R1, R7)
- Agent: tester
- Depends on: T3
- Files: src/pages/TimerPanel.ids.test.tsx
- Do: new file, separate from T5 so both can run at once. Make your first and only action one file write. Do not run any shell command (the loop runs `npm test`). Copy the same imports and `ctl`/`html` helper as in T5 (do not import from the T5 file). Cases: (c) `initialCustom: false` with 25/5 gives exactly one `role="listbox"`; (d) with `initialCustom: true`, every `id="..."` value in the markup is unique, `aria-activedescendant="study-wheel-25"` and `aria-activedescendant="break-wheel-5"` each appear once, and `id="study-wheel-25"` and `id="break-wheel-5"` each appear once. If `initTimer()` does not default to 25/5, pass `studyMinutes: 25, breakMinutes: 5` in `over`.
- Check: `npm test` passes and lists `src/pages/TimerPanel.ids.test.tsx`.

**T9. Panel markup tests: pressed states** (R3)
- Agent: tester
- Depends on: T3
- Files: src/pages/TimerPanel.pressed.test.tsx
- Do: new file, separate from T5 so both can run at once. Same imports and `ctl`/`html` helper as in T5 (copy them, do not import from the T5 file). Find each button by its text with a regex on the markup, for example `/<button[^>]*aria-pressed="(true|false)"[^>]*>\s*<span>25 \/ 5<\/span>/`; if the attribute order differs, match with a small function that returns the `aria-pressed` value of the button containing a given text. Cases: Custom open at 25/5 gives Custom `true` and 25/5 `false`; Custom closed at 25/5 gives Custom `false` and 25/5 `true`; Custom closed at 55/15 gives 55/15 `true` and 25/5 `false`; Custom closed at 30/5 gives Custom `true` and both presets `false`.
- Check: `npm test` passes and lists `src/pages/TimerPanel.pressed.test.tsx`.

**T10. Panel markup tests: break step and running phases** (R4, R8)
- Agent: tester
- Depends on: T3
- Files: src/pages/TimerPanel.phases.test.tsx
- Do: new file. Same imports and helper as in T5 (copy them). Cases: (a) `breakPending: true` (phase `idle`) gives exactly one `role="listbox"` with `aria-label="Break minutes"`, the texts "Start break" and "Skip break", and no "Start session" and no "Presets"; (b) `phase: 'study'` gives no `role="listbox"`; (c) `phase: 'break'` gives no `role="listbox"`; (d) `phase: 'study', paused: true` gives no `role="listbox"`. Pass `initialCustom: true` in (b) to (d) to show that running phases hide the wheels even when Custom was open.
- Check: `npm test` passes and lists `src/pages/TimerPanel.phases.test.tsx`.

**T6. Panel dispatch tests: each wheel dispatches only its own action** (R2, R4, R9)
- Agent: tester
- Depends on: T3
- Files: src/pages/TimerPanel.wheels.test.tsx
- Do: new file. `vi.mock('./MinutesWheel')` with a stub that records its props. Render `TimerPanel` with `initialCustom: true` and a recording `dispatch`. Call the study wheel's `onChange(40)`: only `{ type: 'setStudyMinutes', minutes: 40 }` is dispatched. Call the break wheel's `onChange(10)`: only `setBreakMinutes`. With `breakPending: true` the single wheel dispatches only `setBreakMinutes`. Also read `TimerPanel.tsx` text and assert it contains `studyRef.current?.focus()` at least twice (Custom handler and the effect after it).
- Check: `npm test` passes and lists the new file.

**T7. CSS test: one-column custom layout, no reordering** (R5, R6)
- Agent: tester
- Depends on: T2
- Files: src/styles/customTimer.test.ts
- Do: new file in the style of `src/styles/presets.test.ts` (read `src/styles/pages.css` from disk). Assert: `.wheel--compact` is 104px wide; `.timer__wheels` has a 16px gap (two wheels and the gap are 224px, at most the phone panel's inner width); `.timer__side[data-custom]` is one column; the rules for `.timer__side`, `.timer__start`, `.timer__wheels` and `.timer__wheel` contain no `order:`; the new rules contain no `!important` and no selector with two class names.
- Check: `npm test` passes and lists the new file.

- U1. Check by hand in the browser (device mode 375x812, then a desktop width). Choose Custom: "Start session" is fully visible with no page scroll, both wheels are labelled, and Tab goes Start session, study wheel, break wheel with the lamp outline on each. Arrow keys change each wheel's value, and Custom puts focus on the study wheel. Then choose a preset and finish a session: one wheel, then the break step with one break wheel. Report any failure so a fix task can be added.
- Depends on: T3

- U2. Allow file writes for the agent that runs T5. The last T5 run failed on "The permission request failed before it was answered" for the write tool (and for shell calls), not on the test content. Re-run the loop for this spec with the tester agent allowed to write under `src/pages/` (for example `--trust-tools=fs_write` for that run, or an allow rule for `src/pages/**/*.test.tsx` in the tester's permission rules). Then T5 can run again.

**T8. Final coverage review and wheel markup tests** (R1, R6, R7)
- Agent: tester
- Depends on: T5, T6, T7, T9, T10, T11
- Files: src/pages/MinutesWheel.test.tsx
- Do: compare requirements.md R1 to R9 with the tests from T4 to T7, T9 and T10 and list any case not covered as a comment at the top of the new file. Add tests for `MinutesWheel`: default ids are `wheel-<n>`, `idPrefix` changes them, `compact` adds `wheel--compact`, `aria-label` and `tabindex` are set, and `disabled` gives `tabindex="-1"`.
- Check: `npm test` passes and lists the new file.
