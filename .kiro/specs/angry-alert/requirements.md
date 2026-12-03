# Angry alert: requirements

Owner's words (2026-12-03): "create a feature where when the slime is angry (after user distracted more than 2 minutes), the screen shake once to alert that the user and to amplify the angry slime. play the effect again if user did not get back to study within 10 seconds add sound to angry slime too".

Owner's decision: if the player is not back within 10 seconds, the shake and sound play once more, then not again until the slime turns angry the next time.

## What exists

- `src/core/slime.ts`: `ANGRY_AFTER_MS` (2 minutes), `trackDistraction`, `slimeMood` (returns `'angry'` only while studying and `distractedMs >= ANGRY_AFTER_MS`).
- `src/core/demo.ts`: `distractionTickMs` makes angry start after 5 seconds in Demo Mode.
- `src/pages/Home.tsx`: owns `distractedMs`, `studying` (study phase, not paused) and `mood`. Mood already drives the angry look (`.dim`, ember eyes) in `RoomCanvas`.
- `src/pages/useRift.ts` and `src/core/rift.ts`: the pattern to follow for a hook backed by a pure core function.
- `src/styles/motion.css`: holds all motion rules, with a `prefers-reduced-motion` block at the end.
- `design.md` already has the Angry alert rule (shake once, under 500 ms, a few px, `steps()`, sound made in code, repeat after 10 seconds, no shake with reduced motion).

## Words used

- **Alert**: one shake plus one sound played together.
- **Angry run**: the time from the moment the slime turns angry until it stops being angry (player focused again, timer paused, timer stopped, session ended, or Home closed).
- **Active**: `mood === 'angry'` and the timer is in the study phase and not paused. `stepAlert` takes these as two inputs, `angry` and `studying`; "`active` true" in the tests below means both are true.

## Requirements

**R1. Alert when angry starts.** When the state changes from not active to active, the alert plays once, at that moment.
- Test: `stepAlert` called with `active` going false to true returns `play: true`.

**R2. One repeat after 10 seconds.** If the angry run is still going 10 000 ms after the first alert, the alert plays one more time.
- Test: with `active` true, `stepAlert` returns `play: false` at 9 999 ms after the first alert and `play: true` at 10 000 ms.

**R3. No third alert.** After the repeat, no alert plays for the rest of the same angry run, however long it lasts.
- Test: property test (fast-check) over any increasing list of times with `active` true throughout: at most 2 of the results have `play: true`.

**R4. A new angry run starts fresh.** After the slime stops being angry and turns angry again, R1 and R2 apply again.
- Test: sequence active, inactive, active returns `play: true` on the first and third calls.

**R5. Nothing once the player is back.** If the slime stops being angry before 10 seconds have passed, the repeat does not play.
- Test: active at 0 ms, inactive at 5 000 ms, `stepAlert` at 10 000 ms with `active` false returns `play: false`.

**R6. Nothing when paused or stopped.** When the timer is paused, stopped, in the break phase or idle, no alert plays and the angry run ends.
- Test: `stepAlert` with `studying: false` never returns `play: true`, including in the middle of a run, and the returned state is the initial state.
- Test: after pausing and resuming, the next angry run counts as new (R4).

**R7. Shake size and shape.** The shake lasts under 500 ms, moves the page content by at most 4 px, and uses `steps()` timing.
- Test: `motion.css` has one shake keyframes rule; its duration is under 500 ms; every `translate` value is at most 4 px; the timing function is `steps(...)`.

**R8. No flashing.** The shake changes position only. It does not change opacity, filter, colour or background.
- Test: the shake keyframes contain only `transform` declarations.

**R9. No shake with reduced motion.** When `prefers-reduced-motion: reduce` is set, the shake does not play. The sound still plays.
- Test: `shouldShake(play: true, reducedMotion: true)` is `false` and `shouldShake(true, false)` is `true`.
- Test: the `prefers-reduced-motion` block in `motion.css` sets `animation: none` for the shake.
- Test: `stepAlert` returns `play: true` regardless of reduced motion (it takes no such input).

**R10. Sound made in code.** The sound is a tone made with the Web Audio API (`AudioContext`, `OscillatorNode`, `GainNode`). It is under 600 ms long and its gain is at most 0.2.
- Test: with a fake `AudioContext`, `playAngryTone` creates an oscillator, starts it, and schedules its stop within 600 ms.
- Test: no new audio file under `src/assets`, no audio import, and no new entry in `package.json`.

