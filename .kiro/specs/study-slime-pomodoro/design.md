# Design Document

## Overview

Study Slime Pomodoro extends the root vanilla app (`index.html`, `style.css`, `kiroween.js`). It adds a Pomodoro timer, a webcam panel with pose detection, and a full-screen slime pet that reacts to study behavior. It uses no build step and no framework. The page is served by a static server from the workspace root.

Key design decisions:

| Decision | Rationale |
| --- | --- |
| Split code into a pure logic module (`slime-logic.js`) and a DOM/IO shell (`kiroween.js`). | Timer formatting, distraction tracking, slime state, reward selection, and persistence parsing are deterministic. Keeping them free of DOM, clocks, and camera access lets them be tested in Node with property-based tests. |
| Drive time from an injected tick (`dtMs`) instead of reading `Date.now()` inside logic. | Makes the logic testable and avoids drift: the shell computes elapsed time from `performance.now()` and feeds it in. |
| One `AppState` object updated by pure reducer functions; the shell renders from state. | Keeps the slime, timer, and dialog consistent, and prevents two animations showing at once (Req 9.2). |
| Serve with `python3 -m http.server 8000` from the workspace root. | Python 3 is preinstalled on macOS, and no `package.json` is needed at the root. Documented in a root `README.md`. |
| Model URL changed to `./ai%20detection/my-pose-model/`. | The model lives in `ai detection/my-pose-model/`; the current `./my-pose-model/` path fails (Req 1.1). |
| Asset paths are built with `encodeURI`. | Directory and file names contain spaces (`slime animation copy/`, `Slime customisation/`). |
| Use the existing CDN scripts (TF.js 1.3.1, `@teachablemachine/pose@0.8`). | Already present and working with this model format. |

### Asset name discrepancies (resolved here)

`requirements.md` lists asset names that do not all exist on disk. The design maps them to the files that exist. Requirements 6.4 and 9.1 refer to the sad animation by its listed name; the implementation uses the file below.

| Requirements name | File used |
| --- | --- |
| `smile_to_sad_angry.gif` (sad) | `smile_to_angry_frown.gif` |
| `smile_to_shock.gif` | Not on disk. Not used by any requirement; omitted from the preload list. |
| `Untitled4 8.png`, `Untitled4 9.png`, `Untitled4 10.png` | `Headphone.png`, `hat.png`, `love.png` |

All three mappings live in one `ASSETS` constant, so the names can be corrected in one place if files are renamed.

## Architecture

```mermaid
flowchart LR
    subgraph Shell["kiroween.js (DOM / IO shell)"]
        Boot[Bootstrap + file:// check]
        Cam[Camera + Model loader]
        Loop[Detection loop]
        Clock[Tick scheduler]
        UI[Renderer]
        Store[localStorage adapter]
    end
    subgraph Core["slime-logic.js (pure)"]
        Fmt[formatTime / validateDuration]
        Cls[acceptDetection]
        Dist[distraction reducer]
        Sess[session reducer]
        SlimeSM[slime state machine]
        Reward[pickReward]
        Coll[serialize / parse collection]
    end
    Cam --> Loop --> Cls
    Clock --> Sess
    Clock --> Dist
    Cls --> Dist
    Sess --> SlimeSM
    Dist --> SlimeSM
    Sess --> Reward --> Coll --> Store
    SlimeSM --> UI
    Sess --> UI
    Fmt --> UI
```

### Runtime flow

```mermaid
sequenceDiagram
    participant U as User
    participant S as Shell
    participant L as Logic
    U->>S: click Start
    S->>S: load model (10 s timeout), then webcam
    S->>L: startSession(state)
    loop every 1 s tick
        S->>L: tick(state, 1000)
        L-->>S: new state (time, distraction, slime)
    end
    loop each animation frame
        S->>L: acceptDetection(prevClass, predictions)
        L-->>S: current class
        S->>L: setDetectedClass(state, class)
    end
    alt remaining reaches 0
        L-->>S: status=completed, slime=reward
        S->>L: pickReward(collection, rng)
        S->>S: persist collection
    else End clicked
        S->>L: requestEnd, then confirmEnd or cancelEnd
    end
```

