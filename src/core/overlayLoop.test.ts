import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { FRAME_ACTIVE_MS, FRAME_IDLE_MS, frameDt, loopDelay, slimeDrawRect } from './overlayLoop'

// R9 (loop speed and dirty rectangle), R11 (loop stops at home)

describe('R11 loopDelay', () => {
  const bools = [false, true]
  const cases: Array<[boolean, boolean, boolean, boolean, boolean]> = []
  for (const a of bools)
    for (const b of bools)
      for (const c of bools)
        for (const d of bools) for (const e of bools) cases.push([a, b, c, d, e])
  // The input has 5 flags, so every combination is 32 cases (a superset of the 16 in the task).
  it('covers all combinations', () => {
    expect(cases.length).toBe(32)
  })

  it.each(cases)('animating=%s bubbleOn=%s blinking=%s atHome=%s hidden=%s', (animating, bubbleOn, blinking, atHome, hidden) => {
    const d = loopDelay({ animating, bubbleOn, blinking, atHome, hidden })
    if (atHome && hidden) expect(d).toBeNull()
    else if (animating || bubbleOn || blinking) expect(d).toBe(33)
    else expect(d).toBe(200)
  })

  it('has the constants from the spec', () => {
    expect(FRAME_ACTIVE_MS).toBe(33)
    expect(FRAME_IDLE_MS).toBe(200)
  })

  it('stops only when at home and hidden, even if animating', () => {
    expect(loopDelay({ animating: true, bubbleOn: true, blinking: true, atHome: true, hidden: true })).toBeNull()
    expect(loopDelay({ animating: false, bubbleOn: false, blinking: false, atHome: true, hidden: false })).toBe(200)
    expect(loopDelay({ animating: false, bubbleOn: false, blinking: false, atHome: false, hidden: true })).toBe(200)
  })
})

describe('R9 frameDt', () => {
  it('is 0 after a stop', () => {
    expect(frameDt(null, 5000)).toBe(0)
  })
  it('converts ms to seconds', () => {
    expect(frameDt(1000, 1033)).toBeCloseTo(0.033, 6)
  })
  it('clamps long gaps to 0.25', () => {
    expect(frameDt(0, 60000)).toBe(0.25)
  })
  it('gives 0 for a negative gap', () => {
    expect(frameDt(2000, 1000)).toBe(0)
  })
  it('gives 0 for non-finite times', () => {
    expect(frameDt(0, NaN)).toBe(0)
    expect(frameDt(NaN, 100)).toBe(0)
    expect(frameDt(0, Infinity)).toBe(0)
  })
  it('always stays within 0 to 0.25', () => {
    fc.assert(
      fc.property(fc.double({ noNaN: true, min: -1e9, max: 1e9 }), fc.double({ noNaN: true, min: -1e9, max: 1e9 }), (a, b) => {
        const dt = frameDt(a, b)
        expect(dt).toBeGreaterThanOrEqual(0)
        expect(dt).toBeLessThanOrEqual(0.25)
      }),
    )
  })
})

describe('R9 slimeDrawRect', () => {
  it('has whole-number fields and holds the art and book boxes', () => {
    fc.assert(
      fc.property(
        fc.double({ noNaN: true, min: -500, max: 2000 }),
        fc.double({ noNaN: true, min: -500, max: 2000 }),
        fc.double({ noNaN: true, min: 0.25, max: 1 }),
        fc.double({ noNaN: true, min: 0, max: 4 }),
        (fx, fy, s, hop) => {
          const r = slimeDrawRect({ x: fx, y: fy }, s, hop)
          for (const v of [r.x, r.y, r.w, r.h]) expect(Number.isInteger(v)).toBe(true)
          // art box
          expect(r.x).toBeLessThanOrEqual(fx - 33 * s)
          expect(r.x + r.w).toBeGreaterThanOrEqual(fx + 31 * s)
          expect(r.y).toBeLessThanOrEqual(fy - 53 * s - hop)
          expect(r.y + r.h).toBeGreaterThanOrEqual(fy + 11 * s)
          // book box
          expect(r.x).toBeLessThanOrEqual(fx - 35 * s)
          expect(r.x + r.w).toBeGreaterThanOrEqual(fx + 35 * s)
          expect(r.w).toBeGreaterThan(0)
          expect(r.h).toBeGreaterThan(0)
        },
      ),
      { numRuns: 500 },
    )
  })

  it('gives a known box for a simple case', () => {
    expect(slimeDrawRect({ x: 100, y: 100 }, 1, 0)).toEqual({ x: 64, y: 46, w: 72, h: 66 })
  })
})
