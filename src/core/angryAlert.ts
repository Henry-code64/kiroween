/** Milliseconds between the first alert and the single repeat. */
export const ALERT_REPEAT_MS = 10_000

/** How long the shake lasts, in milliseconds. */
export const SHAKE_MS = 400

/** Timing state of one angry run. `startedMs` is when the first alert played. */
export interface AlertState {
  startedMs: number | null
  plays: 0 | 1 | 2
}

/** State when no angry run is going. */
export const initialAlertState: AlertState = { startedMs: null, plays: 0 }

/** Inputs for one step: the current time and whether the slime is angry during a study phase. */
export interface AlertInput {
  nowMs: number
  angry: boolean
  studying: boolean
}

/** Returns the next state and whether to play the alert now. */
export function stepAlert(
  state: AlertState,
  input: AlertInput,
): { state: AlertState; play: boolean } {
  const { nowMs, angry, studying } = input
  if (!(angry && studying)) return { state: initialAlertState, play: false }
  if (!Number.isFinite(nowMs)) return { state, play: false }
  if (state.plays === 0 || state.startedMs === null) {
    return { state: { startedMs: nowMs, plays: 1 }, play: true }
  }
  if (state.plays === 1 && nowMs - state.startedMs >= ALERT_REPEAT_MS) {
    return { state: { startedMs: state.startedMs, plays: 2 }, play: true }
  }
  return { state, play: false }
}

/** The shake is skipped with reduced motion. The sound is not. */
export function shouldShake(play: boolean, reducedMotion: boolean): boolean {
  return play && !reducedMotion
}
