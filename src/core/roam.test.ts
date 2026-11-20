import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { PET_STATES } from './petState'
import type { PetState } from './petState'
import { makeRng } from './rng'
import { overlaps, stepRoam } from './roam'
import type { Facing, Rect, RoamInput, Size, Vec } from './roam'

const size: Size = { w: 22, h: 9 }
const boundsArb = fc.record({
  x: fc.integer({ min: -200, max: 200 }),
  y: fc.integer({ min: -200, max: 200 }),
  w: fc.integer({ min: 400, max: 1800 }),
  h: fc.integer({ min: 300, max: 1000 }),
})
/** An obstacle at most a third of the bounds, fully inside them. */
const scenarioArb = boundsArb.chain((bounds) =>
  fc.record({
    bounds: fc.constant(bounds),
    obstacle: fc.record({
      fx: fc.double({ min: 0, max: 1, noNaN: true }),
      fy: fc.double({ min: 0, max: 1, noNaN: true }),
      fw: fc.double({ min: 0.05, max: 0.33, noNaN: true }),
      fh: fc.double({ min: 0.05, max: 0.33, noNaN: true }),
    }),
    start: fc.record({ fx: fc.double({ min: -0.2, max: 1.2, noNaN: true }), fy: fc.double({ min: -0.2, max: 1.2, noNaN: true }) }),
    seed: fc.integer(),
    steps: fc.integer({ min: 1, max: 250 }),
    dt: fc.double({ min: 0, max: 0.2, noNaN: true }),
  }),
).map((s) => {
  const o: Rect = {
    w: s.obstacle.fw * s.bounds.w,
    h: s.obstacle.fh * s.bounds.h,
    x: s.bounds.x + s.obstacle.fx * (s.bounds.w * (1 - s.obstacle.fw)),
    y: s.bounds.y + s.obstacle.fy * (s.bounds.h * (1 - s.obstacle.fh)),
  }
  const start: Vec = { x: s.bounds.x + s.start.fx * s.bounds.w, y: s.bounds.y + s.start.fy * s.bounds.h }
  return { bounds: s.bounds, obstacle: o, start, seed: s.seed, steps: s.steps, dt: s.dt }
})

const base = (over: Partial<RoamInput>): RoamInput => ({
  bounds: { x: 0, y: 0, w: 800, h: 500 },
  obstacles: [],
  size,
  pos: { x: 100, y: 100 },
  facing: 1,
  target: null,
  state: 'walk',
  speed: 40,
  dt: 0.1,
  rng: makeRng(1),
  pauseLeft: 0,
  ...over,
})

describe('stepRoam', () => {
  it('moves toward its target at the given speed and faces that way', () => {
    const r = stepRoam(base({ target: { x: 300, y: 100 }, dt: 0.2 }))
    expect(r.pos.x).toBeCloseTo(108)
    expect(r.facing).toBe(1)
    expect(r.moved).toBe(true)
    const left = stepRoam(base({ pos: { x: 500, y: 100 }, target: { x: 300, y: 100 }, dt: 0.2 }))
    expect(left.facing).toBe(-1)
  })

  it('reports arrival and then pauses or picks a new waypoint', () => {
    const r = stepRoam(base({ target: { x: 102, y: 100 }, dt: 0.2 }))
    expect(r.arrived).toBe(true)
    expect(r.pos).toEqual({ x: 102, y: 100 })
    expect(r.target).toBeNull()
  })

  it('stays in place while paused', () => {
    const r = stepRoam(base({ pauseLeft: 2, dt: 0.2 }))
    expect(r.moved).toBe(false)
    expect(r.pauseLeft).toBeCloseTo(1.8)
  })

  it('caps a long frame so a stall cannot make the slime jump', () => {
    const r = stepRoam(base({ target: { x: 700, y: 100 }, dt: 5 }))
    expect(r.pos.x).toBeCloseTo(110) // 0.25s at 40 px/s
  })

  it('walks around the room instead of through it', () => {
    const room: Rect = { x: 200, y: 50, w: 100, h: 100 }
    let input = base({ pos: { x: 100, y: 100 }, target: { x: 400, y: 100 }, obstacles: [room], dt: 0.1 })
    for (let i = 0; i < 400; i++) {
      const r = stepRoam(input)
      expect(overlaps({ ...r.pos, ...size }, room)).toBe(false)
      input = { ...input, pos: r.pos, facing: r.facing, target: r.target ?? { x: 400, y: 100 } }
    }
  })

  it('pushes a slime that starts inside the room out of it', () => {
    const room: Rect = { x: 200, y: 200, w: 100, h: 100 }
    const r = stepRoam(base({ pos: { x: 230, y: 230 }, obstacles: [room] }))
    expect(overlaps({ ...r.pos, ...size }, room)).toBe(false)
  })

  it('crosses the room while passing through (entering or leaving)', () => {
    const room: Rect = { x: 200, y: 50, w: 100, h: 100 }
    const r = stepRoam(base({ pos: { x: 190, y: 100 }, target: { x: 250, y: 100 }, obstacles: [room], passThrough: true, state: 'rest', dt: 0.2 }))
    expect(r.pos.x).toBeGreaterThan(190)
  })
})

