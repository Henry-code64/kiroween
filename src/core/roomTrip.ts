import { MINI_SCALE } from './overlayLayout'

export type TripPhase = 'outside' | 'entering' | 'inside' | 'leaving'

export interface TripState {
  phase: TripPhase
  /** 0..1 progress through entering or leaving. */
  progress: number
}

export const TRIP_SECONDS = 1.6
export const INITIAL_TRIP: TripState = { phase: 'outside', progress: 0 }

/**
 * Walking into the room miniature and back out.
 * outside -> entering (only at the doorway and wanting the room) -> inside
 * inside -> leaving (when the room is no longer wanted) -> outside
 * A trip that has started always finishes.
 */
export function stepTrip(s: TripState, wantsRoom: boolean, atDoor: boolean, dt: number): TripState {
  const step = Math.min(0.25, Math.max(0, Number.isFinite(dt) ? dt : 0)) / TRIP_SECONDS
  switch (s.phase) {
    case 'outside':
      return wantsRoom && atDoor ? { phase: 'entering', progress: 0 } : s
    case 'entering': {
      const progress = Math.min(1, s.progress + step)
      return progress >= 1 ? { phase: 'inside', progress: 0 } : { phase: 'entering', progress }
    }
    case 'inside':
      return wantsRoom ? s : { phase: 'leaving', progress: 0 }
    case 'leaving': {
      const progress = Math.min(1, s.progress + step)
      return progress >= 1 ? { phase: 'outside', progress: 0 } : { phase: 'leaving', progress }
    }
  }
}

/** The shrink happens during the first 40% of entering and the last 40% of leaving. */
const SHRINK_PART = 0.4

export function tripScale(s: TripState): number {
  const lerp = (t: number) => 1 + (MINI_SCALE - 1) * Math.min(1, Math.max(0, t))
  switch (s.phase) {
    case 'outside':
      return 1
    case 'entering':
      return lerp(s.progress / SHRINK_PART)
    case 'inside':
      return MINI_SCALE
    case 'leaving':
      return lerp((1 - s.progress) / SHRINK_PART)
  }
}

/** Where along the path outside -> door -> rest spot the slime is, 0..2 (0 outside, 1 at the door, 2 at rest). */
export function tripPath(s: TripState): number {
  const seg = (t: number) => {
    const c = Math.min(1, Math.max(0, t))
    return c < SHRINK_PART ? c / SHRINK_PART : 1 + (c - SHRINK_PART) / (1 - SHRINK_PART)
  }
  switch (s.phase) {
    case 'outside':
      return 0
    case 'entering':
      return seg(s.progress)
    case 'inside':
      return 2
    case 'leaving':
      return 2 - seg(s.progress)
  }
}
