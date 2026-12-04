# Pet life: design

- Walking reuses `planWalk`, `walkable` and `nextWalkDelay` from `src/core/slime.ts` and `toScreen` from `src/core/roomLayout.ts`, so both rooms move the same way: one tile per second in 4 hard steps, pauses between walks.
- Talk lines are short (under 28 characters, so they fit the bubble), friendly, plain words. Time uses the user's locale, hours and minutes, for example "It's 5:42 PM".
