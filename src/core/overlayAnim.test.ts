import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { FRAME_MS, frameAt, initBlink, stepBlink } from './overlayAnim'
import { BLINK_HOLD_MS } from './slime'

// R5 (art frames 1 and 2 alternate every second) and R12 (reduced motion holds frame 1).

const zero = () => 0

describe('R5 frameAt', () => {
  it('alternates every second', () => {
    expect(FRAME_MS).toBe(1000)
    expect(frameAt(0, false)).toBe(1)
    expect(frameAt(999, false)).toBe(1)
    expect(frameAt(1000, false)).toBe(2)
    expect(frameAt(1999, false)).toBe(2)
    expect(frameAt(2000, false)).toBe(1)
  })

  it('keeps cycling over a long time', () => {
    expect(frameAt(3600 * 1000, false)).toBe(1)
    expect(frameAt(3601 * 1000, false)).toBe(2)
  })

  it('R12 reduced motion is always frame 1', () => {
    for (const t of [0, 999, 1000, 1500, 2000, 123456]) expect(frameAt(t, true)).toBe(1)
  })

  it('only ever returns 1 or 2', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1e9 }), fc.boolean(), (t, r) => {
        expect([1, 2]).toContain(frameAt(t, r))
      }),
    )
  })
})

describe('R5 blink', () => {
  it('starts the first blink at 3000 when rand is 0', () => {
    expect(initBlink(0, zero).startAt).toBe(3000)
    expect(initBlink(500, zero).startAt).toBe(3500)
  })

  it('is open before 3000, shut from 3000 to 3149, open at 3150', () => {
    const s = initBlink(0, zero)
    expect(stepBlink(s, 2999, zero, true).blinking).toBe(false)
    expect(stepBlink(s, 3000, zero, true).blinking).toBe(true)
    expect(stepBlink(s, 3149, zero, true).blinking).toBe(true)
    expect(stepBlink(s, 3150, zero, true).blinking).toBe(false)
    expect(BLINK_HOLD_MS).toBe(150)
  })

  it('keeps the same start time while waiting and while blinking', () => {
    const s = initBlink(0, zero)
    expect(stepBlink(s, 2999, zero, true).state).toEqual(s)
    expect(stepBlink(s, 3100, zero, true).state).toEqual(s)
  })

  it('schedules the next blink at least 3000 after the blink ends', () => {
    const s = initBlink(0, zero)
    const next = stepBlink(s, 3150, zero, true).state
    expect(next.startAt).toBeGreaterThanOrEqual(3150 + 3000)
    expect(stepBlink(next, 3150 + 2999, zero, true).blinking).toBe(false)
    expect(stepBlink(next, next.startAt, zero, true).blinking).toBe(true)
  })

  it('reschedules after a long gap (tab was hidden) without blinking', () => {
    const s = initBlink(0, zero)
    const r = stepBlink(s, 60000, zero, true)
    expect(r.blinking).toBe(false)
    expect(r.state.startAt).toBe(63000)
  })

  it('never blinks when disabled, even at the start time', () => {
    const s = initBlink(0, zero)
    for (const t of [0, 2999, 3000, 3100, 3149, 3150, 9000]) {
      expect(stepBlink(s, t, zero, false).blinking).toBe(false)
    }
  })

  it('bad rand values still give a delay in range', () => {
    for (const bad of [NaN, Infinity, -Infinity, -1, 5]) {
      const d = initBlink(0, () => bad).startAt
      expect(d).toBeGreaterThanOrEqual(3000)
      expect(d).toBeLessThan(6000)
    }
  })

  it('property: start delay is always in [3000, 6000)', () => {
    fc.assert(
      fc.property(fc.double({ min: 0, max: 1, noNaN: true, maxExcluded: true }), (r) => {
        const d = initBlink(0, () => r).startAt
        expect(d).toBeGreaterThanOrEqual(3000)
        expect(d).toBeLessThan(6000)
      }),
    )
  })

  it('property: enabled false is never blinking', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 1e7 }),
        fc.integer({ min: 0, max: 1e7 }),
        fc.double({ min: 0, max: 1, noNaN: true, maxExcluded: true }),
        (start, now, r) => {
          expect(stepBlink({ startAt: start }, now, () => r, false).blinking).toBe(false)
        },
      ),
    )
  })

  it('property: blinking lasts exactly BLINK_HOLD_MS from startAt', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1e7 }), fc.integer({ min: 0, max: 400 }), (start, off) => {
        const r = stepBlink({ startAt: start }, start + off, zero, true)
        expect(r.blinking).toBe(off < BLINK_HOLD_MS)
      }),
    )
  })
})
