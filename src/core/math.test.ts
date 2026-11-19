import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { clamp } from './math'

describe('clamp', () => {
  it('limits values to the range', () => {
    expect(clamp(5, 0, 3)).toBe(3)
    expect(clamp(-1, 0, 3)).toBe(0)
    expect(clamp(2, 0, 3)).toBe(2)
  })

  it('always returns a value within [min, max]', () => {
    fc.assert(
      fc.property(fc.integer(), fc.integer({ min: -1000, max: 0 }), fc.integer({ min: 0, max: 1000 }), (n, lo, hi) => {
        const r = clamp(n, lo, hi)
        return r >= lo && r <= hi
      }),
    )
  })
})
