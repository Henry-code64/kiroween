# Demo Mode: tasks

Tasks with no dependency between them may run at the same time. No two tasks list the same file. The loop script runs `npm test` and `npm run build` itself.

## Build

**T1. Core demo rules** (R1, R2, R3, R5, R9)
- Status: done (run 20261203-110952)
- Agent: frontend
- Files: src/core/demo.ts
- Do: Add the constants and the four pure functions from design.md (`isDemoSearch`, `saveKeysFor`, `scaledNow`, `distractionTickMs`). Import `SAVE_KEY` and `DAMAGED_KEY` from `./save` and `ANGRY_AFTER_MS` from `./slime`. No `window`, no `Date.now()`, no React.
- Check: `npm run build` passes. `src/guards.test.ts` (core purity) still passes. `scaledNow(1000, 0, 1)` is 1000 and `scaledNow(1000, 0, 6)` is 6000.

**T2. Demo flag** (R1)
- Status: done (run 20261203-111214)
- Agent: frontend
- Depends on: T1
- Files: src/pages/demoMode.ts
- Do: Export `DEMO = typeof window !== 'undefined' && isDemoSearch(window.location.search)`. Nothing else.
- Check: `npm run build` passes. The file has one export and imports only from `../core/demo`.

**T3. Scaled timer clock** (R2, R9)
- Status: done (run 20261203-111454)
- Agent: frontend
- Depends on: T1, T2
- Files: src/pages/useTimer.ts
- Do: Add module constants `ORIGIN = Date.now()` and `now()` as in design.md. Replace the three other `Date.now()` calls (initial state, tick, dispatch) with `now()`.
- Check: `npm run build` passes. The file has exactly 2 `Date.now()` text matches (the two helper lines). Existing timer tests pass.

**T4. Separate save key** (R5, R9)
- Status: done (run 20261203-111643)
- Agent: frontend
- Depends on: T1, T2
- Files: src/pages/useGame.ts
- Do: Make `load(demo = DEMO)` read the key from `saveKeysFor(demo).save`. Make `keepDamaged(raw, damagedKey)` take the prefix. Add `export function persist(game, demo = DEMO)` that writes `serializeSave(game)` to `saveKeysFor(demo).save` inside the existing try/catch, and call it from the save effect. Keep `load()` working with no argument.
- Check: `npm run build` passes. `src/pages/useGame.test.ts` passes unchanged.

**T5. No Supabase in Demo Mode** (R6, R9)
- Status: done (run 20261203-111846)
- Agent: frontend
- Depends on: T2
- Files: src/pages/supabase.ts
- Do: Import `DEMO` and make the client `null` when `DEMO` is true, before `createClient` runs. Keep the rest of the condition as it is.
- Check: `npm run build` passes. With `?demo` the sign-in control does not show in the browser (U2). Existing cloud tests pass.

**T6. Home: angry timing and desktop button** (R3, R7, R8, R9)
- Status: done (run 20261203-112113)
- Agent: frontend
- Depends on: T1, T2
- Files: src/pages/Home.tsx
- Do: Change the interval call to `trackDistraction(d, true, focus, distractionTickMs(1000, DEMO))`. Render `DesktopLinkControls` only when `!DEMO`. Do not change any `WebcamPanel` prop.
- Check: `npm run build` passes. `src/pages/Home.test.ts` passes unchanged.

**T7. Label style** (R4)
- Status: done (run 20261203-112340)
- Agent: designer
- Files: src/styles/components.css
- Do: Add one flat `.demo-label` rule as described under "UI direction" in design.md: `var(--font-body)`, 14px or larger, `var(--bone)` text, `var(--wall)` background, `var(--border)`, `border-radius: 0`, padding and margin from `var(--space)` multiples, no animation, no shadow, no opacity, no `!important`, no raw hex.
- Check: `npm test` passes, including `src/styles/rules.test.ts`. The new rule uses only `var(--...)` colours.

