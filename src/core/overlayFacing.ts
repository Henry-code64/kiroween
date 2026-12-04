import type { Facing as SlimeFacing } from './slime'

/** Movement smaller than this (logical px per update) counts as standing still. */
const MIN_MOVE = 0.01

const isRight = (f: SlimeFacing) => f === 'downRight' || f === 'upRight'

/**
 * Which way the desktop slime faces after moving by (dx, dy), screen coordinates (y grows down).
 * Left or right follows dx. It shows its back (up) when it moves mostly upward.
 * No movement, or non-finite input, keeps `last`.
 */
export function moveFacing(dx: number, dy: number, last: SlimeFacing): SlimeFacing {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return last
  if (Math.abs(dx) < MIN_MOVE && Math.abs(dy) < MIN_MOVE) return last
  const right = dx > MIN_MOVE ? true : dx < -MIN_MOVE ? false : isRight(last)
  const up = dy < -MIN_MOVE && -dy * 2 >= Math.abs(dx)
  if (up) return right ? 'upRight' : 'upLeft'
  return right ? 'downRight' : 'downLeft'
}

/** The front-facing pose on the same side as `last`. */
export function faceDown(last: SlimeFacing): SlimeFacing {
  return isRight(last) ? 'downRight' : 'downLeft'
}
