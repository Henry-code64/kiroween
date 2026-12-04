import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { INITIAL_TRIP, stepTrip, tripPath, tripScale, TRIP_SECONDS } from './roomTrip'
import type { TripPhase, TripState } from './roomTrip'
import { MINI_SCALE } from './overlayLayout'

const allowed: Record<TripPhase, TripPhase[]> = {
  outside: ['outside', 'entering'],
  entering: ['entering', 'inside'],
  inside: ['inside', 'leaving'],
  leaving: ['leaving', 'outside'],
}

describe('stepTrip', () => {
  it('does not start without wanting the room and being at the door', () => {
    expect(stepTrip(INITIAL_TRIP, true, false, 1)).toEqual(INITIAL_TRIP)
    expect(stepTrip(INITIAL_TRIP, false, true, 1)).toEqual(INITIAL_TRIP)
    expect(stepTrip(INITIAL_TRIP, true, true, 0.1).phase).toBe('entering')
  })

  it('goes in, stays in, and walks out when the room is no longer wanted', () => {
    let s: TripState = { phase: 'entering', progress: 0 }
    for (let i = 0; i < 100 && s.phase !== 'inside'; i++) s = stepTrip(s, true, true, 0.1)
    expect(s.phase).toBe('inside')
    expect(stepTrip(s, true, false, 1)).toEqual(s)
    s = stepTrip(s, false, false, 0.1)
    expect(s.phase).toBe('leaving')
    for (let i = 0; i < 100 && s.phase !== 'outside'; i++) s = stepTrip(s, false, false, 0.1)
    expect(s.phase).toBe('outside')
    expect(TRIP_SECONDS).toBeGreaterThan(1)
  })

  it('only follows allowed phase changes and keeps progress, scale and path in range', () => {
    fc.assert(
      fc.property(fc.array(fc.tuple(fc.boolean(), fc.boolean(), fc.double({ min: -1, max: 1, noNaN: true })), { maxLength: 300 }), (inputs) => {
        let s = INITIAL_TRIP
        for (const [wants, door, dt] of inputs) {
          const next = stepTrip(s, wants, door, dt)
          if (!allowed[s.phase].includes(next.phase)) return false
          if (!(next.progress >= 0 && next.progress <= 1)) return false
          const scale = tripScale(next)
          const path = tripPath(next)
          if (!(scale >= MINI_SCALE - 1e-9 && scale <= 1 + 1e-9)) return false
          if (!(path >= 0 && path <= 2)) return false
          s = next
        }
        return true
      }),
    )
  })

  it('shrinks to the miniature scale before it reaches the door', () => {
    expect(tripScale({ phase: 'outside', progress: 0 })).toBe(1)
    expect(tripScale({ phase: 'entering', progress: 0.4 })).toBeCloseTo(MINI_SCALE)
    expect(tripScale({ phase: 'inside', progress: 0 })).toBe(MINI_SCALE)
    expect(tripPath({ phase: 'entering', progress: 0.4 })).toBeCloseTo(1)
  })

  it('uses literal scales: 1 outside, 0.25 inside and at entering 0.4, between in the middle (R2)', () => {
    expect(tripScale({ phase: 'outside', progress: 0 })).toBe(1)
    expect(tripScale({ phase: 'inside', progress: 0 })).toBe(0.25)
    expect(tripScale({ phase: 'entering', progress: 0.4 })).toBeCloseTo(0.25, 10)
    const mid = tripScale({ phase: 'entering', progress: 0.2 })
    expect(mid).toBeGreaterThan(0.25)
    expect(mid).toBeLessThan(1)
    expect(mid).toBeCloseTo(0.625, 10)
    const midLeave = tripScale({ phase: 'leaving', progress: 0.8 })
    expect(midLeave).toBeGreaterThan(0.25)
    expect(midLeave).toBeLessThan(1)
  })
})
