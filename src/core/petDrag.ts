import { PET_SIZE } from './petWalk'
import type { WorkArea } from './petWalk'

const finite = (n: number, fallback: number) => (Number.isFinite(n) ? n : fallback)

/** Top-left position of the pet window, clamped so the whole window stays inside the work area. */
export function clampToWorkArea(workArea: WorkArea, x: number, y: number): { x: number; y: number } {
  const left = finite(workArea.x, 0)
  const top = finite(workArea.y, 0)
  const right = Math.max(left, left + finite(workArea.width, 0) - PET_SIZE)
  const bottom = Math.max(top, top + finite(workArea.height, 0) - PET_SIZE)
  return {
    x: Math.min(right, Math.max(left, finite(x, left))),
    y: Math.min(bottom, Math.max(top, finite(y, top))),
  }
}

export const GRAVITY = 1.2
export const MAX_FALL_SPEED = 40

/** One falling step toward the ground. Returns the same y and zero speed once landed. */
export function fallStep(y: number, ground: number, velocity: number): { y: number; velocity: number } {
  const g = finite(ground, 0)
  const cur = finite(y, g)
  if (cur >= g) return { y: g, velocity: 0 }
  const v = Math.min(MAX_FALL_SPEED, Math.max(0, finite(velocity, 0)) + GRAVITY)
  const next = cur + v
  return next >= g ? { y: g, velocity: 0 } : { y: next, velocity: v }
}
