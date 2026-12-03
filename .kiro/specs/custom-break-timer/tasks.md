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

**T5. Panel markup tests: wheels, ids, order, pressed states, break step** (R1, R3, R4, R6, R7, R8)
- Agent: tester
- Depends on: T3
- Files: src/pages/TimerPanel.test.tsx
- Do: new file using `renderToStaticMarkup` and a hand-built `TimerController`. Cases: (a) `initialCustom: true` gives two listboxes named "Study minutes" and "Break minutes", both visible labels, `tabindex="0"` on both, and "Start session" appears in the markup before both listboxes; (b) a preset chosen (`initialCustom: false`, 25/5) gives one listbox; (c) pressed states: Custom open at 25/5 gives Custom `aria-pressed="true"` and 25/5 `aria-pressed="false"`; Custom closed at 25/5 gives the reverse; Custom closed at 30/5 gives Custom true and both presets false; (d) `breakPending: true` gives one listbox named "Break minutes" plus "Start break" and "Skip break"; (e) `phase: 'study'` gives no listbox; (f) with Custom open, no duplicate `id` values and each `aria-activedescendant` exists exactly once.
- Check: `npm test` passes and lists the new file.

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

**T8. Final coverage review and wheel markup tests** (R1, R6, R7)
- Agent: tester
- Depends on: T5, T6, T7
- Files: src/pages/MinutesWheel.test.tsx
- Do: compare requirements.md R1 to R9 with the tests from T4 to T7 and list any case not covered as a comment at the top of the new file. Add tests for `MinutesWheel`: default ids are `wheel-<n>`, `idPrefix` changes them, `compact` adds `wheel--compact`, `aria-label` and `tabindex` are set, and `disabled` gives `tabindex="-1"`.
- Check: `npm test` passes and lists the new file.
