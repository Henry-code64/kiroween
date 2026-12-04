import { BLINK_HOLD_MS, nextBlinkDelay } from './slime'
import type { Frame } from './slime'

/** Art frames 1 and 2 alternate every second. */
export const FRAME_MS = 1000

/** The art frame for a time. Reduced motion holds frame 1. */
export function frameAt(nowMs: number, reduced: boolean): Frame {
  if (reduced) return 1
  return Math.floor(nowMs / FRAME_MS) % 2 === 0 ? 1 : 2
}

export interface BlinkState {
  /** Time the next blink starts. */
  startAt: number
}

export function initBlink(nowMs: number, rand: () => number): BlinkState {
  return { startAt: nowMs + nextBlinkDelay(rand) }
}

/** Blinking is true from `startAt` for BLINK_HOLD_MS. Afterwards, or when disabled, the next blink is scheduled. */
export function stepBlink(
  s: BlinkState,
  nowMs: number,
  rand: () => number,
  enabled: boolean,
): { state: BlinkState; blinking: boolean } {
  if (!enabled || nowMs >= s.startAt + BLINK_HOLD_MS) {
    return { state: { startAt: nowMs + nextBlinkDelay(rand) }, blinking: false }
  }
  return { state: s, blinking: nowMs >= s.startAt }
}
