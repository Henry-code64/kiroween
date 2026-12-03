# Rift transition: UI and UX design

Follows `.kiro/steering/design.md`. Nothing new is added to the tokens, fonts, assets or packages.

## What the player sees

A dark, jagged slit opens in the middle of the room, widens to about 90% of the room width, then closes again. It plays once, in 720ms (360ms open, 360ms close), over the room only. The room art and the slime are not redrawn or moved. The timer panel, buttons and nav are not touched.

It plays when the timer changes:
- idle to study (Start session)
- study to break
- break to study

It does not play on pause, resume, stop, study or break ending with no next phase, page changes, page load, or returning to Home while a session is already running.

## Look

- Hard edges only. The shape is a `clip-path: polygon()` with 10 points, jagged left and right edges. The open and closed shapes have the same point count, so the browser can step between them.
- Two layers: a rim in `--wall-light` and a core in `--shadow-hard`. No lamp, no slime green (the rift is not actionable, not a reward). No gradient, blur, glow, opacity fade or new colour.
- Movement uses `steps(6)` per half, as the steering file requires for movement. Never `ease`.
- The fill is dark and never reaches the room edges (max about 90% wide, 8% margin), so the room never goes fully black. There is one dark pulse per transition (about 1.4 per second at most), well under the 3-per-second flash limit. No bright colours at any frame.
- Percent coordinates are fine. The room is already scaled by whole numbers, and the polygon edges are hard.

## Markup (for the frontend agent)

Inside `.room-stage` (it already is `position: absolute`), after the canvas and before `.room-tools`:

```tsx
{riftKey > 0 && (
  <div className="rift" key={riftKey} aria-hidden="true">
    <span className="rift__rim" onAnimationEnd={clearRift} />
    <span className="rift__core" />
  </div>
)}
```

Rules for the component and hook:
- `riftKey` comes from the pure state in `src/core/rift.ts` (see Technical notes). It goes up when the timer phase changes between idle, study and break as listed above. The previous phase is kept in that state, not in a ref. The first render never plays, so page load and page changes stay silent.
- It only reads the timer phase. It never delays Start, sits between the timer and the coin payout, or receives the app's dispatch. Payouts stay where they are (`App.tsx` or its hook).
- `clearRift` runs on `animationend` of the rim only (put `onAnimationEnd` on `.rift__rim`, not on `.rift`, so the two layers do not fire it twice). Also clear it with a 1000ms timeout in case the event never fires (tab hidden). Clean up the timeout on unmount.
- `reducedMotion` comes from `matchMedia('(prefers-reduced-motion: reduce)')`, read when the phase changes, so a setting change applies at once.
- `aria-hidden="true"`, not focusable, no text, no live region. The existing timer status text already announces the phase.
- Only the room page mounts it. The Shop never shows it. If the phase changes while the Shop is open, nothing plays when the player returns.

## CSS (add to `src/styles/motion.css`, layer `motion`)

```css
/* ---------- Rift: opens and closes over the room on study/break changes ---------- */
.rift {
  position: absolute;
  inset: 0;
  z-index: 1;            /* under .room-tools (2), so edit buttons stay on top */
  pointer-events: none;  /* never blocks a click, key or the wheel */
}

.rift__rim,
.rift__core {
  position: absolute;
  inset: 0;
  clip-path: polygon(50% 0, 50% 25%, 50% 50%, 50% 75%, 50% 100%, 50% 100%, 50% 75%, 50% 50%, 50% 25%, 50% 0);
  animation: rift-rim 720ms steps(6) both;
}

.rift__rim  { background: var(--wall-light); }
.rift__core { background: var(--shadow-hard); animation-name: rift-core; }

@keyframes rift-rim {
  0%, 100% { clip-path: polygon(50% 0, 50% 25%, 50% 50%, 50% 75%, 50% 100%, 50% 100%, 50% 75%, 50% 50%, 50% 25%, 50% 0); }
  50%      { clip-path: polygon(8% 0, 3% 25%, 10% 50%, 4% 75%, 9% 100%, 91% 100%, 97% 75%, 90% 50%, 96% 25%, 92% 0); }
}

@keyframes rift-core {
  0%, 100% { clip-path: polygon(50% 0, 50% 25%, 50% 50%, 50% 75%, 50% 100%, 50% 100%, 50% 75%, 50% 50%, 50% 25%, 50% 0); }
  50%      { clip-path: polygon(14% 0, 9% 25%, 16% 50%, 10% 75%, 15% 100%, 85% 100%, 91% 75%, 84% 50%, 90% 25%, 86% 0); }
}
```

