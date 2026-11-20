import type { Rect, Size, Vec } from './roam'
import { overlaps } from './roam'

const finite = (n: number, fallback: number) => (Number.isFinite(n) ? n : fallback)

/** Top-left of a box dragged to `pos`, clamped so the whole box stays inside the work area. */
export function clampBoxToArea(area: Rect, pos: Vec, size: Size): Vec {
  const left = finite(area.x, 0)
  const top = finite(area.y, 0)
  const right = Math.max(left, left + finite(area.w, 0) - size.w)
  const bottom = Math.max(top, top + finite(area.h, 0) - size.h)
  return {
    x: Math.min(right, Math.max(left, finite(pos.x, left))),
    y: Math.min(bottom, Math.max(top, finite(pos.y, top))),
  }
}

/** Top-left y where a dropped box comes to rest: the screen bottom, or the top of an obstacle below it. */
export function groundFor(area: Rect, obstacles: Rect[], pos: Vec, size: Size): number {
  let ground = Math.max(area.y, area.y + area.h - size.h)
  const bottom = pos.y + size.h
  for (const o of obstacles) {
    const sameColumn = overlaps({ x: pos.x, y: o.y - 1, w: size.w, h: 2 }, o)
    if (sameColumn && o.y >= bottom - 0.5) ground = Math.min(ground, o.y - size.h)
  }
  return ground
}

export const GRAVITY = 700 // logical px per second squared
export const MAX_FALL_SPEED = 900

/** One falling step. Lands exactly on the ground. */
export function fallStep(y: number, ground: number, vy: number, dt: number): { y: number; vy: number } {
  const g = finite(ground, 0)
  const cur = finite(y, g)
  if (cur >= g) return { y: g, vy: 0 }
  const step = Math.min(0.25, Math.max(0, finite(dt, 0)))
  const v = Math.min(MAX_FALL_SPEED, Math.max(0, finite(vy, 0)) + GRAVITY * step)
  const next = cur + v * step
  return next >= g ? { y: g, vy: 0 } : { y: next, vy: v }
}