describe('stepRoam properties', () => {
  it('stays inside the bounds, never inside the room, never NaN', () => {
    fc.assert(
      fc.property(scenarioArb, fc.constantFrom<PetState>('idle', 'walk', 'study', 'rest', 'angry'), ({ bounds, obstacle, start, seed, steps, dt }, state) => {
        const rng = makeRng(seed)
        let pos = start
        let facing: Facing = 1
        let target: Vec | null =
          state === 'idle' || state === 'walk' ? null : { x: bounds.x + rng() * bounds.w, y: bounds.y + rng() * bounds.h }
        let pauseLeft = 0
        for (let i = 0; i < steps; i++) {
          const r = stepRoam({ bounds, obstacles: [obstacle], size, pos, facing, target, state, speed: 130, dt, rng, pauseLeft })
          const box: Rect = { ...r.pos, ...size }
          const inside =
            box.x >= bounds.x - 1e-9 && box.y >= bounds.y - 1e-9 && box.x + box.w <= bounds.x + bounds.w + 1e-9 && box.y + box.h <= bounds.y + bounds.h + 1e-9
          if (!inside || overlaps(box, obstacle) || !Number.isFinite(r.pos.x) || !Number.isFinite(r.pos.y)) return false
          ;({ pos, facing, pauseLeft } = r)
          target = r.target
        }
        return true
      }),
      { numRuns: 150 },
    )
  })

  it('does not move in sleep, held, dizzy, sad or happy', () => {
    fc.assert(
      fc.property(scenarioArb, fc.constantFrom<PetState>('sleep', 'held', 'dizzy', 'sad', 'happy'), fc.double({ min: 0, max: 200, noNaN: true }), ({ bounds, obstacle, seed, steps, dt }, state, speed) => {
        const rng = makeRng(seed)
        // A start that is inside the bounds and outside the room, so nothing needs correcting.
        const start: Vec = { x: bounds.x + 1, y: bounds.y + 1 }
        if (overlaps({ ...start, ...size }, obstacle)) return true
        let pos = start
        for (let i = 0; i < steps; i++) {
          const r = stepRoam({ bounds, obstacles: [obstacle], size, pos, facing: 1, target: { x: bounds.x + 300, y: bounds.y + 200 }, state, speed, dt, rng, pauseLeft: 0 })
          if (r.pos.x !== start.x || r.pos.y !== start.y || r.moved) return false
          pos = r.pos
        }
        return true
      }),
    )
  })

  it('study only walks toward its spot: never farther away, never random', () => {
    fc.assert(
      fc.property(scenarioArb, ({ bounds, obstacle, seed, steps, dt }) => {
        const rng = makeRng(seed)
        const spot: Vec = { x: bounds.x + 5, y: bounds.y + bounds.h - size.h - 5 }
        let pos: Vec = { x: bounds.x + bounds.w / 2, y: bounds.y + 1 }
        if (overlaps({ ...pos, ...size }, obstacle)) return true
        for (let i = 0; i < steps; i++) {
          const before = Math.hypot(spot.x - pos.x, spot.y - pos.y)
          const r = stepRoam({ bounds, obstacles: [], size, pos, facing: 1, target: spot, state: 'study', speed: 40, dt, rng, pauseLeft: 0 })
          if (Math.hypot(spot.x - r.pos.x, spot.y - r.pos.y) > before + 1e-9) return false
          pos = r.pos
        }
        return true
      }),
    )
  })

  it('study without a target does not move', () => {
    fc.assert(
      fc.property(boundsArb, fc.integer(), (bounds, seed) => {
        const pos = { x: bounds.x + 10, y: bounds.y + 10 }
        const r = stepRoam({ bounds, obstacles: [], size, pos, facing: 1, target: null, state: 'study', speed: 40, dt: 0.1, rng: makeRng(seed), pauseLeft: 0 })
        return r.pos.x === pos.x && r.pos.y === pos.y && !r.moved
      }),
    )
  })

  it('never returns NaN, even for bad numbers', () => {
    const weird = fc.oneof(fc.double(), fc.constant(NaN), fc.constant(Infinity), fc.constant(-Infinity))
    fc.assert(
      fc.property(weird, weird, weird, weird, fc.constantFrom(...PET_STATES), (x, y, speed, dt, state) => {
        const r = stepRoam({
          bounds: { x: 0, y: 0, w: 800, h: 500 },
          obstacles: [{ x: 300, y: 200, w: 100, h: 100 }],
          size,
          pos: { x, y },
          facing: 1,
          target: { x: y, y: x },
          state,
          speed,
          dt,
          rng: makeRng(3),
          pauseLeft: 0,
        })
        return Number.isFinite(r.pos.x) && Number.isFinite(r.pos.y)
      }),
    )
  })
})
