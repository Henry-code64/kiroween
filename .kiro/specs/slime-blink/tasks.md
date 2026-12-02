# Slime blink: tasks

All three tasks are for the `animator` agent and run one after the other. They share `src/core/slime.ts` or `src/room/useSlime.ts` between them, so none can run at the same time as another. Task 1 and task 2 touch different files, but task 2 imports what task 1 adds, so the order stays 1, 2, 3.

- [ ] 1. **Art part and pure rules.** Agent: `animator`.
  - Write the failing tests first (design, tests 1 to 6), then add `BLINK_*` constants, `nextBlinkDelay`, `canBlink`, the `blinking` parameter of `slimeLayers`, and `'eye-closed'` in `allSlimeParts`. Add the `eye-closed` line to `PARTS` and run `python3 scripts/make-slime-assets.py`.
  - Files: `src/core/slime.ts`, `src/core/slime.test.ts`, `scripts/make-slime-assets.py`, and the generated `src/assets/slime/eye-closed-1.png` and `eye-closed-2.png`.
  - Check: `npm test` passes, including the new tests and the part-file check. The script prints 38 parts. Both new PNGs are 64x64. If either source file is missing, stop and report it.

- [ ] 2. **Blink timer in the hook.** Agent: `animator`.
  - Add the `blinking` state and the one effect from the design, and pass `blinking` to `slimeLayers`. Update the doc comment above `useSlime` to mention blinking and reduced motion.
  - Files: `src/room/useSlime.ts`.
  - Check: `npm test` and `npm run build` pass. Read the diff: the effect lists only `reduced`, `active`, `mood`; it sets only `blinking`; both timeouts are cleared in its cleanup; nothing outside this effect changed.

- [ ] 3. **Check in the browser.** Agent: `animator`.
  - Run the manual check list from the design. Fix only what that check shows is wrong, and only in the two files above.
  - Files: `src/room/useSlime.ts` only if a fix is needed.
  - Check: report what was seen for each of the five manual checks (blink rate, walk during blink, reduced motion, angry and sad, no timers after leaving Home). Finish with `npm test` and `npm run build` output and the list of changed files.

## Done when
Every requirement in `requirements.md` is met, `npm test` and `npm run build` pass, and no file outside the lists above changed.
