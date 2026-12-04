# Pet life: tasks

**L1. Website slime wanders when idle** (R1, R4)
- Status: done (run 20261204-175259)
- Status: pending
- Agent: frontend
- Files: `src/pages/Home.tsx`, `src/room/useSlime.ts` if needed
- Do: `Home.tsx` passes `walking={timerRunning}` to the room, so the slime only walks during a session. Make it also walk when idle (timer not running), with the same furniture checks. Keep it still while editing the room, when it is popped out to the desktop, when sad, and with reduced motion (as `useSlime` already does).
- Check: `npm test` and `npm run build` pass.

**L2. Talk lines** (R3)
- Status: done (run 20261204-175442)
- Status: pending
- Agent: frontend
- Files: `src/core/petTalk.ts` (new), `src/core/petTalk.test.ts` (new)
- Do: Export `talkLine(now: Date, ctx: { state: string; minutesLeft?: number }, rand: () => number): string` and `nextTalkDelayMs(rand: () => number): number` (a random 4 to 7 minutes). Lines, each under 28 characters: the time ("It's 5:42 PM", `toLocaleTimeString` with hour and minute), a greeting by hour (morning 5-11, afternoon 12-16, evening 17-21, late night 22-4 such as "It's late. Sleep soon?"), study lines while `state` is 'study' ("You've got this!", and "N min left" when `minutesLeft` is given), break lines while 'break' ("Drink some water", "Stretch time!", "Rest your eyes"), and 3 spooky lines ("Boo! Just me.", "Spooky study night", "Did you hear that?"). On the hour (minute 0) always return the time. Pure code, no DOM. Test: minute 0 gives the time, late night gives a late line when chosen, every line is under 28 characters.
- Check: `npm test` and `npm run build` pass.

**L3. Desktop slime talks** (R3)
- Status: done (run 20261204-175550)
- Status: pending
- Agent: frontend
- Files: `src/overlay/main.ts`
- Do: Using `talkLine` and `nextTalkDelayMs` from `src/core/petTalk.ts`, show a talk line in the existing `showBubble` (anchor 'slime', or 'room' while the slime is inside the room) the first time about 60 s after start, then after each `nextTalkDelayMs`. Skip a turn (and schedule the next) when a bubble is already showing or the slime is held. Pass the actor's current state and, when connected, the minutes left of the timer if already known in this file. Use one `setTimeout` chain; clear nothing else.
- Check: `npm test` and `npm run build` pass.

**L4. Desktop slime wanders in its corner room** (R2, R4)
- Status: done (run 20261204-175730)
- Status: pending
- Agent: frontend
- Files: `src/core/roomWander.ts` (new), `src/core/roomWander.test.ts` (new), `src/overlay/actor.ts`, `src/overlay/main.ts`
- Do: Today `SlimeActor.pose` puts the feet at `restFeet` whenever `trip.phase === 'inside'`, so the slime stands still in the corner room. Make a small pure stepper in `src/core/roomWander.ts` that, given the room's placements (from the room snapshot's `placed`, the same data `buildRoom` in `main.ts` draws), the current cell and `rand`, walks tile to tile using `planWalk`, `walkable` and `nextWalkDelay` from `src/core/slime.ts` (one tile per second, 4 hard steps, pauses between walks), and returns the feet in room pixels with `toScreen` from `src/core/roomLayout.ts`. In `actor.ts`, while inside and not in reduced motion, use those feet (converted to the actor's feet space the same way `restFeet` is) instead of `restFeet`, and face the walk direction. `main.ts` passes the placements to the actor when a 'room' message arrives. Reduced motion keeps `restFeet`. Test the stepper: it never stands on a cell `walkable` rejects, and it moves after the delay.
- Check: `npm test` and `npm run build` pass.
