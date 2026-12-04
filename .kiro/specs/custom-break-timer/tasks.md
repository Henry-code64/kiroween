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
- Do: follow design.md "Components and classes". Add the `custom` state, `initialCustom` prop, `studyRef`, `breakRef`, the `focusStudy` flag and its effect, the pressed rules for presets and Custom, the labelled wheel pair using `idPrefix` `study-wheel` and `break-wheel` with `compact`, `data-custom` on `.timer__side`, presets closing Custom, and the Custom idle hint. Build the Start block once and place it first in the custom case so DOM order is Start, study wheel, break wheel, hint. Keep the break step, running-phase buttons, readout, presets and stop dialog as they are. Rework after the failed rounds: the previous attempt left scratch files `src/pages/TimerPanel.t3tmp.test.ts` and `src/pages/TimerPanel.t3tmp.test.ts` in the diff. If either exists, delete it. Do not create any scratch, temporary or test file in this task: the panel tests belong to T5 and T6. The only file in the final diff is `src/pages/TimerPanel.tsx`. Also confirm that `.timer__wheels`, `.timer__wheel`, `.timer__wheel-label` and `.wheel--compact` exist in `src/styles/pages.css` (T2 added them) and use exactly those class names.
- Check: `npm test` and `npm run build` pass. `src/pages/` contains no file with `t3tmp` in its name, and `TimerPanel.tsx` is the only changed file.

**T4. Reducer tests: each wheel changes only its own value** (R2, R3)
- Status: done (run 20261203-203212)
- Agent: tester
- Files: src/core/timerCustom.test.ts
- Do: new file. Unit tests: `setStudyMinutes` and `setBreakMinutes` at 0, 1, max, max + 1, NaN; both ignored when not idle; `preset` sets both. fast-check property: each set action leaves the other field unchanged and results stay within 1-120 and 1-60.
- Check: `npm test` passes and lists the new file.

The tester may only write files ending in `.test.ts`, so the test files below use `React.createElement` (or `h = createElement`) instead of JSX. No permission change is needed.

**T5. Panel markup tests: Custom wheels, order and unique ids** (R1, R6, R7)
- Status: done (run 20261203-204228)
- Agent: tester
- Depends on: T3
- Files: src/pages/TimerPanel.custom.test.ts
- Do: rework after 3 failed rounds. The last round did not fail on content: the test was written, but the write tool was refused with "The permission request failed before it was answered" (non-interactive run without write approval), so nothing reached disk. U2 fixes that for the owner. The content below is unchanged and is expected to be correct. The file does not exist yet: the earlier attempts could not write `src/pages/TimerPanel.test.tsx` (the write permission was refused), so this task now uses a new file name, like the other panel test files. Make your first and only action a single file write of `src/pages/TimerPanel.custom.test.ts` (the panel code was already read in the earlier rounds: it looks correct, and `MinutesWheel` renders `role="listbox"` and `tabindex="0"`; do not re-verify) with the cases (a) and (b) below. Do not run any shell command, not even `npm test` (the loop runs it). Do not read other files first except `src/pages/TimerPanel.tsx` and `src/pages/useTimer.ts`. Cases (c) and (d) moved to T11; pressed states, break step and running phase belong to T9 and T10. Use `import { renderToStaticMarkup } from 'react-dom/server'`, `import { createElement } from 'react'`, `import { initTimer } from '../core/timer'` and `import type { TimerController } from './useTimer'` (type import only, so `useTimer.ts` does not run). Helper in the file: `const ctl = (over = {}): TimerController => ({ timer: { ...initTimer(), ...over }, dispatch: () => {}, nowMs: 0, remainingSec: 1500, finishCount: 0 })` and `const html = (c: TimerController, initialCustom?: boolean) => renderToStaticMarkup(createElement(TimerPanel, { timer: c, initialCustom }))`. Cases: (a) `initialCustom: true` gives `aria-label="Study minutes"` and `aria-label="Break minutes"` once each on `role="listbox"` elements, both visible label texts, two `tabindex="0"`; (b) in the same markup `html.indexOf('Start session')` is lower than the index of both `aria-label="Study minutes"` and `aria-label="Break minutes"`, and the study listbox comes before the break listbox. If `initTimer()` does not default to 25/5, pass `studyMinutes: 25, breakMinutes: 5` in `over`.
- Check: `npm test` passes and lists `src/pages/TimerPanel.custom.test.ts`.

