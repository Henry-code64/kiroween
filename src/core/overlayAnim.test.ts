import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { FRAME_MS, frameAt, initBlink, stepBlink } from './overlayAnim'

// R5, R12
describe('frameAt', () => {
  it('alternates every second', () => {
    expect(FRAME_MS).toBe(1000)
    expect([0, 999, 1000, 2000].map((t) => frameAt(t, false))).toEqual([1, 1, 2, 1])
  })
  it('stays on frame 1 in reduced motion', () => {
    expect(frameAt(1000, true)).toBe(1)
    expect(frameAt(3000, true)).toBe(1)
  })
})

describe('blink', () => {
  const zero = () => 0
  it('starts 3000 ms after init and holds 150 ms', () => {
    const s0 = initBlink(0, zero)
    expect(s0.startAt).toBe(3000)
    expect(stepBlink(s0, 2999, zero, true).blinking).toBe(false)
    expect(stepBlink(s0, 3000, zero, true).blinking).toBe(true)
    expect(stepBlink(s0, 3149, zero, true).blinking).toBe(true)
    const done = stepBlink(s0, 3150, zero, true)
    expect(done.blinking).toBe(false)
    expect(done.state.startAt).toBeGreaterThanOrEqual(3150 + 3000)
  })
  it('start delay is 3000 to 5999 for any rand', () => {
    fc.assert(
      fc.property(fc.double({ min: 0, max: 1, maxExcluded: true, noNaN: true }), (r) => {
        const d = initBlink(0, () => r).startAt
        expect(d).toBeGreaterThanOrEqual(3000)
        expect(d).toBeLessThan(6000)
      }),
    )
  })
  it('stops a blink when disabled mid-blink and reschedules', () => {
    const s0 = initBlink(0, zero)
    const r = stepBlink(s0, 3050, zero, false)
    expect(r.blinking).toBe(false)
    expect(r.state.startAt).toBe(3050 + 3000)
  })
  it('keeps the same state while waiting', () => {
    const s0 = initBlink(0, zero)
    expect(stepBlink(s0, 100, zero, true).state).toBe(s0)
  })
  it('survives bad rand values (NaN, negative, above 1)', () => {
    for (const r of [NaN, -5, 7, Infinity]) {
      const d = initBlink(0, () => r).startAt
      expect(d).toBeGreaterThanOrEqual(3000)
      expect(d).toBeLessThan(6000)
    }
  })
  it('frameAt is always 1 or 2, and always 1 when reduced', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 10_000_000 }), (t) => {
        expect([1, 2]).toContain(frameAt(t, false))
        expect(frameAt(t, true)).toBe(1)
      }),
    )
  })
  it('never blinks when disabled', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 100000 }), (t) => {
        const s = initBlink(0, zero)
        expect(stepBlink(s, t, zero, false).blinking).toBe(false)
      }),
    )
  })
})
