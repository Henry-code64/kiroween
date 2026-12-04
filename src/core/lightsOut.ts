export const LIGHTS_OUT_MS = 120000
export const DEMO_LIGHTS_OUT_MS = 10000

/**
 * How many lamps are off. 0 when not angry or before `delayMs`; then one more lamp each second
 * (all at once when reduced motion is on), capped at `lampCount`.
 */
export function lampsOff(angrySinceMs: number | null, nowMs: number, lampCount: number, delayMs: number, reduced: boolean): number {
  if (angrySinceMs === null) return 0
  const past = nowMs - angrySinceMs - delayMs
  if (past < 0) return 0
  const n = reduced ? lampCount : Math.floor(past / 1000) + 1
  return Math.max(0, Math.min(lampCount, n))
}