**T11. Panel markup test: one wheel when Custom is closed** (R1, R3)
- Status: done (run 20261203-204417)
- Agent: tester
- Depends on: T3
- Files: src/pages/TimerPanel.ids.test.ts
- Do: rework after 3 failed rounds. The file `src/pages/TimerPanel.ids.test.ts` already exists from the last round and held cases (c) and (d) together, but its result could not be confirmed because no command could be run (shell calls are refused in this loop; the loop runs `npm test` and `npm run build` itself, so do not try them and do not report their absence as a failure). Rewrite the whole file so it holds only case (c), in one file write. Read `src/pages/MinutesWheel.tsx` and `src/pages/TimerPanel.tsx` first, so the assertion matches the real markup (for example the exact `role="listbox"` text). Imports and helper as in T5: `renderToStaticMarkup` from `react-dom/server`, `createElement` from `react`, `initTimer` from `../core/timer`, `import type { TimerController } from './useTimer'`, and `ctl`/`html` with `studyMinutes: 25, breakMinutes: 5` set in `over`. Case (c): `initialCustom: false` at 25/5 gives exactly one `role="listbox"` (count with `html.split('role="listbox"').length - 1`), and it is named "Study minutes". Case (d) moves to T12. The file must import `TimerPanel` as a named export and use no JSX.
- Check: `npm test` passes and lists `src/pages/TimerPanel.ids.test.ts` with one passing test.

**T12. Panel markup test: unique wheel ids when Custom is open** (R7)
- Status: done (run 20261203-204850)
- Agent: tester
- Depends on: T3
- Files: src/pages/TimerPanel.uniqueids.test.ts
- Do: rework after 3 failed rounds. The file may already exist from the last round with four tests that look correct: it failed only because the agent could not run `npm test` (shell calls are refused in this loop, and the loop runs `npm test` and `npm run build` itself). Not being able to run a command is not a failure and must not be reported as one: judge the file by reading it against the component, and end with the verdict PASS if it matches. Do not call any shell command at all, not even once. Read `src/pages/MinutesWheel.tsx` and `src/pages/TimerPanel.tsx`, then write the whole file `src/pages/TimerPanel.uniqueids.test.ts` in one file write, so the diff holds the file whether or not it existed. Same imports and `ctl`/`html` helper as in T11, with `studyMinutes: 25, breakMinutes: 5` set in `over`; `TimerPanel` is a named import; no JSX. Option ids are `<idPrefix>-<n>` and `aria-activedescendant` is `<idPrefix>-<value>`; if the real markup differs, use the real strings. Case (d) with `initialCustom: true` (four tests): (1) collect every `id="..."` value with a regex and assert the list has no duplicates; (2) `aria-activedescendant="study-wheel-25"` and `aria-activedescendant="break-wheel-5"` each appear once; (3) `id="study-wheel-25"` and `id="break-wheel-5"` each appear once; (4) `id="wheel-` does not appear, so the default prefix is not used.
- Check: `npm test` passes and lists `src/pages/TimerPanel.uniqueids.test.ts` with four passing tests.

**T9. Panel markup tests: pressed states** (R3)
- Status: done (run 20261203-204919)
- Agent: tester
- Depends on: T3
- Files: src/pages/TimerPanel.pressed.test.ts
- Do: new file, separate from T5 so both can run at once. Same imports and `ctl`/`html` helper as in T5 (copy them, do not import from the T5 file). Find each button by its text with a regex on the markup, for example `/<button[^>]*aria-pressed="(true|false)"[^>]*>\s*<span>25 \/ 5<\/span>/`; if the attribute order differs, match with a small function that returns the `aria-pressed` value of the button containing a given text. Cases: Custom open at 25/5 gives Custom `true` and 25/5 `false`; Custom closed at 25/5 gives Custom `false` and 25/5 `true`; Custom closed at 55/15 gives 55/15 `true` and 25/5 `false`; Custom closed at 30/5 gives Custom `true` and both presets `false`.
- Check: `npm test` passes and lists `src/pages/TimerPanel.pressed.test.ts`.

