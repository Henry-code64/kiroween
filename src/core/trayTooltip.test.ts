import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { formatTrayTooltip } from './trayTooltip'

describe('formatTrayTooltip', () => {
  it('formats time left with and without a focus label', () => {
    expect(formatTrayTooltip(1450, 'focused')).toBe('24:10 left, focused')
    expect(formatTrayTooltip(65)).toBe('01:05 left')
    expect(formatTrayTooltip(0, 'away')).toBe('00:00 left, away')
  })

  it('treats negative and non-finite input as 0', () => {
    expect(formatTrayTooltip(-5)).toBe('00:00 left')
    expect(formatTrayTooltip(NaN)).toBe('00:00 left')
    expect(formatTrayTooltip(Infinity)).toBe('00:00 left')
  })

  it('never produces negative or malformed times for non-negative seconds', () => {
    const focus = fc.constantFrom(undefined, 'focused', 'looking away', 'away' as const)
    fc.assert(
      fc.property(fc.double({ min: 0, max: 1e7, noNaN: true }), focus, (sec, f) => {
        const text = formatTrayTooltip(sec, f)
        const m = /^(\d{2,}):([0-5]\d) left(, (focused|looking away|away))?$/.exec(text)
        if (!m) return false
        const total = Number(m[1]) * 60 + Number(m[2])
        return total >= 0 && total === Math.floor(sec)
      }),
    )
  })
})