### File layout

| File | Role |
| --- | --- |
| `index.html` | Layout containers, duration input, start/end buttons, confirm dialog, script tags. |
| `style.css` | CSS grid/fixed layout for the three regions (Req 2). |
| `slime-logic.js` | New. Pure functions, exported to `window.SlimeLogic` and to `module.exports` when `module` exists, so Node tests can `require` it. |
| `kiroween.js` | Existing file, reworked into the shell: model/camera, loop, tick, rendering, storage. |
| `tests/` | New. Property and unit tests (see Testing Strategy). |
| `README.md` | New. Documents the one serve command. |

### Layout (Req 2)

`body` is a CSS grid sized `100vw x 100vh` with `overflow: hidden`.

- Slime main area: `main#slime-stage` fills the viewport, with padding that reserves the corners. It uses `width: 60vw+` and `height: 60vh+` and centers the slime image (`object-fit: contain`).
- Timer panel: `position: fixed; top: 16px; left: 16px` (within the 24 px limit).
- Camera panel: `position: fixed; bottom: 16px; right: 16px`, a different corner from the timer.
- Panel sizes use `clamp()` (for example camera width `clamp(160px, 18vw, 320px)`) so panels never overlap the slime area's bounding box at 1024x600 and above. 1024x600 is the minimum supported size, and the 60% width and height rule applies exactly at that size (Req 2.1, 2.5). Below 1024x600 the stage shrinks below 60% via `min()`/`calc()` against the corner panel sizes, and `overflow: hidden` prevents scrollbars (Req 2.5).
- Re-layout is pure CSS, so it completes within one frame, well inside 300 ms.

## Components and Interfaces

### Constants

```js
const CONFIDENCE_THRESHOLD = 0.7;
const DISTRACTION_LIMIT_MS = 120000;
const DEFAULT_DURATION_MIN = 25;
const MIN_DURATION_MIN = 1, MAX_DURATION_MIN = 120;
const DISTRACTED_CLASS = "distracted";
const STUDY_CLASSES = ["study 1", "thinking", "thinking 2", "study left hand", "think left hand"];
const SLIME_ANIM = {
  idle:   "slime animation copy/idle_smile.gif",
  angry:  "slime animation copy/smile_to_angry.gif",
  sad:    "slime animation copy/smile_to_angry_frown.gif",
  reward: "slime animation copy/smile_to_happy_closed.gif",
};
const ACCESSORIES = [
  { id: "headphone", name: "Headphones", src: "Slime customisation/Headphone.png" },
  { id: "hat",       name: "Hat",        src: "Slime customisation/hat.png" },
  { id: "love",      name: "Love",       src: "Slime customisation/love.png" },
];
const STORAGE_KEY = "studySlime.accessories.v1";
```

Class names from the model's metadata are trimmed before comparison, because the existing code already trims them.

### slime-logic.js (pure interface)