**T10. Panel markup tests: break step and running phases** (R4, R8)
- Status: done (run 20261203-205003)
- Agent: tester
- Depends on: T3
- Files: src/pages/TimerPanel.phases.test.ts
- Do: new file. Same imports and helper as in T5 (copy them). Cases: (a) `breakPending: true` (phase `idle`) gives exactly one `role="listbox"` with `aria-label="Break minutes"`, the texts "Start break" and "Skip break", and no "Start session" and no "Presets"; (b) `phase: 'study'` gives no `role="listbox"`; (c) `phase: 'break'` gives no `role="listbox"`; (d) `phase: 'study', paused: true` gives no `role="listbox"`. Pass `initialCustom: true` in (b) to (d) to show that running phases hide the wheels even when Custom was open.
- Check: `npm test` passes and lists `src/pages/TimerPanel.phases.test.ts`.

**T6. Panel dispatch tests: each wheel dispatches only its own action** (R2, R4, R9)
- Status: done (run 20261203-205221)
- Agent: tester
- Depends on: T3
- Files: src/pages/TimerPanel.wheels.test.ts
- Do: new file. `vi.mock('./MinutesWheel')` with a stub that records its props. Render `TimerPanel` with `initialCustom: true` and a recording `dispatch`. Call the study wheel's `onChange(40)`: only `{ type: 'setStudyMinutes', minutes: 40 }` is dispatched. Call the break wheel's `onChange(10)`: only `setBreakMinutes`. With `breakPending: true` the single wheel dispatches only `setBreakMinutes`. Also read `TimerPanel.tsx` text and assert it contains `studyRef.current?.focus()` at least twice (Custom handler and the effect after it).
- Check: `npm test` passes and lists the new file.

**T7. CSS test: one-column custom layout, no reordering** (R5, R6)
- Status: done (run 20261203-205414)
- Agent: tester
- Depends on: T2
- Files: src/styles/customTimer.test.ts
- Do: new file in the style of `src/styles/presets.test.ts` (read `src/styles/pages.css` from disk). Assert: `.wheel--compact` is 104px wide; `.timer__wheels` has a 16px gap (two wheels and the gap are 224px, at most the phone panel's inner width); `.timer__side[data-custom]` is one column; the rules for `.timer__side`, `.timer__start`, `.timer__wheels` and `.timer__wheel` contain no `order:`; the new rules contain no `!important` and no selector with two class names.
- Check: `npm test` passes and lists the new file.

- U1. Check by hand in the browser (device mode 375x812, then a desktop width). Choose Custom: "Start session" is fully visible with no page scroll, both wheels are labelled, and Tab goes Start session, study wheel, break wheel with the lamp outline on each. Arrow keys change each wheel's value, and Custom puts focus on the study wheel. Then choose a preset and finish a session: one wheel, then the break step with one break wheel. Report any failure so a fix task can be added.
- Depends on: T3


**T8. Final coverage review and wheel markup tests** (R1, R6, R7)
- Status: done (run 20261203-205521)
- Agent: tester
- Depends on: T5, T6, T7, T9, T10, T11, T12
- Files: src/pages/MinutesWheel.custom.test.ts
- Do: compare requirements.md R1 to R9 with the tests from T4 to T7 and T9 to T12 and list any case not covered as a comment at the top of the new file. Add tests for `MinutesWheel`: default ids are `wheel-<n>`, `idPrefix` changes them, `compact` adds `wheel--compact`, `aria-label` and `tabindex` are set, and `disabled` gives `tabindex="-1"`.
- Check: `npm test` passes and lists the new file.
