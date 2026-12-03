# Demo Mode: requirements

Demo Mode lets judges and the demo video see a full study loop in a few minutes. It is on only when the page URL has `?demo`. Owner details confirmed 2026-12-03.

Product tier: MUST (Demo Mode). Cloud save was approved early, so it already exists; this spec switches it off in Demo Mode only.

## Existing code this spec reuses

- `src/pages/useTimer.ts`: the only place that feeds `Date.now()` to the timer reducer (3 calls).
- `src/core/timer.ts`: pure reducer. It already takes `nowMs`. Not changed.
- `src/core/slime.ts`: `ANGRY_AFTER_MS` (2 minutes), `trackDistraction(distractedMs, studying, focus, dtMs)` and `slimeMood`. Not changed. (The owner's note put `trackDistraction` in `Home.tsx`. It is defined in `slime.ts` and called from `Home.tsx`.)
- `src/pages/Home.tsx`: the 1 second distraction interval and `<DesktopLinkControls>`.
- `src/pages/useGame.ts`: reads and writes `SAVE_KEY` and copies unreadable saves to `DAMAGED_KEY + n`.
- `src/pages/supabase.ts`: creates the Supabase client (null hides sign-in). `useCloudSave(store)` in `App.tsx` and `Account` already do nothing when it is null.
- `src/pages/Shop.tsx`: has an existing `?dev` check. Not changed. `?demo&dev` works together.

## Requirements

**R1. Switch.** Demo Mode is on if and only if the page URL query has a `demo` key (`?demo`, `?demo=1`, `?x=1&demo`). Any value counts. It is read once per page load.
- Test: a pure function returns true for `?demo`, `?demo=1`, `?a=1&demo`; false for `""`, `?dev`, `?demonstration`, `?a=demo`.

**R2. Timer 6x faster.** In Demo Mode the study timer and the break run 6 times faster than the real clock. A 25 minute study session ends after 250 real seconds, plus or minus one tick (250 ms). Pause, resume, stop and the break step keep working. The countdown on screen still shows the full length and counts down 6 seconds per real second.
- Test: the scaled clock returns `origin + (real - origin) * 6`. A timer started at the scaled origin with 25 minutes does not finish at real 249 999 ms and finishes at real 250 000 ms (reducer `tick`).
- Test: pausing and resuming in scaled time keeps the remaining seconds the same.

**R3. Angry after about 5 seconds.** In Demo Mode, while a study session runs and the camera reads `looking away` or `away` for 5 seconds in a row, the slime mood becomes `angry`. At 4 seconds it is not angry. A `focused` reading resets the count. No camera reading keeps the count as it was (unchanged rule). Outside Demo Mode the limit stays `ANGRY_AFTER_MS`.
- Test: with the Demo Mode tick size, 4 steps of 1000 ms give a mood other than `angry`, and 5 steps give `angry`. Without Demo Mode, 5 steps are not angry and 120 steps are.

**R4. Label.** In Demo Mode the text `Demo Mode` shows on Home and on Shop. It is plain text, not a button or link, and uses design tokens only (no lamp colour, no slime green, no new animation). Without `?demo` the text is not in the page.
- Test: rendering the label gives the exact text `Demo Mode`. The label is rendered only behind the demo flag. The stylesheet rule uses `var(--...)` colours, a font size of at least 14px and `border-radius: 0`.

**R5. Separate save.** In Demo Mode the save is read from and written to `studySlime.demo.save`. Unreadable demo saves are copied to `studySlime.demo.save.damaged.<n>`. Demo Mode never reads or writes `studySlime.save` or any key that starts with `studySlime.save`. Without `?demo` the keys are unchanged.
- Test: with a stubbed `localStorage`, loading and saving in Demo Mode touches only demo keys, even when `studySlime.save` holds a valid save. A demo save round-trips (same state after save then load). Normal mode still uses `studySlime.save`.

**R6. No Supabase, no sign-in.** In Demo Mode no Supabase client is created, so no request goes to Supabase, and the Sign in control does not render. Without `?demo` the client is created as before when configured.
- Test: with a valid cloud config in env, `createClient` is not called when the URL has `?demo` and is called once when it does not. `Account` renders nothing when cloud is not enabled.

**R7. No desktop launch.** In Demo Mode the "Launch desktop slime" button and the other desktop link controls do not render. Without `?demo` they render as before.
- Test: `Home.tsx` renders `DesktopLinkControls` only when the demo flag is false.

**R8. Camera unchanged.** Camera consent, the explanation text, "Start without webcam", stopping the stream and the rule that video and focus labels are never uploaded or saved are the same in Demo Mode. Nothing in this spec adds storage, network or timers to the webcam code.
- Test: `WebcamPanel.tsx` is not in any task's file list. The existing `guards.test.ts` webcam checks pass. `Home.tsx` still passes `open`, `onConsent` and `onFocusChange` to `WebcamPanel`. The new demo files contain no `fetch(`, `WebSocket` or `localStorage` outside the allowed save code.

**R9. Normal mode unchanged.** Without `?demo`: the scaled clock returns the real time, the distraction step is 1000 ms, the save keys are the old ones, the label does not show, sign-in and the desktop button show as before, and every test that existed before this spec still passes.
- Test: property test: for speed 1, `scaledNow(real, origin, 1) === real`. Existing tests pass.

**R10. No extras.** No music or sound, no new package, no new asset, font or model. `package.json` is not changed. `docs/ASSETS.md` is not changed.
- Test: existing `guards.test.ts` package check passes. No task lists `package.json`, `docs/` or `src/assets/`.

**R11. README.** `README.md` has a `## Demo Mode` section. It says how to open it (`?demo`), what changes (6x timer and breaks, angry after about 5 seconds, separate save, no sign-in, no desktop button) and that normal mode is untouched. No agent may edit `README.md`, so the owner adds it (step U1).
- Test: a test reads `README.md` and finds the heading `## Demo Mode` and the text `?demo`.

## Out of scope

- Music or sound of any kind.
- New packages, assets, fonts or models.
- Changing the coin or EXP formula, the shop prices, or the item catalog for Demo Mode.
- Starter coins or a pre-filled save in Demo Mode.
- A reset button or a way to import or export the demo save.
- A banner, popup, tutorial or other UI beyond the plain label.
- Shorter presets or a different timer UI. Only the clock is scaled.
- Changing `src/core/timer.ts`, `src/core/slime.ts`, `WebcamPanel.tsx`, `useCloudSave.ts` or the save format.
- Turning Demo Mode on from the UI, from storage, or from an env variable.
- Any change to the desktop app in `desktop/`.
- LATER items (locked items, export/import pet, desktop pop-out).

## Steering check

No steering rule conflicts with this idea. Points that touch rules and how they are kept:
- `src/core` stays pure: the new core file takes time and flags as arguments and reads no clock or `window`. The `?demo` read lives in `src/pages`.
- Webcam rules are untouched (R8). No flashing or new motion is added.
- Slime files are for the animator only. The 5 second rule is done without editing `src/core/slime.ts` (see design.md).
- `README.md` is outside every agent's folders, so it is a U step.

## Open questions

Each one has the choice taken (the one that changes least). Tell the owner if you want another.
1. **Coins in Demo Mode.** A finished session pays the normal coins and EXP for its chosen minutes. Choice: unchanged. It only ends sooner.
2. **Starting state.** Demo Mode starts from a fresh default save in its own key and keeps it between reloads. Choice: no starter coins. To get coins fast, judges can open `?demo&dev` for the existing "Add 100 coins (dev only)" button.
3. **How 6x shows.** The countdown number runs 6 seconds per real second (presets stay 25/5 and so on). Choice: scale the clock, not the preset lengths.
4. **Where the label sits.** One label rendered once in `App.tsx` under the nav bar, so it shows on both pages. Choice over adding it to each page.
5. **"About 5 seconds".** Counted from the moment the camera reading changes to `looking away` or `away`. The existing 3-frame smoothing in `src/core/focus.ts` is not changed, so the slime turns angry a little over 5 seconds after the person looks away.
6. **Value of `demo`.** `?demo=0` also turns Demo Mode on, like the existing `?dev` check.
7. **Demo starts per page load.** The scaled clock starts at page load. A reload ends a running session, as it does today.
