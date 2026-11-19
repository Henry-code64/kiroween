import type { PetState } from './petSnapshot'

/** Pet window size in pixels (one 32x32 sprite cell at 6x). */
export const PET_SIZE = 192

export interface WorkArea {
  x: number
  y: number
  width: number
  height: number
}

export type Direction = 1 | -1

export interface WalkInput {
  workArea: WorkArea
  x: number
  direction: Direction
  /** Pixels per step. */
  speed: number
  state: PetState
  /** Whether the slime is currently standing still on purpose. */
  paused: boolean
  /** Random number in [0, 1), passed in so the function stays pure. */
  seed: number
}

export interface WalkResult {
  x: number
  direction: Direction
  /** Whether the slime is paused after this step. */
  pause: boolean
}

/** Chance per step to start a pause (about once every 3 seconds at 30 steps per second). */
export const PAUSE_CHANCE = 0.01
/** Chance per step to end a pause (about 1 second on average). */
export const RESUME_CHANCE = 0.03

const finite = (n: number, fallback: number) => (Number.isFinite(n) ? n : fallback)

export function minX(workArea: WorkArea): number {
  return finite(workArea.x, 0)
}

/** Largest x that keeps the whole pet inside the work area. Never below minX. */
export function maxX(workArea: WorkArea): number {
  const lo = minX(workArea)
  return Math.max(lo, lo + finite(workArea.width, 0) - PET_SIZE)
}

/** y that puts the pet on the bottom edge of the work area (above the taskbar or Dock). */
export function groundY(workArea: WorkArea): number {
  return Math.round(finite(workArea.y, 0) + Math.max(0, finite(workArea.height, 0) - PET_SIZE))
}

/**
 * One walking step along the bottom edge.
 * The slime walks only in state "walk". In every other state it stands still.
 * At an edge it stops at the edge and turns around.
 */
export function stepWalk(input: WalkInput): WalkResult {
  const lo = minX(input.workArea)
  const hi = maxX(input.workArea)
  const x = Math.min(hi, Math.max(lo, finite(input.x, lo)))
  const direction: Direction = input.direction === -1 ? -1 : 1

  if (input.state !== 'walk') return { x, direction, pause: true }

  const seed = Number.isFinite(input.seed) ? Math.min(1, Math.max(0, input.seed)) : 1
  let pause = input.paused
  if (pause) {
    if (seed < RESUME_CHANCE) pause = false
  } else if (seed < PAUSE_CHANCE) {
    pause = true
  }
  if (pause) return { x, direction, pause }

  const speed = Math.max(0, finite(input.speed, 0))
  const next = x + direction * speed
  if (next >= hi) return { x: hi, direction: -1, pause }
  if (next <= lo) return { x: lo, direction: 1, pause }
  return { x: next, direction, pause }
}
