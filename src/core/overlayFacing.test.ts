import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { faceDown, moveFacing } from './overlayFacing'
import type { Facing } from './slime'

// R4: movement facing for the desktop slime.
const FACINGS: Facing[] = ['downLeft', 'downRight', 'upLeft', 'upRight']
const facingArb = fc.constantFrom(...FACINGS)

describe('R4 moveFacing: eight compass directions', () => {
  it.each([
    ['right', 5, 0, 'downRight'],
    ['left', -5, 0, 'downLeft'],
    ['down-right', 5, 5, 'downRight'],
    ['down-left', -5, 5, 'downLeft'],
    ['up-right', 5, -5, 'upRight'],
    ['up-left', -5, -5, 'upLeft'],
  ] as const)('%s (%s, %s) gives %s', (_name, dx, dy, expected) => {
    for (const last of FACINGS) expect(moveFacing(dx, dy, last)).toBe(expected)
  })

  it('straight up keeps the last side and shows the back', () => {
    expect(moveFacing(0, -5, 'downLeft')).toBe('upLeft')
    expect(moveFacing(0, -5, 'upLeft')).toBe('upLeft')
    expect(moveFacing(0, -5, 'downRight')).toBe('upRight')
    expect(moveFacing(0, -5, 'upRight')).toBe('upRight')
  })

  it('straight down keeps the last side and faces front', () => {
    expect(moveFacing(0, 5, 'upLeft')).toBe('downLeft')
    expect(moveFacing(0, 5, 'downLeft')).toBe('downLeft')
    expect(moveFacing(0, 5, 'upRight')).toBe('downRight')
    expect(moveFacing(0, 5, 'downRight')).toBe('downRight')
  })
})

describe('R4 moveFacing: up threshold -dy * 2 >= |dx|', () => {
  it('is up exactly at the threshold', () => {
    expect(moveFacing(10, -5, 'downLeft')).toBe('upRight')
    expect(moveFacing(-10, -5, 'downRight')).toBe('upLeft')
  })
  it('is down just past the threshold', () => {
    expect(moveFacing(10.5, -5, 'upLeft')).toBe('downRight')
    expect(moveFacing(-10.5, -5, 'upRight')).toBe('downLeft')
  })
})

describe('R4 moveFacing: zero, tiny and bad input', () => {
  it('zero movement returns last', () => {
    for (const f of FACINGS) expect(moveFacing(0, 0, f)).toBe(f)
  })
  it('movement under 0.01 returns last', () => {
    for (const f of FACINGS) {
      expect(moveFacing(0.005, -0.005, f)).toBe(f)
      expect(moveFacing(-0.009, 0.009, f)).toBe(f)
    }
  })
  it('NaN and Infinity return last', () => {
    for (const f of FACINGS) {
      expect(moveFacing(NaN, 5, f)).toBe(f)
      expect(moveFacing(5, NaN, f)).toBe(f)
      expect(moveFacing(Infinity, 0, f)).toBe(f)
      expect(moveFacing(0, -Infinity, f)).toBe(f)
    }
  })
  it('a tiny dx with a clear dy keeps the side of last', () => {
    expect(moveFacing(0.001, 3, 'upLeft')).toBe('downLeft')
    expect(moveFacing(-0.001, 3, 'upRight')).toBe('downRight')
  })
})

describe('R4 faceDown', () => {
  it.each([
    ['downLeft', 'downLeft'],
    ['upLeft', 'downLeft'],
    ['downRight', 'downRight'],
    ['upRight', 'downRight'],
  ] as const)('%s gives %s', (input, expected) => {
    expect(faceDown(input)).toBe(expected)
  })
})

describe('R4 properties', () => {
  const num = fc.double({ min: -1000, max: 1000, noNaN: true })

  it('result is always one of the four facings', () => {
    fc.assert(
      fc.property(num, num, facingArb, (dx, dy, f) => {
        expect(FACINGS).toContain(moveFacing(dx, dy, f))
      }),
    )
  })

  it('zero movement returns the input', () => {
    fc.assert(fc.property(facingArb, (f) => moveFacing(0, 0, f) === f))
  })

  it('faceDown is never up and keeps the side', () => {
    fc.assert(
      fc.property(facingArb, (f) => {
        const r = faceDown(f)
        expect(r.startsWith('down')).toBe(true)
        expect(r.endsWith('Right')).toBe(f.endsWith('Right'))
      }),
    )
  })

  it('NaN or infinite input returns last', () => {
    const bad = fc.constantFrom(NaN, Infinity, -Infinity)
    fc.assert(
      fc.property(bad, num, facingArb, fc.boolean(), (b, n, f, swap) => {
        expect(moveFacing(swap ? b : n, swap ? n : b, f)).toBe(f)
      }),
    )
  })

  it('left or right follows the sign of dx when dx is clearly non-zero', () => {
    fc.assert(
      fc.property(fc.double({ min: 0.02, max: 1000, noNaN: true }), num, facingArb, (mag, dy, f) => {
        expect(moveFacing(mag, dy, f).endsWith('Right')).toBe(true)
        expect(moveFacing(-mag, dy, f).endsWith('Left')).toBe(true)
      }),
    )
  })
})
