import type { TimerPhase } from './timer'

/** How long the rift animation runs. */
export const RIFT_MS = 720
/** Fallback: remove the rift if `animationend` never fires (for example a hidden tab). */
export const RIFT_CLEANUP_MS = 1000

export function riftShouldPlay(
  prev: TimerPhase,
  next: TimerPhase,
  opts: { reducedMotion: boolean; playing: boolean },
): boolean {
  return prev !== next && (next === 'study' || next === 'break') && !opts.reducedMotion && !opts.playing
}

/** `key` is 0 when no rift plays. `seq` only goes up. */
export type RiftState = { prev: TimerPhase; key: number; seq: number }

export function initialRiftState(phase: TimerPhase): RiftState {
  return { prev: phase, key: 0, seq: 0 }
}

export function nextRiftState(state: RiftState, next: TimerPhase, reducedMotion: boolean): RiftState {
  if (riftShouldPlay(state.prev, next, { reducedMotion, playing: state.key > 0 })) {
    const seq = state.seq + 1
    return { prev: next, key: seq, seq }
  }
  return { ...state, prev: next }
}

export function clearRiftState(state: RiftState): RiftState {
  return { ...state, key: 0 }
}
