# Spooky: tasks

**S1. Timer label on the desktop pet** (R1, R6)
- Status: done (run 20261204-130519)
- Status: pending
- Agent: frontend
- Files: `src/overlay/main.ts`, `src/overlay/overlay.css`
- Do: Add one element `#pet-timer` that sits just above the slime and follows it. While `timerSnap.phase` is `study` or `break` and the link is connected, show the time left as mm:ss from `snapshotRemainingSeconds(timerSnap, Date.now())`, plus " paused" when paused. Update the text at most once a second, and only when it changes. Hide it when idle or not connected. Style in `overlay.css`: pixel label, var(--bone) text on var(--night) with a 2px var(--wall-light) border, 14px or more, tabular numbers, `pointer-events: none`, square corners. Keep the click bubble and every other behaviour.
- Check: `npm test` and `npm run build` pass.

**S2. "Try the demo" in sign-in** (R2, R6)
- Status: done (run 20261204-130622)
- Status: pending
- Agent: frontend
- Files: `src/pages/Account.tsx`
- Do: In the sign-in and create-account modes of the dialog, under the form, add a secondary link-styled button "Try the demo, no account needed" that goes to the same path with `?demo` (`location.assign(location.pathname + '?demo')`). Hide it when Demo Mode is already on (`DEMO` from `./demoMode`). Change nothing else.
- Check: `npm test` and `npm run build` pass.

**S3. Halloween look** (R3, R6)
- Status: done (run 20261204-130722)
- Status: pending
- Agent: designer
- Files: `src/styles/pages.css`, `src/styles/components.css`
- Do: Add Halloween details with box-shadow pixel art only, all `pointer-events: none` and never over text or controls: a pixel cobweb in the top-left corner of `.panel` (3px lines in var(--wall-light)); a 24px pixel jack-o'-lantern in var(--lamp) with var(--night) face and var(--slime) stem at the bottom-left of `.room-fit`; three small pixel bats (`.room-fit` extra layer or on the moon element's side) in var(--shadow-hard); a small pixel ghost in var(--bone) beside the brand in the nav. Give primary buttons a 2px var(--ember) bottom edge. Tokens only.
- Check: `npm test` (including `rules.test.ts` and `guards.test.ts`) and `npm run build` pass.

**S4. Spooky motion** (R4, R6)
- Status: done (run 20261204-130917)
- Status: pending
- Agent: animator
- Files: `src/styles/motion.css`
- Do: Animate the S3 bats (flap by swapping their box-shadow wing frames, and drift a few px sideways) and the nav ghost (bob 4px up and down), with `steps()` timing only, infinite, slow (3s or more). Add `animation: none` for all of them in the existing reduced-motion block. No opacity.
- Check: `npm test` (including `rules.test.ts`) and `npm run build` pass.

**S5. Focus music made in code** (R5, R6)
- Status: done (run 20261204-131047)
- Status: pending
- Agent: frontend
- Files: `src/pages/focusMusic.ts` (new), `src/pages/TimerPanel.tsx`
- Do: `focusMusic.ts` exports `startFocusMusic(): () => void` that builds a quiet, slow ambient pad with Web Audio only (two or three sine or triangle oscillators on a soft minor chord, a slow low-pass filter sweep and a gain of 0.05 or less, changing chord every 8 seconds), and returns a stop function that fades out and closes the context. In `TimerPanel.tsx` add a toggle button "Focus music: off" / "Focus music: on" with `aria-pressed`, off by default and not saved, that starts or stops it; stop on unmount. No audio files, no packages.
- Check: `npm test` and `npm run build` pass.
