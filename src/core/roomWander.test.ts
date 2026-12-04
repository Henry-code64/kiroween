import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { makeRng } from './rng'
import { ROOM_SIZE } from './room'
import type { Placement } from './room'
import { toScreen } from './roomLayout'
import { initWander, stepWander, wanderFeet, WANDER_STEP_MS } from './roomWander'
import { nextWalkDelay, walkable } from './slime'

const none: Placement[] = []

describe('roomWander', () => {
  it('starts on a walkable cell and reports its feet', () => {
    const w = initWander(none, makeRng(1))
    expect(walkable(none, w.cell)).toBe(true)
    const [x, y] = toScreen(w.cell[0] + 0.5, w.cell[1] + 0.5)
    expect(wanderFeet(w)).toEqual({ x, y })
  })

  it('stands still before the delay and moves after it', () => {
    const rand = makeRng(7)
    const w0 = initWander(none, rand)
    const still = stepWander(w0, none, w0.wait - 1, rand)
    expect(still.cell).toEqual(w0.cell)
    expect(still.path).toEqual([])
    let w = stepWander(w0, none, w0.wait + 1, rand)
    expect(w.path.length).toBeGreaterThan(0)
    w = stepWander(w, none, WANDER_STEP_MS * 4, rand)
    expect(w.cell).not.toEqual(w0.cell)
  })

  it('moves in whole quarter steps within a tile', () => {
    const rand = makeRng(3)
    const w0 = initWander(none, rand)
    const w1 = stepWander(w0, none, w0.wait + WANDER_STEP_MS * 0.3, rand)
    const a = wanderFeet(w0)
    const b = wanderFeet(w1)
    expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeGreaterThan(0)
    expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeLessThan(15)
  })

  it('never stands on a cell walkable rejects', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 100000 }), fc.array(fc.integer({ min: 20, max: 4000 }), { maxLength: 400 }), (seed, dts) => {
        const rand = makeRng(seed)
        const placed: Placement[] = [
          { id: 'sofa', x: 3, y: 3, rot: 0 },
          { id: 'armchair', x: 4, y: 5, rot: 0 },
        ]
        let w = initWander(placed, rand)
        for (const dt of dts) {
          w = stepWander(w, placed, dt * 30, rand)
          expect(walkable(placed, w.cell)).toBe(true)
          expect(w.cell[0]).toBeGreaterThanOrEqual(0)
          expect(w.cell[0]).toBeLessThan(ROOM_SIZE)
        }
      }),
    )
  })

  it('wait uses nextWalkDelay range', () => {
    const w = initWander(none, () => 0)
    expect(w.wait).toBe(nextWalkDelay(() => 0))
  })
})
