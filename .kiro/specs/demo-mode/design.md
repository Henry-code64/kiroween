# Demo Mode: design

Requirements: `requirements.md` (R1 to R11). Smallest change: one new pure core file, one flag file, and four one-line switches at the edges. Nothing in `timer.ts`, `slime.ts`, `save.ts`, `WebcamPanel.tsx` or `useCloudSave.ts` changes.

## Flag

`src/core/demo.ts` (pure, no `window`):

```ts
export const DEMO_SPEED = 6
export const DEMO_ANGRY_AFTER_MS = 5000
export const DEMO_SAVE_KEY = 'studySlime.demo.save'
export const DEMO_DAMAGED_KEY = 'studySlime.demo.save.damaged.'
export const isDemoSearch = (search: string): boolean   // new URLSearchParams(search).has('demo')
export const saveKeysFor = (demo: boolean): { save: string; damaged: string }
export const scaledNow = (realMs: number, originMs: number, speed: number): number
export const distractionTickMs = (tickMs: number, demo: boolean): number
```

- `scaledNow`: `speed` is 1 or not a finite number above 0 returns `realMs` unchanged. Otherwise `originMs + (realMs - originMs) * speed`. No rounding.
- `saveKeysFor(false)` returns `SAVE_KEY` and `DAMAGED_KEY` from `core/save.ts`. `saveKeysFor(true)` returns the two demo keys. The demo save key does not equal `SAVE_KEY`, and neither demo key starts with `studySlime.save`.
- `distractionTickMs(tickMs, false)` returns `tickMs`. With `true` it returns `tickMs * ANGRY_AFTER_MS / DEMO_ANGRY_AFTER_MS` (imported from `./slime`). So 1000 ms becomes 24 000 ms and five ticks reach `ANGRY_AFTER_MS` (120 000). This reuses `trackDistraction` and `slimeMood` as they are, so `slime.ts` is not edited.

`src/pages/demoMode.ts` (edge, one line):

```ts
export const DEMO = typeof window !== 'undefined' && isDemoSearch(window.location.search)
```

Read once at module load, like the `DEV_TOOLS` check in `Shop.tsx`. Only these files import `DEMO`: `useTimer.ts`, `useGame.ts`, `supabase.ts`, `Home.tsx`, `App.tsx`.

## Per requirement

| Req | Change |
| --- | ------ |
| R1 | `isDemoSearch` and `DEMO`. |
| R2 | `useTimer.ts`: module constants `ORIGIN = Date.now()` and `now = () => scaledNow(Date.now(), ORIGIN, DEMO ? DEMO_SPEED : 1)`. The three existing `Date.now()` calls become `now()`. Those two lines hold the only `Date.now()` left in the file. The reducer stores `endsAtMs` in scaled time, so display, pause, resume and the end all stay consistent. |
| R3 | `Home.tsx`: the interval calls `trackDistraction(d, true, focus, distractionTickMs(1000, DEMO))`. The interval stays 1000 real ms. |
| R4 | New `src/components/DemoLabel.tsx` renders `<p className="demo-label">Demo Mode</p>`. `App.tsx` renders `{DEMO && <DemoLabel />}` right after `<NavBar>`, so Home and Shop both show it. The `.demo-label` rule goes in `src/styles/components.css`. |
| R5 | `useGame.ts`: `load(demo = DEMO)` and a new exported `persist(game, demo = DEMO)` use `saveKeysFor(demo)`. `keepDamaged(raw, damagedKey)` takes the prefix. The save effect calls `persist(game)`. Existing calls `load()` and the existing test keep working. |
| R6 | `supabase.ts`: `export const supabase = !DEMO && config && window.location.protocol.startsWith('http') ? createClient(...) : null`. With null, `useCloudSave` effects return early, `Account` renders nothing (`cloud.enabled` is false) and no request is made. |
| R7 | `Home.tsx`: `{!DEMO && <DesktopLinkControls link={desktop} onLaunch={onLaunchDesktop} />}`. `App.tsx` `requestLaunch` is then never called. |
| R8 | No file under `src/room/` changes. |
| R9 | Every branch above falls back to the old value when `DEMO` is false. |
| R10 | No new dependency, asset or sound. |
| R11 | README section, see below (step U1). |

## UI direction (kept from the design system)

The label is plain text in `--font-body`, 14px or larger, `--bone` on `--wall`, a `var(--border)` frame, `border-radius: 0`, no shadow blur, no animation, no hover or focus style (it is not interactive). It never uses `--lamp` (it cannot be acted on), `--slime` or `--ember`. Spacing uses multiples of `--space`. It sits in normal flow under the nav bar, inside the 1120px page width, so it does not cover the room, the timer or the shop buttons.

## Edge cases

- Reload in Demo Mode: new origin, timer back to idle (same as today).
- Background tab: the reducer ends the phase on the next tick, as today; the scaled clock keeps running.
- `?demo` removed from the URL: the old save is untouched because it was never read or written.
- Storage blocked: `load` and `persist` keep their existing try/catch.

## Tests

- `src/core/demo.test.ts` and `src/core/demoMood.test.ts`: pure rules (fast-check for the clock, keys and mood).
- `src/pages/useTimer.demo.test.ts`, `useGame.demo.test.ts`, `supabase.demo.test.ts`, `Home.demo.test.ts`, `src/components/DemoLabel.test.ts`: edges. The test environment is node, so these use stubbed `window`, `vi.resetModules`, `vi.mock('@supabase/supabase-js')`, `renderToStaticMarkup` and source-text checks, as the existing page tests do.
- `src/pages/demoCoverage.test.ts`: final review (see tasks).

## README text for step U1

Add this section to `README.md` after "Commands":

```md
## Demo Mode

For judges and the demo video. Open the site with `?demo` in the address, for example `http://localhost:5173/?demo`.

- Study timer and breaks run 6 times faster (a 25 minute session ends in about 4 minutes).
- The slime turns angry after about 5 seconds of looking away or being away.
- A "Demo Mode" label shows on Home and Shop.
- Progress is saved under its own key (`studySlime.demo.save`). Your normal save is never read or changed.
- Sign-in is hidden and nothing is sent to Supabase. The desktop launch button is hidden.
- The camera works the same: it asks first, offers "Start without webcam", and video never leaves your device.
- Add `&dev` (`?demo&dev`) to get the "Add 100 coins" button in the Shop.

Without `?demo` the app behaves as usual.
```
