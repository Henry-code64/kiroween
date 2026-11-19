import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { clampToWorkArea, fallStep } from './petDrag'
import { PET_SIZE } from './petWalk'
import type { WorkArea } from './petWalk'

const workAreaArb: fc.Arbitrary<WorkArea> = fc.record({
  x: fc.integer({ min: -3000, max: 3000 }),
  y: fc.integer({ min: -3000, max: 3000 }),
  width: fc.integer({ min: PET_SIZE, max: 8000 }),
  height: fc.integer({ min: PET_SIZE, max: 4000 }),
})

describe('clampToWorkArea', () => {
  const wa: WorkArea = { x: 0, y: 0, width: 1000, height: 600 }

  it('leaves positions inside the work area alone', () => {
    expect(clampToWorkArea(wa, 100, 50)).toEqual({ x: 100, y: 50 })
  })

  it('pulls positions back inside', () => {
    expect(clampToWorkArea(wa, -50, -50)).toEqual({ x: 0, y: 0 })
    expect(clampToWorkArea(wa, 5000, 5000)).toEqual({ x: 1000 - PET_SIZE, y: 600 - PET_SIZE })
  })

  it('always lands inside the work area for any cursor position', () => {
    fc.assert(
      fc.property(
        workAreaArb,
        fc.oneof(fc.integer({ min: -100000, max: 100000 }), fc.double(), fc.constant(NaN), fc.constant(Infinity)),
        fc.oneof(fc.integer({ min: -100000, max: 100000 }), fc.double(), fc.constant(NaN), fc.constant(-Infinity)),
        (w, x, y) => {
          const c = clampToWorkArea(w, x, y)
          return (
            c.x >= w.x && c.x <= w.x + w.width - PET_SIZE && c.y >= w.y && c.y <= w.y + w.height - PET_SIZE
          )
        },
      ),
    )
  })
})

describe('fallStep', () => {
  it('speeds up while falling and lands on the ground', () => {
    let s = { y: 0, velocity: 0 }
    let steps = 0
    while (s.y < 500 && steps < 1000) {
      const next = fallStep(s.y, 500, s.velocity)
      expect(next.y).toBeGreaterThan(s.y)
      s = next
      steps++
    }
    expect(s).toEqual({ y: 500, velocity: 0 })
  })

  it('never goes past the ground and never produces NaN', () => {
    fc.assert(
      fc.property(fc.integer({ min: -1000, max: 3000 }), fc.integer({ min: 0, max: 2000 }), fc.double({ noNaN: false }), (y, ground, v) => {
        const r = fallStep(y, ground, v)
        return Number.isFinite(r.y) && Number.isFinite(r.velocity) && r.y <= Math.max(ground, y)
      }),
    )
  })
})
