# Implementation Plan: Study Slime Pomodoro

## Overview

The design uses JavaScript, so all tasks use vanilla JavaScript with no build step. The work starts with a pure logic module (`slime-logic.js`) and its property tests. Then it adds the layout and the DOM/IO shell (`kiroween.js`), and wires everything together. Property tests use `node:test` and fast-check. Each property test goes in its own file under `tests/props/`, named `pN.test.js`. Each carries the tag comment `// Feature: study-slime-pomodoro, Property N: <text>` and runs at least 100 times.

## Tasks

- [x] 1. Set up project scaffolding and test tooling
  - [x] 1.1 Add root tooling, README, and test folders
    - Create a root `package.json` with `fast-check` as a devDependency and a `test` script (`node --test tests/`)
    - Create `tests/` and `tests/props/`
    - Create a root `README.md` documenting `python3 -m http.server 8000` and the URL `http://localhost:8000`
    - _Requirements: 1.2_

- [x] 2. Implement the pure logic module `slime-logic.js`
  - [x] 2.1 Create constants and basic helpers
    - Create `slime-logic.js` that exports to `window.SlimeLogic` and to `module.exports` when `module` exists
    - Define the constants from the design (`CONFIDENCE_THRESHOLD`, `DISTRACTION_LIMIT_MS`, `STUDY_CLASSES`, `SLIME_ANIM`, `ACCESSORIES`, `STORAGE_KEY`)
    - Implement `formatTime`, `validateDuration`, `acceptDetection`, `slimeAnimationFor`, `counterText`, and `createState`
    - `createState` returns `detectedClass = null` and slime `idle`, so `idle_smile.gif` is the default animation before any class is detected
    - _Requirements: 3.1, 3.2, 3.7, 3.8, 4.1, 4.5, 4.6, 8.8, 9.1, 9.5_

  - [ ]* 2.2 Write property test for time formatting
    - **Property 1: Time formatting**
    - **Validates: Requirements 3.1**

  - [ ]* 2.3 Write property test for detection acceptance
    - **Property 6: Detection acceptance by confidence**
    - **Validates: Requirements 4.1, 4.5, 4.6**

  - [ ]* 2.4 Write property test for the accessory counter text
    - **Property 17: Accessory counter text**
    - **Validates: Requirements 8.8**

  - [x] 2.5 Implement session, distraction, and duration reducers
    - Implement `startSession`, `tick`, `completeSession`, `setDetectedClass`, `setCameraLive`, and `setDuration`
    - Keep `sessionDurationMin` separate from `durationMin` so a running session is unaffected by duration changes
    - Accumulate distraction only while `running`, the camera is live, and the class is `distracted`
    - `setCameraLive(true)` applies no stability delay or debounce, so the next `distracted` tick adds to the retained `distractionMs`
    - Complete the session at 0 with slime `reward` and a frozen `distractionMs`
    - _Requirements: 3.3, 3.4, 3.6, 3.7, 4.3, 4.4, 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 7.1, 7.2_

  - [ ]* 2.6 Write property test for the countdown
    - **Property 2: Countdown decreases one second per tick**
    - **Validates: Requirements 3.3**

  - [ ]* 2.7 Write property test for ignored start
    - **Property 3: Start is ignored while a session is active**
    - **Validates: Requirements 3.4**

  - [ ]* 2.8 Write property test for session completion
    - **Property 4: Session completes exactly at zero**
    - **Validates: Requirements 3.6, 7.1**

  - [ ]* 2.9 Write property test for duration validation
    - **Property 5: Duration validation and next-session scope**
    - **Validates: Requirements 3.7, 3.8**

  - [ ]* 2.10 Write property test for study class handling
    - **Property 7: Study class restores idle and clears distraction**
    - **Validates: Requirements 4.3, 4.4, 5.2, 5.4**

  - [ ]* 2.11 Write property test for distraction accumulation
    - **Property 8: Distraction accumulation and angry threshold**
    - **Validates: Requirements 5.1, 5.3**

  - [ ]* 2.12 Write property test for frozen distraction
    - **Property 9: Distraction is frozen when it should not accumulate**
    - **Validates: Requirements 5.5, 5.6, 5.7, 6.6**

  - [ ]* 2.13 Write property test for completion
    - **Property 13: Completion freezes distraction and exits angry**
    - **Validates: Requirements 7.2**

  - [x] 2.14 Implement end-session and animation-finished reducers
    - Implement `requestEnd`, `cancelEnd`, `confirmEnd`, and `animationFinished`
    - `requestEnd` is valid only from `running`
    - `confirmEnd` resets the timer and distraction, sets slime `sad`, and leaves the collection unchanged
    - _Requirements: 3.5, 6.1, 6.3, 6.4, 6.5, 6.6, 6.7, 9.3, 9.4_

  - [ ]* 2.15 Write property test for the confirmation dialog
    - **Property 10: Confirmation dialog pauses and cancel restores**
    - **Validates: Requirements 6.1, 6.3**

  - [ ]* 2.16 Write property test for confirmed early end
    - **Property 11: Confirmed early end**
    - **Validates: Requirements 3.5, 6.4, 6.5**

  - [ ]* 2.17 Write property test for invalid end requests
    - **Property 12: End request is ignored in invalid states**
    - **Validates: Requirements 6.7**

  - [ ]* 2.18 Write property test for one-shot animations
    - **Property 18: One-shot animations return to idle**
    - **Validates: Requirements 9.3, 9.4**

  - [x] 2.19 Implement reward selection and collection persistence helpers
    - Implement `pickReward`, `applyReward`, `serializeCollection`, and `parseCollection`
    - `parseCollection` returns `[]` for null, bad JSON, non-arrays, unknown ids, or duplicates, and never throws
    - _Requirements: 7.3, 7.4, 7.5, 8.3, 8.4, 8.5, 8.7_

  - [ ]* 2.20 Write property test for reward selection
    - **Property 14: Reward selection picks a locked accessory**
    - **Validates: Requirements 7.3, 7.4, 7.5**

  - [ ]* 2.21 Write property test for the persistence round trip
    - **Property 15: Collection persistence round trip**
    - **Validates: Requirements 8.3, 8.4, 8.7**

  - [ ]* 2.22 Write property test for corrupt storage
    - **Property 16: Corrupt storage yields an empty collection**
    - **Validates: Requirements 8.5**

