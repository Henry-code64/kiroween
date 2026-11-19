/**
 * Rapid-click detection for the pet. Pure: time is passed in.
 * 5 clicks within 2 seconds count as "rapid" (the pet gets dizzy). After that, a cooldown
 * stops it from retriggering. Clicking never earns stitches or EXP.
 */
export const RAPID_CLICK_COUNT = 5
export const RAPID_CLICK_WINDOW_MS = 2000
export const RAPID_CLICK_COOLDOWN_MS = 6000

export interface ClickState {
  /** Timestamps of recent clicks, oldest first. */
  clicks: number[]
  /** Rapid clicks are ignored until this time. */
  cooldownUntil: number
}

export const INITIAL_CLICK_STATE: ClickState = { clicks: [], cooldownUntil: 0 }

export function registerClick(state: ClickState, nowMs: number): { state: ClickState; rapid: boolean } {
  if (nowMs < state.cooldownUntil) {
    return { state: { clicks: [], cooldownUntil: state.cooldownUntil }, rapid: false }
  }
  const recent = state.clicks.filter((t) => nowMs - t < RAPID_CLICK_WINDOW_MS)
  recent.push(nowMs)
  if (recent.length >= RAPID_CLICK_COUNT) {
    return { state: { clicks: [], cooldownUntil: nowMs + RAPID_CLICK_COOLDOWN_MS }, rapid: true }
  }
  return { state: { clicks: recent, cooldownUntil: state.cooldownUntil }, rapid: false }
}
