# Lights out: tasks

**L1. Lights out** (R1–R3)
- Status: done (run 20261204-192133)
- Status: pending
- Agent: frontend
- Files: `src/core/lightsOut.ts` (new), `src/core/lightsOut.test.ts` (new), `src/pages/Home.tsx`, `src/room/RoomCanvas.tsx`, `src/room/nightLight.ts`
- Do: Pure `lampsOff(angrySinceMs: number | null, nowMs: number, lampCount: number, delayMs: number, reduced: boolean): number` in `lightsOut.ts`: 0 when null or before `delayMs`; then one more lamp off per second (all at once when reduced), capped at lampCount. `LIGHTS_OUT_MS = 120000`, `DEMO_LIGHTS_OUT_MS = 10000`. In Home track when the mood became 'angry' (null when not angry or when focus is 'focused') and tick every second while angry; pass `lampsOff` to RoomCanvas as a new optional prop (default 0). In RoomCanvas pass only the remaining lamp centres (drop the first `lampsOff` of `lampCentres(ops)`) to `drawNightLight`, and when every lamp is off draw the night shade at full darkness (add an optional `dark` flag to `drawNightLight` if needed). Nothing outside the room canvas changes. Test `lampsOff`.
- Check: `npm test` and `npm run build` pass.
