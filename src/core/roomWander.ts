import { REST_FEET } from './overlayLayout'
import type { Vec } from './roam'
import { ROOM_SIZE } from './room'
import type { Cell, Placement } from './room'
import { toGrid, toScreen } from './roomLayout'
import { nextWalkDelay, planWalk, STEPS, walkable } from './slime'
import type { Facing } from './slime'

/** One tile takes a second, drawn as 4 hard steps. */
export const WANDER_STEP_MS = 1000
export const WANDER_HARD_STEPS = 4

export interface WanderState {
  cell: Cell
  /** Steps still to take; the first one is in progress when `stepMs` > 0. */
  path: Facing[]
  /** Time spent on the current step. */
  stepMs: number
  /** Time left standing before the next walk. */
  wait: number
  facing: Facing
}

/** The walkable cell nearest to `from` (grid cell), or null if the floor is full. */
function nearestWalkable(placements: readonly Placement[], from: Cell): Cell | null {
  let best: Cell | null = null
  let bestD = Infinity
  for (let x = 0; x < ROOM_SIZE; x++) {
    for (let y = 0; y < ROOM_SIZE; y++) {
      if (!walkable(placements, [x, y])) continue
      const d = (x - from[0]) ** 2 + (y - from[1]) ** 2
      if (d < bestD) {
        bestD = d
        best = [x, y]
      }
    }
  }
  return best
}

function restCell(): Cell {
  const [gx, gy] = toGrid(REST_FEET.x, REST_FEET.y)
  // Feet are drawn at the cell centre, so pick the cell whose centre is nearest.
  return [Math.round(gx - 0.5), Math.round(gy - 0.5)]
}

export function initWander(placements: readonly Placement[], rand: () => number): WanderState {
  const cell = nearestWalkable(placements, restCell()) ?? restCell()
  return { cell, path: [], stepMs: 0, wait: nextWalkDelay(rand), facing: 'downLeft' }
}

/** Advances the wander by `dtMs`. Pure: randomness comes in as `rand`. */
export function stepWander(state: WanderState, placements: readonly Placement[], dtMs: number, rand: () => number): WanderState {
  let s = state
  if (!walkable(placements, s.cell)) {
    const c = nearestWalkable(placements, s.cell)
    if (!c) return s
    s = { ...s, cell: c, path: [], stepMs: 0 }
  }
  let left = Number.isFinite(dtMs) ? Math.max(0, dtMs) : 0
  let { cell, path, stepMs, wait, facing } = s
  let guard = 0
  while (left > 0 && guard++ < 1000) {
    if (path.length === 0) {
      if (wait > left) {
        wait -= left
        left = 0
        break
      }
      left -= wait
      path = planWalk(placements, cell, rand)
      stepMs = 0
      if (path.length === 0) {
        wait = nextWalkDelay(rand)
        continue
      }
      facing = path[0]
      wait = 0
      continue
    }
    const f = path[0]
    const next: Cell = [cell[0] + STEPS[f][0], cell[1] + STEPS[f][1]]
    if (!walkable(placements, next)) {
      path = []
      stepMs = 0
      wait = nextWalkDelay(rand)
      continue
    }
    facing = f
    const need = WANDER_STEP_MS - stepMs
    if (left < need) {
      stepMs += left
      left = 0
      break
    }
    left -= need
    cell = next
    path = path.slice(1)
    stepMs = 0
    if (path.length === 0) wait = nextWalkDelay(rand)
  }
  return { cell, path, stepMs, wait, facing }
}

/** True while the slime is between tiles. */
export function isWalking(state: WanderState): boolean {
  return state.path.length > 0
}

/** Feet in room pixels, moving in hard quarter-tile steps. */
export function wanderFeet(state: WanderState): Vec {
  const [x, y] = state.cell
  let t = 0
  const f = state.path[0]
  if (f) t = Math.floor((state.stepMs / WANDER_STEP_MS) * WANDER_HARD_STEPS) / WANDER_HARD_STEPS
  const dx = f ? STEPS[f][0] * t : 0
  const dy = f ? STEPS[f][1] * t : 0
  const [sx, sy] = toScreen(x + dx + 0.5, y + dy + 0.5)
  return { x: sx, y: sy }
}
