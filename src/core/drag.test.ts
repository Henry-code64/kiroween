import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { clampBoxToArea, fallStep, groundFor } from './drag'

const size = { w: 22, h: 9 }
const areaArb = fc.record({
  x: fc.integer({ min: -500, max: 500 }),
  y: fc.integer({ min: -500, max: 500 }),
  w: fc.integer({ min: 22, max: 3000 }),
  h: fc.integer({ min: 9, max: 2000 }),
})
const coord = fc.oneof(fc.integer({ min: -100000, max: 100000 }), fc.double(), fc.constant(NaN), fc.constant(Infinity), fc.constant(-Infinity))

describe('clampBoxToArea', () => {
  const area = { x: 0, y: 0, w: 800, h: 400 }
  it('leaves a position inside the area alone', () => {
    expect(clampBoxToArea(area, { x: 100, y: 50 }, size)).toEqual({ x: 100, y: 50 })
  })
  it('pulls the box back inside', () => {
    expect(clampBoxToArea(area, { x: -50, y: -50 }, size)).toEqual({ x: 0, y: 0 })
    expect(clampBoxToArea(area, { x: 9999, y: 9999 }, size)).toEqual({ x: 800 - 22, y: 400 - 9 })
  })
  it('always lands inside the work area for any cursor position', () => {
    fc.assert(
      fc.property(areaArb, coord, coord, (a, x, y) => {
        const c = clampBoxToArea(a, { x, y }, size)
        return c.x >= a.x && c.x <= a.x + a.w - size.w && c.y >= a.y && c.y <= a.y + a.h - size.h
      }),
    )
  })
})

describe('groundFor and fallStep', () => {
  const area = { x: 0, y: 0, w: 800, h: 400 }
  it('rests on the screen bottom, or on top of the room when dropped above it', () => {
    expect(groundFor(area, [], { x: 100, y: 50 }, size)).toBe(400 - 9)
    const room = { x: 600, y: 300, w: 160, h: 80 }
    expect(groundFor(area, [room], { x: 650, y: 100 }, size)).toBe(300 - 9)
    expect(groundFor(area, [room], { x: 100, y: 100 }, size)).toBe(400 - 9)
  })

  it('speeds up while falling and lands exactly on the ground', () => {
    let s = { y: 0, vy: 0 }
    let frames = 0
    let last = -1
    while (s.y < 300 && frames < 2000) {
      const next = fallStep(s.y, 300, s.vy, 1 / 30)
      expect(next.y).toBeGreaterThan(last)
      last = next.y
      s = next
      frames++
    }
    expect(s).toEqual({ y: 300, vy: 0 })
  })

  it('never passes the ground and never returns NaN', () => {
    fc.assert(
      fc.property(fc.integer({ min: -1000, max: 3000 }), fc.integer({ min: 0, max: 2000 }), coord, coord, (y, ground, vy, dt) => {
        const r = fallStep(y, ground, vy, dt)
        return Number.isFinite(r.y) && Number.isFinite(r.vy) && r.y <= Math.max(ground, y)
      }),
    )
  })
})
