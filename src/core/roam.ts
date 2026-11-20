import type { PetState } from './petState'

export interface Vec {
  x: number
  y: number
}
export interface Size {
  w: number
  h: number
}
export interface Rect extends Vec, Size {}
export type Facing = 1 | -1

/** Roam speeds in logical pixels per second. */
export const SPEED_ROAM = 40
export const SPEED_STUDY_ROAM = 15
export const SPEED_ANGRY = 130

/** These states pick their own random waypoints and pause now and then. */
const ROAMING: readonly PetState[] = ['idle', 'walk']
/** These states only ever move toward an explicit target (study spot, doorway, screen centre). */
const TARGETED: readonly PetState[] = ['study', 'rest', 'angry']

export interface RoamInput {
  /** Area the slime box must stay inside. */
  bounds: Rect
  /** Rectangles the box must not overlap (the room miniature). */
  obstacles: Rect[]
  /** Slime box size. */
  size: Size
  /** Top-left of the slime box. */
  pos: Vec
  facing: Facing
  /** Current target (own waypoint or an explicit one). */
  target: Vec | null
  state: PetState
  /** Logical pixels per second. */
  speed: number
  /** Seconds since the last step. */
  dt: number
  /** Seeded random generator, [0, 1). */
  rng: () => number
  /** Seconds left of a pause. */
  pauseLeft: number
  /** Allow crossing obstacles (entering or leaving the room). */
  passThrough?: boolean
}

export interface RoamOutput {
  pos: Vec
  facing: Facing
  target: Vec | null
  arrived: boolean
  pauseLeft: number
  moved: boolean
}

const finite = (n: number, fallback: number) => (Number.isFinite(n) ? n : fallback)

export function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
}

function clampPos(pos: Vec, size: Size, bounds: Rect): Vec {
  const maxX = Math.max(bounds.x, bounds.x + bounds.w - size.w)
  const maxY = Math.max(bounds.y, bounds.y + bounds.h - size.h)
  return {
    x: Math.min(maxX, Math.max(bounds.x, finite(pos.x, bounds.x))),
    y: Math.min(maxY, Math.max(bounds.y, finite(pos.y, bounds.y))),
  }
}

function boxAt(pos: Vec, size: Size): Rect {
  return { x: pos.x, y: pos.y, w: size.w, h: size.h }
}

function blocked(pos: Vec, size: Size, obstacles: Rect[]): boolean {
  const box = boxAt(pos, size)
  return obstacles.some((o) => overlaps(box, o))
}

/** Push a box that starts inside an obstacle out through the nearest side. */
function pushOut(pos: Vec, size: Size, obstacles: Rect[], bounds: Rect): Vec {
  let p = pos
  for (const o of obstacles) {
    if (!overlaps(boxAt(p, size), o)) continue
    const options: Vec[] = [
      { x: o.x - size.w, y: p.y },
      { x: o.x + o.w, y: p.y },
      { x: p.x, y: o.y - size.h },
      { x: p.x, y: o.y + o.h },
    ]
      .map((c) => clampPos(c, size, bounds))
      .filter((c) => !blocked(c, size, obstacles))
    if (options.length === 0) continue
    options.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))
    p = options[0]
  }
  return p
}

/** A random free waypoint for the box, or null when none was found after a few tries. */
export function pickWaypoint(
  bounds: Rect,
  obstacles: Rect[],
  size: Size,
  rng: () => number,
): Vec | null {
  const spanX = Math.max(0, bounds.w - size.w)
  const spanY = Math.max(0, bounds.h - size.h)
  for (let i = 0; i < 10; i++) {
    const p = { x: bounds.x + rng() * spanX, y: bounds.y + rng() * spanY }
    if (!blocked(p, size, obstacles)) return p
  }
  return null
}

/**
 * One movement step. Pure: randomness and time come in as arguments.
 * - idle, walk: random waypoints and pauses.
 * - study, rest, angry: move only toward `target`, nothing random.
 * - sleep, held, dizzy, sad, happy: never move.
 * The box always stays inside `bounds`, and outside `obstacles` unless `passThrough`.
 */
export function stepRoam(input: RoamInput): RoamOutput {
  const { bounds, obstacles, size, state, rng } = input
  const pass = input.passThrough === true
  const dt = Math.min(0.25, Math.max(0, finite(input.dt, 0)))
  const speed = Math.max(0, finite(input.speed, 0))
  const facing: Facing = input.facing === -1 ? -1 : 1

  let pos = clampPos(input.pos, size, bounds)
  if (!pass) pos = pushOut(pos, size, obstacles, bounds)
  const still = (extra: Partial<RoamOutput> = {}): RoamOutput => ({
    pos,
    facing,
    target: input.target,
    arrived: false,
    pauseLeft: 0,
    moved: false,
    ...extra,
  })

  const roaming = ROAMING.includes(state)
  if (!roaming && !TARGETED.includes(state)) return still()

  // Random pause (roaming states only).
  let pauseLeft = Math.max(0, finite(input.pauseLeft, 0))
  if (roaming && pauseLeft > 0) return still({ pauseLeft: Math.max(0, pauseLeft - dt) })

  let target = input.target ? clampPos(input.target, size, bounds) : null
  if (!target) {
    if (!roaming) return still() // targeted states without a target stay put
    target = pickWaypoint(bounds, pass ? [] : obstacles, size, rng)
    if (!target) return still({ pauseLeft: 1 })
  }

  const dx = target.x - pos.x
  const dy = target.y - pos.y
  const dist = Math.hypot(dx, dy)
  const reach = speed * dt

  let next: Vec
  let arrived = false
  if (dist <= Math.max(reach, 0.5)) {
    next = target
    arrived = true
  } else {
    next = { x: pos.x + (dx / dist) * reach, y: pos.y + (dy / dist) * reach }
  }

  if (!pass && blocked(next, size, obstacles)) {
    // Slide along one axis, else give up on this waypoint.
    const slideX = { x: next.x, y: pos.y }
    const slideY = { x: pos.x, y: next.y }
    if (!blocked(slideX, size, obstacles) && Math.abs(dx) > 0.01) next = slideX
    else if (!blocked(slideY, size, obstacles) && Math.abs(dy) > 0.01) next = slideY
    else return still({ target: roaming ? null : target, pauseLeft: roaming ? 0.5 : 0 })
    arrived = false
  }

  next = clampPos(next, size, bounds)
  const moved = next.x !== pos.x || next.y !== pos.y
  const newFacing: Facing = Math.abs(next.x - pos.x) > 0.001 ? (next.x > pos.x ? 1 : -1) : facing

  if (arrived && roaming) {
    pauseLeft = rng() < 0.7 ? 1 + rng() * 3 : 0
    return { pos: next, facing: newFacing, target: null, arrived: true, pauseLeft, moved }
  }
  return { pos: next, facing: newFacing, target: arrived && roaming ? null : target, arrived, pauseLeft: 0, moved }
}