| Function | Signature | Behavior |
| --- | --- | --- |
| `formatTime` | `(totalSeconds:int) -> "MM:SS"` | Zero-padded; minutes up to 120 (Req 3.1). |
| `validateDuration` | `(raw:any) -> {ok:true,minutes}\|{ok:false,error}` | Accepts only whole numbers 1..120 (as a number or digit string). Rejects empty, non-numeric, fractional, out of range (Req 3.7, 3.8). |
| `acceptDetection` | `(prevClass:string\|null, predictions:[{className,probability}]) -> string\|null` | Picks the highest-probability class. Returns it if probability >= 0.7, else `prevClass` (Req 4.1, 4.5, 4.6). |
| `createState` | `(durationMin, collection) -> AppState` | Initial idle state with `detectedClass = null` and slime `idle`, so `idle_smile.gif` is the default animation at startup before any class is detected (Req 4.6, 9.5). |
| `startSession` | `(state) -> AppState` | No-op unless status is `idle`, `completed`, or `ended`. Sets `remainingMs = durationMin*60000`, status `running`, `distractionMs = 0`, slime `idle` (Req 3.3, 3.4). |
| `tick` | `(state, dtMs) -> AppState` | While `running` and not paused: subtracts from `remainingMs`; if `detectedClass === "distracted"` and the camera is live, adds to `distractionMs`; sets slime `angry` once `distractionMs > 120000`; completes the session at 0 (Req 5.1, 5.3, 5.5, 5.6, 3.6). |
| `setDetectedClass` | `(state, cls) -> AppState` | Stores the class. If the class is a Study_Class, resets `distractionMs` to 0 and, when slime is `angry` or `idle` during a running session, sets slime `idle` (Req 4.4, 5.2, 5.4). |
| `setCameraLive` | `(state, live:boolean) -> AppState` | Freezes or resumes distraction accumulation. Setting `live = true` applies no stability delay or debounce: the next tick with class `distracted` adds to the retained `distractionMs` (Req 5.6, 5.7). |
| `requestEnd` | `(state) -> AppState` | Valid only when `running` and no dialog open: sets `status = "confirming"` (timer paused, distraction frozen). Otherwise returns the state unchanged (Req 6.1, 6.6, 6.7). |
| `cancelEnd` | `(state) -> AppState` | `confirming` -> `running`, same `remainingMs` (Req 6.3). |
| `confirmEnd` | `(state) -> AppState` | `confirming` -> `ended`; `remainingMs = durationMin*60000`; `distractionMs = 0`; slime `sad`; collection unchanged (Req 6.4, 6.5). |
| `completeSession` | `(state) -> AppState` | Internal to `tick`: status `completed`, `remainingMs = 0`, slime `reward`, `distractionMs` frozen (Req 3.6, 7.1, 7.2). |
| `animationFinished` | `(state, which) -> AppState` | If slime is `sad` or `reward` and `which` matches, returns slime to `idle` (Req 9.3, 9.4). |
| `setDuration` | `(state, raw) -> {state, error?}` | Applies `validateDuration`; updates `durationMin` for the next session only. A running session keeps its `remainingMs` (Req 3.7, 3.8). |
| `pickReward` | `(collection:string[], rng:()=>number) -> string\|null` | Chooses uniformly among locked accessory ids using `Math.floor(rng()*N)`. Returns `null` if all are unlocked (Req 7.3, 7.5). |
| `applyReward` | `(collection, id) -> string[]` | Appends `id` if absent, so each id appears at most once (Req 7.4). |
| `serializeCollection` | `(string[]) -> string` | `JSON.stringify` of the ordered id array. |
| `parseCollection` | `(raw:string\|null) -> string[]` | Returns `[]` for null, unparsable JSON, a non-array, any unknown id, or duplicates (Req 8.5). |
| `slimeAnimationFor` | `(slimeState) -> path` | Table lookup in `SLIME_ANIM` (Req 9.1). |
| `counterText` | `(collection) -> "n / total"` | (Req 8.8). |

### Shell responsibilities (kiroween.js)