**T8. Demo label in the app** (R4, R9)
- Status: done (run 20261203-112529)
- Agent: frontend
- Depends on: T2, T7
- Files: src/components/DemoLabel.tsx, src/App.tsx
- Do: Add `DemoLabel` that renders `<p className="demo-label">Demo Mode</p>`. In `App.tsx`, import `DEMO` and render `{DEMO && <DemoLabel />}` directly after `<NavBar ... />`. No other change to `App.tsx`.
- Check: `npm run build` passes. `src/components/NavBar.test.ts` passes. `?demo` shows the label on Home and Shop (U2).

## Tests

**T9. Core rules tests** (R1, R2, R5, R9)
- Status: done (run 20261203-112646)
- Agent: tester
- Depends on: T1
- Files: src/core/demo.test.ts
- Do: Test `isDemoSearch` with the cases in R1. Property tests (fast-check): `scaledNow(real, origin, 1) === real`; for speed 6 the elapsed time is 6 times the real elapsed time and never decreases as `real` grows. With `timerReducer`: a 25 minute study session started at the scaled origin does not finish at real 249 999 ms and finishes at real 250 000 ms; pause then resume at scaled times keeps the remaining seconds. `saveKeysFor(false)` equals the old keys; `saveKeysFor(true)` keys differ from them and do not start with `studySlime.save`.
- Check: `npm test` passes and the file has at least 8 tests.

**T10. Angry timing tests** (R3, R9)
- Status: done (run 20261203-112811)
- Agent: tester
- Depends on: T1
- Files: src/core/demoMood.test.ts
- Do: Fold `trackDistraction` with `distractionTickMs(1000, true)` over `looking away` and `away`: after 4 ticks `slimeMood` is not `angry`, after 5 it is. A `focused` reading in between resets it. A null reading keeps the count. With `distractionTickMs(1000, false)`, 5 ticks are not angry and 120 ticks are.
- Check: `npm test` passes.

**T11. Timer clock source test** (R2, R9)
- Status: done (run 20261203-112850)
- Agent: tester
- Depends on: T3
- Files: src/pages/useTimer.demo.test.ts
- Do: Read `useTimer.ts` as text, as `Home.test.ts` does. Check it imports `scaledNow` and `DEMO`, defines `now`, has exactly 2 `Date.now()` matches, and calls `now()` at least 3 times.
- Check: `npm test` passes.

**T12. Save key tests** (R5, R9)
- Status: done (run 20261203-112917)
- Agent: tester
- Depends on: T4
- Files: src/pages/useGame.demo.test.ts
- Do: Stub `window.localStorage` with a Map, as `useGame.test.ts` does, and record every key read or written. With a valid save under `studySlime.save`: `load(true)` returns the default save and never reads `studySlime.save`. `persist(save, true)` writes only `studySlime.demo.save`, and `load(true)` returns the same save (fast-check round trip). A broken demo save is copied to `studySlime.demo.save.damaged.1`. `load(false)` and `persist(save, false)` use `studySlime.save`. A source scan of non-test files under `src/` finds `SAVE_KEY` only in `core/save.ts`, `core/demo.ts`, `pages/useGame.ts` and `pages/useCloudSave.ts` (guest backup key, unreachable in Demo Mode).
- Check: `npm test` passes.

**T13. No cloud calls tests** (R6, R9)
- Status: done (run 20261203-113112)
- Agent: tester
- Depends on: T5
- Files: src/pages/supabase.demo.test.ts
- Do: Use `vi.resetModules`, `vi.stubGlobal('window', { location: { search, protocol: 'https:' } })`, `vi.stubEnv` for the two cloud env names from `src/cloud/config.ts` and `vi.mock('@supabase/supabase-js')` with a `createClient` spy. With `?demo`: `supabase` is null and `createClient` was not called. Without `?demo`: `createClient` was called once. Also render `Account` with `{ enabled: false }` through `renderToStaticMarkup` and expect an empty string.
- Check: `npm test` passes.

