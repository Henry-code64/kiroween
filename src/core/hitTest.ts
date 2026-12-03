import type { Rect, Vec } from './roam'

export type HitId = 'bubble' | 'slime' | 'room'

export interface HitTarget {
  id: HitId
  rect: Rect
  /** Extra pixels around the rectangle that still count (the slime uses 8). */
  margin?: number
}

/** The slime box counts 8px beyond its edge so it is easy to grab. */
export const SLIME_HIT_MARGIN = 8

export function pointInRect(p: Vec, r: Rect, margin = 0): boolean {
  if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return false
  return p.x >= r.x - margin && p.x <= r.x + r.w + margin && p.y >= r.y - margin && p.y <= r.y + r.h + margin
}

/** First target (in array order, so list the topmost first) that the point hits. */
export function hitTest(p: Vec, targets: HitTarget[]): HitId | null {
  for (const t of targets) if (pointInRect(p, t.rect, t.margin ?? 0)) return t.id
  return null
}

/** The window becomes clickable at once and goes back to click-through after this long without a hit. */
export const HIT_HOLD_MS = 100

export interface InteractiveState {
  interactive: boolean
  lastOverMs: number
}

export const INITIAL_INTERACTIVE: InteractiveState = { interactive: false, lastOverMs: -Infinity }

/** Milliseconds until the window should go back to click-through, or null when it already is. */
export function releaseDelay(s: InteractiveState, nowMs: number, holdMs: number = HIT_HOLD_MS): number | null {
  if (!s.interactive) return null
  return Math.max(0, s.lastOverMs + holdMs - nowMs)
}

/** Hysteresis for switching the window between click-through and clickable. */
export function interactiveStep(
  s: InteractiveState,
  over: boolean,
  nowMs: number,
  holdMs: number = HIT_HOLD_MS,
): InteractiveState {
  if (over) return { interactive: true, lastOverMs: nowMs }
  if (s.interactive && nowMs - s.lastOverMs >= holdMs) return { interactive: false, lastOverMs: s.lastOverMs }
  return s
}
