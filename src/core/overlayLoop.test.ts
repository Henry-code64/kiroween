import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { FRAME_ACTIVE_MS, FRAME_IDLE_MS, frameDt, loopDelay, slimeDrawRect } from './overlayLoop'

// R9, R11: loop timing and dirty rectangle.
const base = { animating: false, bubbleOn: false, blinking: false, atHome: false, hidden: false }

describe('R11 loopDelay', () => {
  it('stops only when at home and hidden', () => {
    expect(loopDelay({ ...base, atHome: true, hidden: true })).toBeNull()
    expect(loopDelay({ ...base, atHome: true })).toBe(FRAME_IDLE_MS)
    expect(loopDelay({ ...base, hidden: true })).toBe(FRAME_IDLE_MS)
  })
  it('is 33 when animating, bubble or blinking, else 200', () => {
    expect(FRAME_ACTIVE_MS).toBe(33)
    expect(FRAME_IDLE_MS).toBe(200)
    expect(loopDelay({ ...base, animating: true })).toBe(33)
    expect(loopDelay({ ...base, bubbleOn: true })).toBe(33)
    expect(loopDelay({ ...base, blinking: true })).toBe(33)
    expect(loopDelay(base)).toBe(200)
  })
})

describe('R11 loopDelay, all 16 combinations', () => {
  it('matches the rule for every input', () => {
    const bools = [false, true]
    let count = 0
    for (const animating of bools)
      for (const bubbleOn of bools)
        for (const blinking of bools)
          for (const atHome of bools)
            for (const hidden of bools) {
              count++
              const got = loopDelay({ animating, bubbleOn, blinking, atHome, hidden })
              if (atHome && hidden) expect(got).toBeNull()
              else if (animating || bubbleOn || blinking) expect(got).toBe(33)
              else expect(got).toBe(200)
            }
    expect(count).toBe(32)
  })
})

describe('R11 frameDt', () => {
  it('is bounded to 0..0.25 for any input', () => {
    fc.assert(
      fc.property(fc.double({ noNaN: true }), fc.double({ noNaN: true }), (a, b) => {
        const dt = frameDt(a, b)
        expect(dt).toBeGreaterThanOrEqual(0)
        expect(dt).toBeLessThanOrEqual(0.25)
      }),
    )
  })
  it('handles stop, normal, long and negative gaps', () => {
    expect(frameDt(null, 5000)).toBe(0)
    expect(frameDt(1000, 1033)).toBeCloseTo(0.033)
    expect(frameDt(0, 60000)).toBe(0.25)
    expect(frameDt(2000, 1000)).toBe(0)
  })
})

describe('R9 slimeDrawRect', () => {
  it('has whole numbers and covers the art and book boxes', () => {
    fc.assert(
      fc.property(
        fc.double({ min: -500, max: 3000, noNaN: true }),
        fc.double({ min: -500, max: 3000, noNaN: true }),
        fc.double({ min: 0.25, max: 1, noNaN: true }),
        fc.double({ min: 0, max: 4, noNaN: true }),
        (fx, fy, s, hop) => {
          const r = slimeDrawRect({ x: fx, y: fy }, s, hop)
          for (const v of [r.x, r.y, r.w, r.h]) expect(Number.isInteger(v)).toBe(true)
          expect(r.x).toBeLessThanOrEqual(fx - 35 * s)
          expect(r.x + r.w).toBeGreaterThanOrEqual(fx + 35 * s)
          expect(r.y).toBeLessThanOrEqual(fy - 53 * s - hop)
          expect(r.y + r.h).toBeGreaterThanOrEqual(fy + 11 * s)
        },
      ),
    )
  })
})