**R11. Sound stops when the player is back, pauses or stops.** The tone stops at once when the angry run ends.
- Test: with a fake `AudioContext`, the function returned by `playAngryTone` calls `stop()` on the oscillator, and calling it twice does not throw.
- Test: the hook calls that function when `active` becomes false and when Home unmounts.

**R12. Sound only during a study session.** No tone plays in the break phase, when idle, when paused, or while a gift or sad reaction is showing.
- Test: source read of the hook and `Home.tsx`: the alert input is `mood === 'angry' && studying`.

**R13. Sound failures are silent.** If the browser has no `AudioContext`, or it refuses to start, the shake still plays and no error is thrown.
- Test: with `globalThis.AudioContext` undefined, `playAngryTone` returns a function and does not throw.
- Test: if the context is still suspended after `resume()` and the run has ended (R11), no tone starts.

**R14. Demo Mode.** In Demo Mode the slime turns angry after 5 seconds (existing behaviour) and the repeat is still 10 real seconds after the first alert.
- Test: `stepAlert` takes real time in ms, with no Demo input; a source read shows the hook does not import `DEMO`.

**R15. Pure and testable timing.** The timing lives in `src/core/angryAlert.ts` as pure functions. They do not call `Date.now()`, `setTimeout` or `window`, and import nothing from `src/room`, `src/pages` or React.
- Test: the existing `guards.test.ts` passes; `angryAlert.ts` has no `Date.now`, `Math.random`, `window` or `document`.

**R16. Alert does not cover the controls.** The shake moves the Home content only. The nav bar, timer buttons and the consent dialog stay clickable and keyboard reachable during the shake.
- Test: the shake rule sets no `pointer-events`, `position: fixed` or `overflow` change; source read shows the data attribute is set on the `.home` element only.

**R17. Nothing is saved or sent.** The alert state is not written to the save, to localStorage, or to Supabase, and the focus label is not stored.
- Test: source read of `angryAlert.ts`, `angrySound.ts` and `useAngryAlert.ts` finds no `localStorage`, `fetch(`, `dispatch(` or `src/cloud` import.

## Out of scope

- Gentle mode behaviour for this alert (see Open questions).
- A mute button, volume setting or sound choice.
- Sound for any other mood or event (gift, sad, session end).
- Alerts on the Shop page, or after the player leaves Home.
- Alerts in the desktop pop-out overlay (`src/overlay`) or the desktop link.
- A third alert, a longer repeat series, or a growing intensity.
- New art, new fonts, new audio files, new packages.
- Changing `ANGRY_AFTER_MS`, `DEMO_ANGRY_AFTER_MS` or the mood rules.
- Changes to the save format, the catalog or Supabase.
- Shaking the canvas only, or the nav bar.

## Steering check

- No rule conflicts with the idea. The design rule "Angry alert (owner, 2026-12-03)" already describes it.
- Product tiers: the alert is not in MUST, APPROVED EARLY or LATER. The owner asked for it on 2026-12-03 and recorded it in `design.md`, so this spec treats that as the owner's approval. Please confirm.
- Safety: "Do not add unlisted sounds". The tone is made in code and is not a file, so nothing goes in `docs/ASSETS.md`. If you count it as a sound, add one line there; that file is outside this spec's write area.
- Lesson "code that must run on every page belongs in App.tsx": the alert runs only on Home, because `distractedMs` and the angry mood already live in `Home.tsx` and reset when Home closes. Moving them is out of scope.
- Lesson "after any await, check the request is still wanted": covered by R13 (second test).

## Open questions

Each was settled with the option that changes least.

1. **Shake target.** The owner said "room area or page". Chosen: the whole `.home` content, below the nav bar. The room-only option would need a change in `RoomCanvas`.
2. **10 seconds in Demo Mode.** Chosen: 10 real seconds, same as normal mode. The demo speed-up applies to the 2 minutes only.
3. **Gentle mode.** No Gentle mode code was found in `src/`. Chosen: the alert does not look at it. If Gentle mode should silence or soften the alert, it needs its own requirement.
4. **Back to study.** Chosen: "back" means the slime is no longer angry (a focused reading resets `distractedMs`). Without the camera there are no readings, so the player cannot get back by looking; the repeat still plays once and the sound stops on pause or stop.
5. **Sound start without a click.** Browsers may block audio until the page has had a click. Starting a study session is a click, so this is expected to work. If blocked, R13 applies and only the shake plays.
6. **Hook location.** Chosen: `src/pages/` next to `useRift.ts`; the tone code is in `src/pages/angrySound.ts` because `src/room` is for canvas code.
