# Candy catch: tasks

**C1. Candy game logic** (R1–R3)
- Status: done (run 20261204-192549)
- Status: pending
- Agent: frontend
- Files: `src/core/candy.ts` (new), `src/core/candy.test.ts` (new)
- Do: Pure game state: `initCandy(seed)`, `stepCandy(state, dtMs, input: { left: boolean; right: boolean; pointerX?: number }, reduced: boolean)` on a 160x120 field (candies fall at 40 px/s, 20 when reduced; a new one every 900 ms; the catcher is 24px wide at the bottom), `caught` count, and `bonusCoins(caught, alreadyThisBreak)` = min(floor(caught/5), 5 - alreadyThisBreak) never below 0. Test catching, missing, the 5-coin cap and that paused (dt 0) changes nothing.
- Check: `npm test` and `npm run build` pass.

**C2. Candy game screen** (R1–R3)
- Status: done (run 20261204-192727)
- Status: pending
- Agent: frontend
- Depends on: C1
- Files: `src/pages/CandyGame.tsx` (new), `src/pages/Home.tsx`, the game store action for adding coins if one exists (`src/core/game.ts`)
- Do: During a break only (`timer.timer.phase === 'break'`), show a `Play` button (existing `Button`) near the timer. It opens `CandyGame`: a `<section className="candy" aria-label="Candy catch">` with a canvas (whole-number scale, pixel candies in `--lamp`/`--ember`, the catcher in `--slime`), a score line, and a Close button. Arrow keys move when the canvas has focus (`tabIndex=0`, visible focus), the mouse moves it too. Use requestAnimationFrame with `stepCandy`; dt is 0 while the timer is paused. On each new 5 caught add 1 coin through the existing coin action, up to 5 per break (reset when a new break starts). Close or the break ending closes it. Never touch the timer.
- Check: `npm test` and `npm run build` pass.

**C3. Candy game styles** (R1, R3)
- Status: done (run 20261204-192917)
- Status: pending
- Agent: designer
- Depends on: C2
- Files: `src/styles/pages.css`
- Do: Style `.candy` as a panel inside the room area (the rift look: `--night` background, `--lamp` 3px border, hard shadow), its canvas with a `--lamp` focus outline, the score line in 14px+ `--bone`, Close top-right.
- Check: `npm test` (including `rules.test.ts`) and `npm run build` pass.
