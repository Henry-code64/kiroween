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
{riftKey > 0 && !reducedMotion && (
  <div className="rift" key={riftKey} aria-hidden="true">
    <span className="rift__rim" onAnimationEnd={clearRift} />
    <span className="rift__core" />
  </div>
)}
```

Rules for the component and hook:
- `riftKey` is a counter that goes up when the timer phase changes between idle, study and break as listed above. Compare against the previous phase with a ref. Skip the first render so page load and page changes never play it.
- It only reads the timer phase. It never dispatches, delays Start, or sits between the timer and the coin payout. Payouts stay where they are (`App.tsx` or its hook).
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
- Phase changes twice inside 720ms (for example Demo Mode with very short phases): a new `key` remounts the element and restarts it. Never stack two.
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

## Files for the frontend agent

- `src/styles/motion.css`: the CSS above plus the reduced-motion line.
- The room stage component that renders `.room-stage` (Home room, `RoomCanvas.tsx` or its parent): the markup above.
- A small hook such as `useRift(phase)` in `src/pages` or `src/room`, returning `riftKey` and `clearRift`. No change in `src/core`.
- A test that the hook does not fire on first render, pause, resume or stop, and does fire on idle to study, study to break and break to study.
