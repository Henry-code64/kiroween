# Slime blink: design

## Where it fits
```
SLIME PIXEL/eyes/eye closed {1,2}.png
   -> scripts/make-slime-assets.py (part "eye-closed")
   -> src/assets/slime/eye-closed-{1,2}.png
   -> allSlimeParts() -> preloadSlime() (src/room/slimeArt.ts, unchanged)

useSlime.ts (timers, Math.random) --blinking: boolean--> slimeLayers() (pure) --> SlimeLook.layers
```
`RoomCanvas.tsx` and `slimeArt.ts` need no change. They already draw whatever layer names `slimeLayers` returns and preload whatever `allSlimeParts` lists.

## Pure core (`src/core/slime.ts`)
```ts
export const BLINK_WAIT_MIN_MS = 3000
export const BLINK_WAIT_MAX_MS = 6000
export const BLINK_HOLD_MS = 150

/** Wait before the next blink, in [3000, 6000). `rand` returns numbers in [0, 1). */
export function nextBlinkDelay(rand: () => number): number

/** Blinks happen only while idle or happy. */
export function canBlink(mood: Mood): boolean
```
- `nextBlinkDelay` copies the clamp used by `nextWalkDelay`: `min + Math.min(0.999999, Math.max(0, r)) * (max - min)`. A non-finite `r` is treated as 0.
- `slimeLayers` gets a new last parameter `blinking = false`. The eye part becomes `blinking && canBlink(mood) ? 'closed' : EYES[mood]`. The check sits in `slimeLayers`, so a stray `blinking = true` in `angry`, `sad` or `gifting` cannot draw closed eyes. Facing away already skips the face parts, so the blink adds nothing there.
- `allSlimeParts` adds `'eye-closed'` to the parts list. Its other lines are unchanged.
- Existing calls pass five or six arguments and keep working because the new one has a default.

## Art script (`scripts/make-slime-assets.py`)
One line in `PARTS`, next to the other eyes:
```py
"eye-closed": "eyes/eye closed {n}.png",
```
The pattern has a space before `{n}`, matching the real file names. The final print counts parts, so it reads 38 instead of 36.

## Hook (`src/room/useSlime.ts`)
New state `const [blinking, setBlinking] = useState(false)` and one effect:
```ts
useEffect(() => {
  if (reduced || !active || !canBlink(mood)) return
  let wait: ReturnType<typeof setTimeout>
  let hold: ReturnType<typeof setTimeout>
  const schedule = () => {
    wait = setTimeout(() => {
      setBlinking(true)
      hold = setTimeout(() => { setBlinking(false); schedule() }, BLINK_HOLD_MS)
    }, nextBlinkDelay(Math.random))
  }
  schedule()
  return () => { clearTimeout(wait); clearTimeout(hold); setBlinking(false) }
}, [reduced, active, mood])
```
- It depends only on `reduced`, `active` and `mood`. Changing a mood, hiding the slime or unmounting runs the cleanup, which clears both timers and opens the eyes. A new mood in `idle` or `happy` starts a fresh wait.
- It writes only `blinking`. It does not touch `walk`, `variant` or `frame`, and none of the walk, mouth or frame effects list `blinking` as a dependency. So a blink cannot restart the walk wait, the walk step interval or the idle mouth swap. The re-render it causes is cheap and does not re-run those effects.
- The result passes `blinking` to `slimeLayers(mood, step ?? walk.facing, frame, variant, worn, false, blinking)`. The sixth argument, `holding`, is `false` here, which is its default today.
- With reduced motion the effect returns before any timer is created, so `blinking` stays false.
- Facing is not an input to the effect. A blink that fires while the slime walks away just has no visible effect, which keeps the hook free of facing logic.

## Why this shape
| Choice | Reason |
| --- | --- |
| Rule in `slimeLayers`, not only in the hook | The core test can prove "never in angry, sad, gifting, or from behind" without a DOM. |
| One effect with two chained timeouts | Same pattern as the idle mouth swap, one cleanup, no interval drift. |
| `blinking` as boolean state, not a layer name | Core decides what the art is. The hook only decides when. |
| Timer not paused by facing | Keeps the hook small. The cost is a blink lost while facing away, which nobody sees. |

## Tests (`src/core/slime.test.ts`, next to the existing ones)
Written first, and they fail until the code exists.
1. `nextBlinkDelay(() => 0)` is 3000. `nextBlinkDelay(() => 0.999999)` is below 6000. Property: any double in [0, 1], plus `NaN`, `-1` and `2`, gives a value in [3000, 6000).
2. `slimeLayers('idle', 'downLeft', 1, v, [], false, true).layers` equals the not-blinking list with `eye-neutral-1` replaced by `eye-closed-1`. Same for `happy`, and for frame 2.
3. For `angry`, `sad` and `gifting`, and every facing, the blinking and not-blinking results are equal.
4. Facing `upRight` or `upLeft` with `blinking = true` gives the same layers as without, with no `eye-` entry.
5. Property: for any mood, facing, frame, worn list and `blinking`, every layer ends with `-<frame>`, and the result differs from the not-blinking one in at most the eye entry.
6. `allSlimeParts()` contains `eye-closed-1` and `eye-closed-2`. The existing loop over `allSlimeParts()` proves the files exist.

## Manual check (hook, no DOM test setup)
- `npm run dev`, watch the room slime: a blink about every 3 to 6 seconds, about a tenth of a second long, in idle and while focused.
- Start a walk (Demo Mode or wait). It walks without a hitch while blinking.
- DevTools, Rendering, emulate `prefers-reduced-motion: reduce`, reload: no blink.
- Trigger angry or sad (Demo Mode): eyes stay angry or crying, never closed.
- In the Performance or React profiler panel, check that no timers remain after leaving the Home page.