| Concern | Design | Requirements |
| --- | --- | --- |
| Boot | If `location.protocol === "file:"`, show instruction message to use `http://localhost:8000` and do not wire model loading. | 1.6 |
| Model load | `Promise.race([tmPose.load(...), timeout(10000)])`. On failure, show the failing path (`model.json` / `metadata.json`) and re-enable Start. Weights load inside `tmPose.load`; each of the three files is pre-checked with `fetch(url, {method:"HEAD"})` on failure to name the failing path. | 1.1, 1.3, 1.4 |
| Camera | `webcam.setup()` after model load. `NotAllowedError` -> "denied"; `NotFoundError`/`OverconstrainedError` -> "no webcam found". The Pomodoro timer stays usable without a camera. | 1.5, 4.7 |
| Camera loss | Listen to the video track `ended` event; call `setCameraLive(false)`, show camera-lost message; poll `webcam.webcam.srcObject` active state every 1 s to detect recovery, then call `setCameraLive(true)` and remove the message. Distraction time resumes immediately from the retained value, with no stability delay, as soon as classification resumes and the class is `distracted`. | 5.6, 5.7 |
| Detection loop | `requestAnimationFrame` loop as in the current file. Each frame: `predict` -> `acceptDetection` -> `setDetectedClass`. Camera panel text updates on class change; shows "no class detected" until a class is accepted. | 4.1, 4.2, 4.6 |
| Tick | `setInterval(250)`. Elapsed time is computed from `performance.now()` deltas and passed as `dtMs`, so the countdown shows 1 s steps with no drift. The displayed value is `ceil(remainingMs/1000)`. | 3.3, 5.1 |
| Slime render | A single `<img id="slime">` whose `src` is set from `slimeAnimationFor(state.slime)` with a cache-busting `?t=` query on state change so the GIF restarts at frame 1. Accessory `<img>` elements sit in the same positioned wrapper with `position:absolute; inset:0; width:100%; height:100%`, so they match the slime box exactly and never unmount on slime change. | 8.1, 8.2, 9.1, 9.2 |
| Animation end | GIFs expose no end event. The shell sets a timeout equal to the known duration of each one-shot GIF (a constant table, measured once from the files) and then calls `animationFinished`. | 9.3, 9.4 |
| Asset errors | Every slime and accessory image is loaded through a preload `Image()` that resolves on `onload` and then `decode()`. An `error` event (network failure) or a `decode()` rejection (rendering failure) both count as a failed image request and show a message naming the failed path. On slime load failure, the previous frame stays and the new slime state is kept (the visible `src` is only swapped after a successful preload). The failed path is added to a `failedAnimations` set. | 1.7, 1.8, 6.8, 9.6 |
| Failed animation retry | When the slime enters a state, the shell checks `failedAnimations` for that state's path. If present, it re-runs the preload. On success it removes the path from the set and displays the animation; on failure it keeps the last frame and shows the error again. | 9.7 |
| Confirm dialog | A `<dialog>` with one "Yes, end session" button and one "Keep studying" button. | 6.1-6.4 |
| Persistence | On reward, the shell computes `next = applyReward(collection, id)` and calls `localStorage.setItem(STORAGE_KEY, serializeCollection(next))` in try/catch. On success it commits `next` to state. On failure it discards `next`, so the collection stays unchanged and the accessory is not unlocked, and it shows "reward could not be saved". The reward animation and the distraction-time freeze already applied by `completeSession` stay as they are. At start, `parseCollection(localStorage.getItem(...))`. | 7.6, 8.3-8.6 |
| Messages | One `#toast` element; reward and "all unlocked" messages stay for 3 s or longer. | 7.4, 7.5 |
| Counter | `#accessory-count` shows "unlocked / total". | 8.8 |
| Local server | `README.md` documents `python3 -m http.server 8000`. | 1.2 |

## Data Models

```ts
type SlimeState = "idle" | "angry" | "sad" | "reward";
type SessionStatus = "idle" | "running" | "confirming" | "completed" | "ended";

interface AppState {
  durationMin: number;          // 1..120, default 25
  status: SessionStatus;
  remainingMs: number;          // 0..durationMin*60000
  sessionDurationMin: number;   // duration captured at session start
  detectedClass: string | null; // trimmed class name, null until accepted
  cameraLive: boolean;
  distractionMs: number;        // continuous distraction time
  slime: SlimeState;
  collection: string[];         // ordered unlocked accessory ids
}
```

Notes:

- `sessionDurationMin` keeps a running session unaffected when the user changes `durationMin` (Req 3.7). The input is disabled while a session runs as an additional guard.
- Distraction accumulates only when `status === "running"`, `cameraLive`, and `detectedClass === "distracted"`. Every other case leaves `distractionMs` unchanged, except a Study_Class detection (reset to 0) or a session ending (reset to 0, except on completion, where it is frozen per Req 7.2).
- The angry state is entered only when `distractionMs > DISTRACTION_LIMIT_MS` and is left only on a Study_Class detection, a completed session, or an ended session.
- Persisted form: `localStorage["studySlime.accessories.v1"]` = JSON array of accessory ids, in unlock order, for example `["hat","love"]`.

### State transitions

```mermaid
stateDiagram-v2
    [*] --> idle
    idle --> running: start
    running --> confirming: End clicked
    confirming --> running: cancel
    confirming --> ended: confirm
    running --> completed: remaining = 0
    ended --> running: start
    completed --> running: start
```

```mermaid
stateDiagram-v2
    [*] --> idleAnim
    idleAnim --> angry: distraction > 120 s
    angry --> idleAnim: Study_Class detected
    idleAnim --> sad: early end confirmed
    idleAnim --> reward: session completed
    angry --> sad: early end confirmed
    angry --> reward: session completed
    sad --> idleAnim: animation finished
    reward --> idleAnim: animation finished
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

Properties cover the pure logic in `slime-logic.js`. Layout, DOM, camera, model loading, and image behavior are covered by example and smoke tests instead. After reflection, overlapping criteria were merged: 4.3/4.4/5.4 into Property 6, 6.1/6.3/6.6 into Property 9, 6.4/6.5 into Property 10, 8.3/8.4/8.7 into Property 14.

### Property 1: Time formatting

For any integer number of seconds from 0 to 7200, `formatTime` returns a string matching `^\d{2}:\d{2}$` with seconds from 00 to 59, and parsing it back as `minutes*60 + seconds` returns the original value.

**Validates: Requirements 3.1**

### Property 2: Countdown decreases one second per tick

For any valid duration and any tick count `k` not exceeding the session length in seconds, a started session after `k` one-second ticks has `remainingMs = duration*60000 - k*1000`.

**Validates: Requirements 3.3**

### Property 3: Start is ignored while a session is active

For any state whose status is `running` or `confirming`, `startSession` returns a state equal to its input.

**Validates: Requirements 3.4**

### Property 4: Session completes exactly at zero

For any valid duration, ticking a running session until the elapsed time equals the duration yields status `completed`, `remainingMs = 0`, and slime `reward`; any further ticks leave the state unchanged. Before that point the status stays `running`.

**Validates: Requirements 3.6, 7.1**

### Property 5: Duration validation and next-session scope

For any input value, `validateDuration` accepts it if and only if it is a whole number from 1 to 120. For any rejected input, `setDuration` keeps the previous duration and returns an error. For any accepted input applied while a session is running, `remainingMs` and `sessionDurationMin` of that session are unchanged.

**Validates: Requirements 3.7, 3.8**

### Property 6: Detection acceptance by confidence

For any non-empty list of class predictions and any previous class (including none), `acceptDetection` returns the highest-probability class when its probability is at least 0.7, and returns the previous class otherwise.

**Validates: Requirements 4.1, 4.5, 4.6**

### Property 7: Study class restores idle and clears distraction

For any running state with any `distractionMs` and any slime state of `idle` or `angry`, `setDetectedClass` with any Study_Class gives slime `idle` and `distractionMs = 0`.

**Validates: Requirements 4.3, 4.4, 5.2, 5.4**

### Property 8: Distraction accumulation and angry threshold

For any sequence of tick durations applied to a running state with a live camera and detected class `distracted`, `distractionMs` equals the sum of the tick durations (starting from 0), and the slime state is `angry` if and only if that sum exceeds 120000 ms.

**Validates: Requirements 5.1, 5.3**

### Property 9: Distraction is frozen when it should not accumulate

For any state and any tick duration, if the status is not `running` (including `confirming`), or the camera is not live, or the detected class is not `distracted`, then `tick` leaves `distractionMs` unchanged. After the camera becomes live again with class `distracted`, accumulation continues from the retained value.

**Validates: Requirements 5.5, 5.6, 5.7, 6.6**

### Property 10: Confirmation dialog pauses and cancel restores

For any running state, `requestEnd` followed by any number of ticks leaves `remainingMs` and `distractionMs` unchanged, and `cancelEnd` then returns status `running` with the same `remainingMs`.

**Validates: Requirements 6.1, 6.3**

### Property 11: Confirmed early end

For any confirming state and any accessory collection, `confirmEnd` gives status `ended`, `remainingMs = durationMin*60000`, `distractionMs = 0`, slime `sad`, and a collection equal to the input collection.

**Validates: Requirements 3.5, 6.4, 6.5**

### Property 12: End request is ignored in invalid states

For any state whose status is not `running`, `requestEnd` returns a state equal to its input.

**Validates: Requirements 6.7**

### Property 13: Completion freezes distraction and exits angry

For any running state with any `distractionMs` (including values above the limit), when the session completes the resulting `distractionMs` equals its value at completion, and the slime state is `reward`, not `angry`.

**Validates: Requirements 7.2**

### Property 14: Reward selection picks a locked accessory

For any accessory collection and any random value in `[0, 1)`, if at least one accessory is locked, `pickReward` returns an id that is not in the collection, and for every locked accessory some random value selects it. If no accessory is locked, it returns `null`. Applying a reward with `applyReward` adds the id exactly once, and applying it again leaves the collection unchanged.

**Validates: Requirements 7.3, 7.4, 7.5**

### Property 15: Collection persistence round trip

For any ordered collection of distinct defined accessory ids (length 0 to the total count), `parseCollection(serializeCollection(c))` equals `c` with the same order.

**Validates: Requirements 8.3, 8.4, 8.7**

### Property 16: Corrupt storage yields an empty collection

For any arbitrary string, `null`, or JSON value that is not an array of distinct defined accessory ids, `parseCollection` returns `[]` and does not throw.

**Validates: Requirements 8.5**

### Property 17: Accessory counter text

For any accessory collection, `counterText` returns `"<n> / <total>"` where `n` is the collection size and `total` is the number of defined accessories.

**Validates: Requirements 8.8**

### Property 18: One-shot animations return to idle

For any state with slime `sad` or `reward`, `animationFinished` for the matching animation gives slime `idle`. For any state with slime `idle` or `angry`, `animationFinished` leaves the state unchanged.

**Validates: Requirements 9.3, 9.4**

## Error Handling

| Condition | Handling | Requirements |
| --- | --- | --- |
| Page opened via `file://` | Show instruction message, skip model load, keep timer usable. | 1.6 |
| Model file fails or exceeds 10 s | Show message with failed path, do not request camera, re-enable Start. | 1.4 |
| Camera denied or missing | Message states which case, within 2 s. Detector stops; timer stays usable; slime keeps its animation. | 1.5, 4.7 |
| Camera lost mid-session | Camera-lost message, `setCameraLive(false)`; recovery clears the message and resumes. | 5.6, 5.7 |
| Slime or accessory image fails to load (network or rendering) | Counted as a failed image request. Message naming the path. The slime keeps the last displayed frame and the new state. Other features keep working. | 1.8, 6.8, 9.6 |
| Slime enters a state whose animation failed earlier | Retry the load; display it on success. | 9.7 |
| Invalid duration | Error text "Enter a whole number of minutes from 1 to 120"; previous value kept. | 3.8 |
| Corrupt or unknown stored accessories | Silently start with an empty collection. | 8.5 |
| `localStorage` write fails on reward | Roll back the collection update and the unlock (collection unchanged); show "reward could not be saved". The reward animation and distraction-time freeze remain applied. | 7.6 |
| `localStorage` unavailable at read | Treated like a missing value. | 8.5 |
| Early end while the sad animation is missing | Session still ends and resets; slime displays idle. | 6.8 |