In the existing `@media (prefers-reduced-motion: reduce)` block add `.rift { display: none; }`. This backs up the component check.

Keep selectors flat (one class each), no `!important`.

## States

- Loading (model or camera still loading): the rift follows the timer phase only. It does not wait for, or signal, the webcam.
- Error (camera denied, model failed, save failed): Start session still works without a camera, so the rift plays as usual. If Start is refused and the phase does not change, it does not play.
- Empty (no placed furniture, new save): the rift plays the same over a bare room.
- Offline: no network is used. It plays the same.
- Gentle mode and Demo Mode: same behaviour, triggered by the same phase changes.
- Pause, resume, stop: nothing plays. A rift already running when the player pauses or stops finishes its 720ms and removes itself. It never holds a button.
- Phase changes twice inside 720ms (for example Demo Mode with very short phases): the second change is ignored while a rift plays. Never restart or stack two, so the room never snaps from wide to closed and there is at most one dark pulse per 720ms.
- Keyboard: no new focus stop. Focus stays on the button the player used (Start session, then the Pause button). The global 3px lamp focus outline is untouched. Space, Enter, the wheel and Tab all work during the rift because it has `pointer-events: none` and no tab stop.
- Reduced motion: no rift, no replacement. The room and the timer text change as before. Colour changes stay.
- Small screens: the rift fills `.room-stage`, so it scales with the room strip on phones and tablets. No layout change.

## Copy

No new text. No toast, label or announcement.

## Do not change

- `.room-canvas` drawing, the room intro (`.intro`), `.dim`, `.lunge`, slime and room art.
- Timer layout, buttons, Button labels, wheel, presets.
- Colour tokens and `tokens.css`. No new fonts, images, sounds or packages. `docs/ASSETS.md` needs no entry.
- When coins and EXP are paid, and the timer tick.

## Technical notes

- The timer never goes straight from study to break. It goes study, `idle`, then break when the player presses Start. The rift therefore plays when a phase becomes `study` or `break` from a different phase. The phase list under "What the player sees" is the player's view of that rule.
- The rule and the state live in `src/core/rift.ts` as pure functions, so tests run them for real (the project has no DOM test library and none is added):
  - `RIFT_MS = 720`, `RIFT_CLEANUP_MS = 1000`.
  - `riftShouldPlay(prev: TimerPhase, next: TimerPhase, { reducedMotion, playing }): boolean`. `prev` is never null. The first render is silent because `initialRiftState(phase)` sets `prev` to the current phase, so `prev === next`.
  - `type RiftState = { prev: TimerPhase; key: number; seq: number }`. `key` is 0 when no rift plays. `seq` is a counter that only goes up.
  - `initialRiftState(phase)`: `{ prev: phase, key: 0, seq: 0 }`, so the first render never plays.
  - `nextRiftState(state, next, reducedMotion)`: always sets `prev` to `next`. When `riftShouldPlay(state.prev, next, { reducedMotion, playing: state.key > 0 })` is true it sets `seq` to `seq + 1` and `key` to the new `seq`. Otherwise `key` and `seq` stay.
  - `clearRiftState(state)`: `key` 0, `seq` and `prev` kept. The next rift therefore gets a new key and React remounts the element.
- `useRift(phase)` in `src/pages/useRift.ts` is a thin wrapper: `useState(() => initialRiftState(phase))`, an effect on `phase` that calls `setState(s => nextRiftState(s, phase, matchMedia(...).matches))`, a second effect on `key` that starts a `RIFT_CLEANUP_MS` timeout calling `clearRift` and clears it on cleanup, and `clearRift = () => setState(clearRiftState)`. It returns `{ riftKey: state.key, clearRift }`. It guards a missing `window.matchMedia` (no reduced motion). The rift mounts on the render right after the phase render. Nothing is awaited or delayed.
- `Home.tsx` calls `useRift(timer.timer.phase)` and passes `riftKey` and `onRiftEnd` to `RoomCanvas`. `useRift` is used only in `Home`, which unmounts when the Shop opens, so returning from the Shop starts from the current phase and plays nothing.

## Files for the frontend agent

- `src/styles/motion.css`: the CSS above plus the reduced-motion line.
- The room stage component that renders `.room-stage` (Home room, `RoomCanvas.tsx` or its parent): the markup above.
- The hook `useRift(phase)` in `src/pages/useRift.ts`, returning `riftKey` and `clearRift`. It imports the pure rule from `src/core/rift.ts`, which the backend agent writes first (T1).
- A test that the pure state does not fire on the first render, pause, resume or stop, and does fire on idle to study and idle to break (see `tasks.md`).