**T14. Home source tests** (R3, R7, R8)
- Status: done (run 20261203-113324)
- Agent: tester
- Depends on: T6
- Files: src/pages/Home.demo.test.ts
- Do: Read `Home.tsx` as text. Check `DesktopLinkControls` is rendered only inside a `!DEMO` condition, the interval uses `distractionTickMs(1000, DEMO)`, and `WebcamPanel` still gets `open={consentOpen}`, `onConsent={onConsent}` and `onFocusChange={setFocus}`. Check `src/core/demo.ts` and `src/pages/demoMode.ts` contain no `fetch(`, `WebSocket`, `localStorage` or `getUserMedia`.
- Check: `npm test` passes.

**T15. Label tests** (R4, R9)
- Status: done (run 20261203-113412)
- Agent: tester
- Depends on: T8
- Files: src/components/DemoLabel.test.ts
- Do: `renderToStaticMarkup(DemoLabel)` contains `Demo Mode` and `class="demo-label"` and no `<button` or `<a`. Read `App.tsx` as text: `<DemoLabel />` appears only behind `DEMO &&` and after `<NavBar`. `Home.tsx` and `Shop.tsx` do not contain `DemoLabel`. Read `src/styles/components.css`: the `.demo-label` rule has no `#` colour, no `opacity`, no `!important`, no `--lamp`, `--slime` or `--ember`, and `border-radius` is 0 if set.
- Check: `npm test` passes.

**T16. Scope guard tests** (R9, R10, R11)
- Status: done (run 20261203-113818)
- Agent: tester
- Depends on: T8, U1
- Files: src/pages/demoScope.test.ts
- Do: One small file, three `describe` blocks titled `R9`, `R10` and `R11`. Read files as text with `node:fs` (`readFileSync`, `readdirSync`), as `Home.test.ts` does. R9: walk `src/` for non-test `.ts` and `.tsx` files; the files whose text contains `demoMode'` (the import path) are exactly `src/pages/useTimer.ts`, `src/pages/useGame.ts`, `src/pages/supabase.ts`, `src/pages/Home.tsx` and `src/App.tsx`. R10: first read `src/guards.test.ts` (read only) to find the dependency lists it checks; then test that every dependency and devDependency in `package.json` is named in one of those lists, and that no non-test file under `src/` mentions `new Audio` or `AudioContext`. R11: `README.md` contains the line `## Demo Mode` and the text `?demo`. You may read `src/guards.test.ts` and `src/pages/Home.test.ts` (for the `node:fs` approach) but must not edit them or any other test file. Use only paths relative to the project root. Do not run shell commands.
- Check: `npm test` passes (the loop script runs it). The file has at least 4 tests.

**T17. Coverage review** (R1 to R11)
- Status: done (run 20261203-113856)
- Agent: tester
- Depends on: T8, T9, T10, T11, T12, T13, T14, T15, T16
- Files: src/pages/demoCoverage.test.ts
- Do: Make one test that reads these nine files as text and joins them: `src/core/demo.test.ts`, `src/core/demoMood.test.ts`, `src/pages/useTimer.demo.test.ts`, `src/pages/useGame.demo.test.ts`, `src/pages/supabase.demo.test.ts`, `src/pages/Home.demo.test.ts`, `src/components/DemoLabel.test.ts`, `src/pages/demoScope.test.ts` and its own file `src/pages/demoCoverage.test.ts`. For each of R1 to R11 it checks that the joined text contains the token (`R1` to `R11`, matched as a whole word) in a comment or `describe` title. Build the assertion message yourself, for example `expect(found, \`missing coverage for R${n}\`).toBe(true)`, so a gap names the R number. Read the eight other files first. For an R with no token in them, add a `describe('R<n> coverage', ...)` block in this file with a real check from that requirement's test line in requirements.md; because the test reads its own file, that block satisfies the check. Do not edit the other test files. Do not run shell commands.
- Check: `npm test` passes. A missing token fails with a message naming the R number.

## Steps only the owner can do

- U1. Done 2026-12-03: the `## Demo Mode` section is in `README.md`.
- U2. Optional, before recording the demo: run `npm run dev`, open `http://localhost:5173/?demo`, and check by eye that the label shows on Home and Shop, there is no Sign in and no Launch desktop slime button, a 25 minute session ends in about 4 minutes, and the slime is angry about 5 seconds after you look away. Then open the page without `?demo` and check your normal save is unchanged.
