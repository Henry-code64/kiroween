import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { PET_STATES } from './petSnapshot'
import type { PetState } from './petSnapshot'
import { groundY, maxX, PET_SIZE, stepWalk } from './petWalk'
import type { Direction, WalkResult, WorkArea } from './petWalk'

const workAreaArb: fc.Arbitrary<WorkArea> = fc.record({
  x: fc.integer({ min: -3000, max: 3000 }),
  y: fc.integer({ min: -3000, max: 3000 }),
  width: fc.integer({ min: PET_SIZE, max: 8000 }),
  height: fc.integer({ min: PET_SIZE, max: 4000 }),
})
const directionArb: fc.Arbitrary<Direction> = fc.constantFrom<Direction>(1, -1)
const stillStates: PetState[] = ['study', 'sleep', 'held', 'dizzy']
const area: WorkArea = { x: 0, y: 0, width: 1000, height: 600 }

describe('stepWalk', () => {
  it('moves in the walking direction', () => {
    const r = stepWalk({ workArea: area, x: 100, direction: 1, speed: 2, state: 'walk', paused: false, seed: 0.5 })
    expect(r).toEqual({ x: 102, direction: 1, pause: false })
  })

  it('stops at the right edge and turns around', () => {
    const edge = maxX(area)
    const r = stepWalk({ workArea: area, x: edge - 1, direction: 1, speed: 5, state: 'walk', paused: false, seed: 0.5 })
    expect(r).toEqual({ x: edge, direction: -1, pause: false })
  })

  it('stops at the left edge and turns around', () => {
    const r = stepWalk({ workArea: area, x: 1, direction: -1, speed: 5, state: 'walk', paused: false, seed: 0.5 })
    expect(r).toEqual({ x: 0, direction: 1, pause: false })
  })

  it('pauses on a low seed and resumes on a low seed', () => {
    const start = stepWalk({ workArea: area, x: 100, direction: 1, speed: 2, state: 'walk', paused: false, seed: 0 })
    expect(start).toEqual({ x: 100, direction: 1, pause: true })
    const stay = stepWalk({ workArea: area, x: 100, direction: 1, speed: 2, state: 'walk', paused: true, seed: 0.5 })
    expect(stay.pause).toBe(true)
    const resume = stepWalk({ workArea: area, x: 100, direction: 1, speed: 2, state: 'walk', paused: true, seed: 0 })
    expect(resume.pause).toBe(false)
  })

  it('puts the pet on the bottom edge of the work area', () => {
    expect(groundY({ x: 0, y: 25, width: 1000, height: 600 })).toBe(25 + 600 - PET_SIZE)
  })
})

describe('stepWalk properties', () => {
  it('keeps x inside the work area for any start, step count and seeds', () => {
    fc.assert(
      fc.property(
        workAreaArb,
        fc.integer({ min: -20000, max: 20000 }),
        directionArb,
        fc.double({ min: 0, max: 50, noNaN: true }),
        fc.array(fc.double({ min: 0, max: 1, noNaN: true, maxExcluded: true }), { minLength: 1, maxLength: 300 }),
        (wa, startX, dir, speed, seeds) => {
          let x = startX
          let direction = dir
          let paused = false
          for (const seed of seeds) {
            const r = stepWalk({ workArea: wa, x, direction, speed, state: 'walk', paused, seed })
            if (!(r.x >= wa.x && r.x <= wa.x + wa.width - PET_SIZE)) return false
            if (Number.isNaN(r.x)) return false
            ;({ x, direction, pause: paused } = r)
          }
          return true
        },
      ),
    )
  })

  it('turns around exactly when it reaches an edge', () => {
    fc.assert(
      fc.property(workAreaArb, directionArb, fc.double({ min: 0.5, max: 50, noNaN: true }), (wa, dir, speed) => {
        const lo = wa.x
        const hi = maxX(wa)
        // Start next to the edge the pet is heading for.
        const x = dir === 1 ? hi : lo
        const r = stepWalk({ workArea: wa, x, direction: dir, speed, state: 'walk', paused: false, seed: 0.9 })
        return r.direction === (dir === 1 ? -1 : 1) && r.x === x
      }),
    )
  })

  it('never moves in study, sleep, held or dizzy', () => {
    fc.assert(
      fc.property(
        workAreaArb,
        fc.integer({ min: 0, max: 8000 }),
        directionArb,
        fc.double({ min: 0, max: 50, noNaN: true }),
        fc.constantFrom(...stillStates),
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.boolean(),
        (wa, offset, dir, speed, state, seed, paused) => {
          const x = Math.min(maxX(wa), wa.x + offset)
          const r = stepWalk({ workArea: wa, x, direction: dir, speed, state, paused, seed })
          return r.x === x && r.direction === dir
        },
      ),
    )
  })

  it('never returns NaN, even for bad input', () => {
    const weird = fc.oneof(fc.double(), fc.constant(NaN), fc.constant(Infinity), fc.constant(-Infinity))
    fc.assert(
      fc.property(
        fc.record({ x: weird, y: weird, width: weird, height: weird }),
        weird,
        weird,
        weird,
        fc.constantFrom(...PET_STATES),
        fc.boolean(),
        (wa, x, speed, seed, state, paused) => {
          const r: WalkResult = stepWalk({ workArea: wa, x, direction: 1, speed, state, paused, seed })
          return Number.isFinite(r.x) && (r.direction === 1 || r.direction === -1)
        },
      ),
    )
  })
})
