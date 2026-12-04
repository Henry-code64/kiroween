import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { hitTest, interactiveStep, INITIAL_INTERACTIVE, pointInRect, HIT_HOLD_MS, SLIME_HIT_MARGIN, releaseDelay } from './hitTest'

describe('releaseDelay (R10)', () => {
  it('is null when the window is click-through', () => {
    expect(releaseDelay(INITIAL_INTERACTIVE, 1000)).toBeNull()
  })

  it('counts down the hold time and never goes below 0', () => {
    const s = { interactive: true, lastOverMs: 1000 }
    expect(releaseDelay(s, 1000)).toBe(100)
    expect(releaseDelay(s, 1060)).toBe(40)
    expect(releaseDelay(s, 1100)).toBe(0)
    expect(releaseDelay(s, 5000)).toBe(0)
  })

  it('accepts a custom hold time', () => {
    expect(releaseDelay({ interactive: true, lastOverMs: 0 }, 10, 50)).toBe(40)
  })

  it('reaches 0 exactly when interactiveStep releases', () => {
    const s = { interactive: true, lastOverMs: 1000 }
    const now = 1000 + (releaseDelay(s, 1000) as number)
    expect(releaseDelay(s, now)).toBe(0)
    expect(interactiveStep(s, false, now).interactive).toBe(false)
  })
})

describe('releaseDelay edge cases and properties (R10)', () => {
  it('is 0 when interactive with no recorded hit', () => {
    expect(releaseDelay({ interactive: true, lastOverMs: -Infinity }, 0)).toBe(0)
  })

  it('is 0 for a zero hold time and null when not interactive, whatever the clock', () => {
    expect(releaseDelay({ interactive: true, lastOverMs: 500 }, 500, 0)).toBe(0)
    expect(releaseDelay({ interactive: false, lastOverMs: 500 }, 500)).toBeNull()
  })

  it('stays within 0 and the hold time, and matches interactiveStep', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 100000 }),
        fc.integer({ min: 0, max: 200 }),
        fc.integer({ min: 0, max: 1000 }),
        (last, elapsed, hold) => {
          const s = { interactive: true, lastOverMs: last }
          const now = last + elapsed
          const d = releaseDelay(s, now, hold) as number
          expect(d).toBeGreaterThanOrEqual(0)
          expect(d).toBeLessThanOrEqual(hold)
          // the window is released exactly when no delay is left
          expect(interactiveStep(s, false, now, hold).interactive).toBe(d > 0)
        },
      ),
    )
  })
})

const rectArb = fc.record({
  x: fc.integer({ min: -2000, max: 2000 }),
  y: fc.integer({ min: -2000, max: 2000 }),
  w: fc.integer({ min: 1, max: 1000 }),
  h: fc.integer({ min: 1, max: 1000 }),
})

describe('pointInRect', () => {
  it('always hits a point inside the box, margin or not', () => {
    fc.assert(
      fc.property(rectArb, fc.double({ min: 0, max: 1, noNaN: true }), fc.double({ min: 0, max: 1, noNaN: true }), fc.integer({ min: 0, max: 20 }), (r, fx, fy, m) =>
        pointInRect({ x: r.x + fx * r.w, y: r.y + fy * r.h }, r, m),
      ),
    )
  })

  it('counts the margin around the box', () => {
    const r = { x: 100, y: 100, w: 40, h: 20 }
    expect(pointInRect({ x: 92, y: 110 }, r, SLIME_HIT_MARGIN)).toBe(true)
    expect(pointInRect({ x: 91, y: 110 }, r, SLIME_HIT_MARGIN)).toBe(false)
    expect(pointInRect({ x: 148, y: 128 }, r, SLIME_HIT_MARGIN)).toBe(true)
    expect(pointInRect({ x: 149, y: 129 }, r, SLIME_HIT_MARGIN)).toBe(false)
  })

  it('never hits a point that is farther than the margin away', () => {
    fc.assert(
      fc.property(rectArb, fc.integer({ min: 0, max: 20 }), fc.integer({ min: 1, max: 5000 }), fc.constantFrom('left', 'right', 'up', 'down'), (r, m, gap, side) => {
        const p =
          side === 'left'
            ? { x: r.x - m - gap, y: r.y }
            : side === 'right'
              ? { x: r.x + r.w + m + gap, y: r.y }
              : side === 'up'
                ? { x: r.x, y: r.y - m - gap }
                : { x: r.x, y: r.y + r.h + m + gap }
        return !pointInRect(p, r, m)
      }),
    )
  })

  it('never hits with NaN or infinite coordinates', () => {
    expect(pointInRect({ x: NaN, y: 0 }, { x: -1e9, y: -1e9, w: 2e9, h: 2e9 })).toBe(false)
    expect(pointInRect({ x: 0, y: Infinity }, { x: -1e9, y: -1e9, w: 2e9, h: 2e9 })).toBe(false)
  })
})

describe('hitTest', () => {
  const targets = [
    { id: 'bubble' as const, rect: { x: 0, y: 0, w: 50, h: 20 } },
    { id: 'slime' as const, rect: { x: 40, y: 10, w: 40, h: 30 }, margin: 8 },
    { id: 'room' as const, rect: { x: 200, y: 200, w: 100, h: 100 } },
  ]
  it('returns the first target in list order, so the topmost wins', () => {
    expect(hitTest({ x: 45, y: 15 }, targets)).toBe('bubble')
    expect(hitTest({ x: 70, y: 35 }, targets)).toBe('slime')
    expect(hitTest({ x: 250, y: 250 }, targets)).toBe('room')
    expect(hitTest({ x: 500, y: 500 }, targets)).toBeNull()
  })
})

describe('interactiveStep', () => {
  it('turns on at once and off only after the hold time', () => {
    let s = INITIAL_INTERACTIVE
    s = interactiveStep(s, true, 1000)
    expect(s.interactive).toBe(true)
    s = interactiveStep(s, false, 1000 + HIT_HOLD_MS - 1)
    expect(s.interactive).toBe(true)
    s = interactiveStep(s, false, 1000 + HIT_HOLD_MS)
    expect(s.interactive).toBe(false)
  })

  it('a hit during the hold time restarts it', () => {
    let s = interactiveStep(INITIAL_INTERACTIVE, true, 0)
    s = interactiveStep(s, false, 90)
    s = interactiveStep(s, true, 95)
    s = interactiveStep(s, false, 150)
    expect(s.interactive).toBe(true)
  })
})
