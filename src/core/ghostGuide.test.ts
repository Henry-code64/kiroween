import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { GUIDE_KEY, GUIDE_LINES, nextGuideStep, shouldShowGuide } from './ghostGuide'

describe('ghost guide', () => {
  it('has the three lines', () => {
    expect(GUIDE_LINES).toEqual(['Pick a time…', 'Press Start…', 'Now look at your notes, not me.'])
    expect(GUIDE_KEY).toBe('studySlime.guideDone')
  })

  it('shows in demo even when the flag is set', () => {
    expect(shouldShowGuide(true, { getItem: () => '1' })).toBe(true)
  })

  it('shows when the key is absent, hides when present', () => {
    expect(shouldShowGuide(false, { getItem: () => null })).toBe(true)
    expect(shouldShowGuide(false, { getItem: () => '1' })).toBe(false)
  })

  it('treats storage errors as absent', () => {
    const broken = { getItem: () => { throw new Error('denied') } }
    expect(shouldShowGuide(false, broken)).toBe(true)
  })

  it('advances and wraps to the first line', () => {
    expect(nextGuideStep(0)).toBe(1)
    expect(nextGuideStep(GUIDE_LINES.length - 1)).toBe(0)
  })

  it('always returns a valid index', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 1000 }), (i) => {
      const n = nextGuideStep(i)
      return n >= 0 && n < GUIDE_LINES.length
    }))
  })
})
