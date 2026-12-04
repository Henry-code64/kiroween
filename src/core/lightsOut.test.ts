import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { DEMO_LIGHTS_OUT_MS, LIGHTS_OUT_MS, lampsOff } from './lightsOut'

describe('lampsOff', () => {
  it('has the agreed delays', () => {
    expect(LIGHTS_OUT_MS).toBe(120000)
    expect(DEMO_LIGHTS_OUT_MS).toBe(10000)
  })
  it('is 0 when not angry', () => {
    expect(lampsOff(null, 500000, 3, 1000, false)).toBe(0)
  })
  it('is 0 before the delay', () => {
    expect(lampsOff(1000, 1000 + 999, 3, 1000, false)).toBe(0)
  })
  it('turns one more lamp off each second after the delay', () => {
    expect(lampsOff(0, 1000, 3, 1000, false)).toBe(1)
    expect(lampsOff(0, 1999, 3, 1000, false)).toBe(1)
    expect(lampsOff(0, 2000, 3, 1000, false)).toBe(2)
    expect(lampsOff(0, 3000, 3, 1000, false)).toBe(3)
  })
  it('caps at the lamp count', () => {
    expect(lampsOff(0, 999999, 2, 1000, false)).toBe(2)
  })
  it('turns all off at once when reduced', () => {
    expect(lampsOff(0, 1000, 4, 1000, true)).toBe(4)
    expect(lampsOff(0, 999, 4, 1000, true)).toBe(0)
  })
  it('stays within 0..lampCount and never decreases over time', () => {
    fc.assert(
      fc.property(fc.nat(1e6), fc.nat(1e6), fc.nat(1e6), fc.nat(8), fc.boolean(), (since, a, b, n, r) => {
        const [t1, t2] = a < b ? [a, b] : [b, a]
        const x = lampsOff(since, t1, n, 1000, r)
        const y = lampsOff(since, t2, n, 1000, r)
        return x >= 0 && y <= n && x <= y
      }),
    )
  })
})