- [x] 3. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 4. Build the page markup and layout
  - [x] 4.1 Rework `index.html` and `style.css`
    - Add `main#slime-stage` with a positioned wrapper holding `<img id="slime">` and an accessory container
    - Add the timer panel (top-left) with time display, duration input, Start and End buttons, and an error area
    - Add the camera panel (bottom-right) with the video/canvas, class label, and `#status`
    - Add `#toast`, `#accessory-count`, and a `<dialog>` with "Yes, end session" and "Keep studying" buttons
    - Load `slime-logic.js` before `kiroween.js`, and keep the existing CDN scripts
    - Use a 100vw x 100vh grid with `overflow: hidden`, fixed corner panels 16px from the edges, and `clamp()` sizes
    - Make accessory images `position:absolute; inset:0; width:100%; height:100%`
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 6.2, 8.1, 8.8_

- [x] 5. Implement the DOM/IO shell in `kiroween.js`
  - [x] 5.1 Implement boot, model loading, and camera setup
    - Show the "open via localhost" message and skip model loading when `location.protocol === "file:"`
    - Load the model from `./ai%20detection/my-pose-model/` with a 10-second timeout
    - On failure, HEAD-check `model.json`, `metadata.json`, and `weights.bin` to name the failing path, and re-enable Start
    - Call `webcam.setup()` only after the model loads, and show distinct "denied" and "no webcam found" messages
    - Keep the timer usable without a camera
    - Build asset paths with `encodeURI`
    - _Requirements: 1.1, 1.3, 1.4, 1.5, 1.6, 4.7_

  - [x] 5.2 Implement the detection loop, tick scheduler, and camera-loss handling
    - Run a `requestAnimationFrame` loop that calls `predict`, `acceptDetection`, and `setDetectedClass`
    - Show "no class detected" until a class is accepted, and update the label on change
    - Run a 250 ms `setInterval` that computes `dtMs` from `performance.now()` and calls `tick`
    - Show the countdown as `ceil(remainingMs/1000)` via `formatTime`
    - Handle the video track `ended` event with `setCameraLive(false)` and a camera-lost message, and poll for recovery every 1 s
    - On recovery, call `setCameraLive(true)` and remove the camera-lost message within 2 s, with no debounce or stability delay, so distraction time resumes from the retained value as soon as classification resumes
    - Create the initial state with `createState` so the slime shows `idle_smile.gif` and the camera panel shows "no class detected" at startup
    - Wire the Start button and the duration input with error text
    - _Requirements: 3.2, 3.3, 3.4, 3.7, 3.8, 4.1, 4.2, 4.6, 5.1, 5.6, 5.7_

  - [x] 5.3 Implement slime and accessory rendering
    - Render the slime from state using a preloaded `Image()`, with a `?t=` cache-buster so the GIF restarts at frame 1
    - Preload every slime and accessory image at startup, and treat both an `error` event (network failure) and a `decode()` rejection (rendering failure) as a failed image request
    - On any failed image request, show an error in `#toast` naming the failed file path, and keep the other features usable
    - For a slime GIF failure, keep the last displayed frame and the new state, and swap `src` only after a successful preload
    - Record failed slime paths in a `failedAnimations` set
    - When the slime enters a state whose path is in `failedAnimations`, re-run the preload; on success remove the path from the set and display the animation, on failure keep the last frame and show the error again
    - Show `idle_smile.gif` at startup before any class is detected
    - Schedule `animationFinished` using a table of one-shot GIF durations
    - Render the accessory overlays and update `#accessory-count`
    - _Requirements: 1.7, 1.8, 4.3, 4.4, 4.6, 5.3, 5.4, 6.8, 8.1, 8.2, 8.8, 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7_

  - [x] 5.4 Wire the confirm dialog, rewards, and persistence
    - Open the dialog on End click with `requestEnd`, and handle the confirm and cancel buttons
    - On completion, call `pickReward` and `applyReward`, show the unlock message or the "all unlocked" message for 3 seconds or longer, and write to `localStorage` inside try/catch
    - Compute `next = applyReward(collection, id)` and commit it to state only after `localStorage.setItem` succeeds
    - On a write failure, discard `next` so the collection is unchanged and the accessory is not unlocked, and show "reward could not be saved"
    - Leave the reward animation and the distraction-time freeze applied on a write failure
    - On startup, load the collection with `parseCollection` and render it
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.7, 6.8, 7.3, 7.4, 7.5, 7.6, 8.3, 8.4, 8.5, 8.6_

  - [ ]* 5.5 Write unit tests for the shell
    - Cover the initial 25:00 display, the camera panel class text, and the "no class detected" state
    - Cover the dialog's single confirm and cancel buttons
    - Cover the startup default: slime `idle` and "no class detected" before any detection
    - Cover `localStorage.setItem` throwing at completion: collection unchanged, accessory not unlocked, save-failed message shown, slime stays `reward`, `distractionMs` frozen
    - Cover a missing sad GIF and the all-unlocked message, using stubs and fake timers
    - Cover both failed image kinds (network `error` and `decode()` rejection) for a slime GIF and an accessory PNG, each showing a message naming the path
    - Cover retry: fail the angry GIF once, leave the state, re-enter it with the stub succeeding, and check the GIF is displayed
    - Cover camera recovery: after `setCameraLive(false)` then `true`, the next distracted tick adds to the retained `distractionMs` with no delay
    - _Requirements: 1.8, 3.2, 4.2, 4.6, 5.7, 6.2, 6.8, 7.5, 7.6, 8.6, 9.7_

  - [ ]* 5.6 Write a smoke test for served assets
    - Add a script that serves the workspace root and checks that `index.html`, `model.json`, `metadata.json`, `weights.bin`, every GIF in `SLIME_ANIM`, and every accessory PNG return HTTP 200 at their encoded paths
    - _Requirements: 1.1, 1.2, 1.7_

- [x] 6. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP.
- Each task references specific requirements for traceability.
- Property tests cover `slime-logic.js` only. Layout, camera, and model behavior need a manual browser check.
- `smile_to_shock.gif` is not on disk and no requirement uses it, so it is omitted. Requirement 6.4 and 9.1 refer to `smile_to_sad_angry.gif`, which is mapped to `smile_to_angry_frown.gif`.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["2.1", "4.1"] },
    { "id": 2, "tasks": ["2.2", "2.3", "2.4", "2.5"] },
    { "id": 3, "tasks": ["2.6", "2.7", "2.8", "2.9", "2.10", "2.11", "2.12", "2.13", "2.14"] },
    { "id": 4, "tasks": ["2.15", "2.16", "2.17", "2.18", "2.19"] },
    { "id": 5, "tasks": ["2.20", "2.21", "2.22", "5.1"] },
    { "id": 6, "tasks": ["5.2"] },
    { "id": 7, "tasks": ["5.3"] },
    { "id": 8, "tasks": ["5.4"] },
    { "id": 9, "tasks": ["5.5", "5.6"] }
  ]
}
```