Errors go to a single `#toast` area, except the camera and model errors, which use `#status` so they stay visible.

## Testing Strategy

### Property-based testing applicability

PBT applies to `slime-logic.js`, which contains pure functions over generated inputs (parsers, state reducers, selection, serialization). It does not apply to layout, DOM rendering, camera, model loading, image loading, or `localStorage` failure behavior, which use example, smoke, and mock-based tests.

### Tooling

- Runner: Node's built-in `node:test` (no root `package.json` dependency beyond dev tools), or Vitest if the project adds a root `package.json`.
- Property library: [fast-check](https://fast-check.dev/). Properties are not implemented from scratch.
- Each property in this document is implemented by a single fast-check test with `numRuns: 100` or higher.
- Each test carries a tag comment in the form `// Feature: study-slime-pomodoro, Property N: <property text>`.
- Generators: durations `fc.integer({min:1,max:120})`; states built from a state arbitrary with consistent fields; class names from the six model classes plus arbitrary strings; predictions as arrays of `{className, probability}` with probabilities in `[0,1]`; collections as ordered subsets of defined accessory ids (`fc.shuffledSubarray`); rng values `fc.double({min:0,max:1,maxExcluded:true})`; invalid durations from `fc.oneof` of empty string, fractions, negatives, 0, 121+, and non-numeric strings.

### Unit and example tests

| Area | Test | Requirements |
| --- | --- | --- |
| Initial state | Timer shows 25:00 before first session. | 3.2 |
| Slime mapping | Each of the four slime states maps to its expected GIF path, and all paths exist on disk. | 9.1, 1.7 |
| Camera panel | With a stubbed webcam, class name text updates; "no class detected" before first acceptance. | 4.2, 4.6 |
| Dialog | Exactly one confirm and one cancel button with visible labels. | 6.2 |
| Storage failure | Stub `localStorage.setItem` to throw at session completion; collection is unchanged, no accessory is unlocked, the save-failed message appears, and the slime state stays `reward` with `distractionMs` frozen. | 7.6 |
| Missing sad GIF | Stub image error; session still ends and slime is idle. | 6.8 |
| Failed image kinds | Stub a network `error` and a `decode()` rejection for a slime GIF and an accessory PNG; each shows a message naming the path and counts as a failed request. | 1.8 |
| Retry failed animation | Fail the angry GIF once, leave the state, re-enter it with the stub succeeding; the GIF is displayed. | 9.7 |
| Startup default | Fresh state before any detection has slime `idle` and the camera panel shows "no class detected". | 4.6 |
| Camera recovery | After `setCameraLive(false)` then `true`, the next distracted tick adds to the retained `distractionMs` with no delay. | 5.7 |
| All unlocked message | Collection full at completion shows the all-unlocked message. | 7.5 |

### Smoke and integration tests

| Test | Requirements |
| --- | --- |
| `python3 -m http.server 8000` serves `index.html` within 5 s; `model.json`, `metadata.json`, `weights.bin`, every GIF, and every accessory PNG return HTTP 200 at their encoded paths. | 1.1, 1.2, 1.7 |
| Manual check in a browser: start, grant camera, confirm the six classes are detected and the slime reacts. | 1.3, 4.x, 5.x |
| Layout check at 1024x600, 1920x1080, and 3840x2160 using bounding-box assertions (Playwright or a manual DevTools check): slime area at least 60% of width and height, no overlaps, no scrollbars; below 1024x600 no overlaps and no scrollbars. | 2.1-2.5 |
| Accessory overlay boxes equal the slime image box and stay present across a state change. | 8.1, 8.2 |

### Timing requirements

Requirements with sub-second latency limits (for example 100 ms, 200 ms, 500 ms) are met by synchronous state updates and rendering in the same call, and a 250 ms tick. They are verified by manual inspection and by example tests with fake timers, not by property tests.
