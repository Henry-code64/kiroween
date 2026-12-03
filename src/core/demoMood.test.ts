import { describe, expect, it } from 'vitest'
import { distractionTickMs } from './demo'
import { slimeMood, trackDistraction } from './slime'
import type { FocusReading } from './slime'

// R3, R9
const fold = (readings: FocusReading[], demo: boolean, studying = true) =>
  readings.reduce((d, r) => trackDistraction(d, studying, r, distractionTickMs(1000, demo)), 0)
const mood = (distractedMs: number, studying = true) => slimeMood({ reaction: null, studying, focus: 'away', distractedMs })
const rep = (r: FocusReading, n: number) => Array<FocusReading>(n).fill(r)

describe('Demo Mode angry timing (R3)', () => {
  for (const r of ['looking away', 'away'] as const) {
    it(`"${r}": 4 ticks not angry, 5 ticks angry`, () => {
      expect(mood(fold(rep(r, 4), true))).not.toBe('angry')
      expect(mood(fold(rep(r, 5), true))).toBe('angry')
    })
  }

  it('mixed looking away and away count together', () => {
    expect(mood(fold(['looking away', 'away', 'looking away', 'away', 'away'], true))).toBe('angry')
  })

  it('a focused reading resets the count', () => {
    expect(mood(fold([...rep('away', 4), 'focused', ...rep('away', 4)], true))).not.toBe('angry')
    expect(mood(fold([...rep('away', 4), 'focused', ...rep('away', 5)], true))).toBe('angry')
  })

  it('a null reading keeps the count', () => {
    expect(mood(fold([...rep('away', 3), null, null, 'away'], true))).not.toBe('angry')
    expect(mood(fold([...rep('away', 3), null, null, 'away', 'away'], true))).toBe('angry')
  })

  it('is never angry outside a study session', () => {
    expect(mood(fold(rep('away', 10), true, false), false)).not.toBe('angry')
  })

  it('without Demo Mode, 5 ticks are not angry and 120 ticks are', () => {
    expect(mood(fold(rep('away', 5), false))).not.toBe('angry')
    expect(mood(fold(rep('away', 119), false))).not.toBe('angry')
    expect(mood(fold(rep('away', 120), false))).toBe('angry')
  })
})
