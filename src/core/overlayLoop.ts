import { SLIME_ART_PX, SLIME_PIVOT_PX } from './overlayLayout'
import type { Rect, Vec } from './roam'

/** Frame gap while something moves, blinks or shows the bubble (about 30 fps). */
export const FRAME_ACTIVE_MS = 33
/** Frame gap while the slime stands still. */
export const FRAME_IDLE_MS = 200

/** Longest step the update may take, in seconds. */
const MAX_DT = 0.25
/** Pixels either side of the feet that the art and the book can reach (covers both pivot sides). */
const REACH_X = 35
/** Pixels of padding added on every side. */
const PAD = 1

/** Delay before the next frame in ms, or null when the loop can stop (at home and hidden). */
export function loopDelay(i: {
  animating: boolean
  bubbleOn: boolean
  blinking: boolean
  atHome: boolean
  hidden: boolean
}): number | null {
  if (i.atHome && i.hidden) return null
  return i.animating || i.bubbleOn || i.blinking ? FRAME_ACTIVE_MS : FRAME_IDLE_MS
}

/** Seconds since the last frame, 0 after a stop (lastMs null), clamped to 0..0.25. */
export function frameDt(lastMs: number | null, nowMs: number): number {
  if (lastMs === null) return 0
  const dt = (nowMs - lastMs) / 1000
  if (!Number.isFinite(dt)) return 0
  return Math.min(MAX_DT, Math.max(0, dt))
}

/** Whole-pixel box that holds the slime art, hop and book for one draw. */
export function slimeDrawRect(feet: Vec, scale: number, hopPx: number): Rect {
  const left = Math.floor(feet.x - REACH_X * scale) - PAD
  const right = Math.ceil(feet.x + REACH_X * scale) + PAD
  const top = Math.floor(feet.y - SLIME_PIVOT_PX.y * scale - hopPx) - PAD
  const bottom = Math.ceil(feet.y + (SLIME_ART_PX - SLIME_PIVOT_PX.y) * scale) + PAD
  return { x: left, y: top, w: right - left, h: bottom - top }
}
