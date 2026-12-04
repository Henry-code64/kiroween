import type { FocusReading } from './slime'

/** How long the player must be away before the slime greets them on return. */
export const AWAY_MS = 60000
export const DEMO_AWAY_MS = 10000

export interface AwayState {
  /** When the current 'away' spell began, or null when not away. */
  awayStartMs: number | null
}

export function initAway(): AwayState {
  return { awayStartMs: null }
}

/**
 * Tracks 'away' spells. `show` is true exactly once, when the reading leaves a spell that lasted
 * at least `thresholdMs` for 'focused' or 'looking away'. No reading (null) changes nothing.
 */
export function stepAway(state: AwayState, focus: FocusReading, nowMs: number, thresholdMs: number): { state: AwayState; show: boolean } {
  if (focus === null) return { state, show: false }
  if (focus === 'away') return { state: state.awayStartMs === null ? { awayStartMs: nowMs } : state, show: false }
  const show = state.awayStartMs !== null && nowMs - state.awayStartMs >= thresholdMs
  return { state: initAway(), show }
}
