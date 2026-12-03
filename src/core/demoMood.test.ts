import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { distractionTickMs } from './demo'
import { slimeMood, trackDistraction } from './slime'
import type { FocusReading } from './slime'

// R3, R9: in Demo Mode the slime turns angry after 5 ticks; otherwise after 120.
const mood = (distractedMs: number, focus: FocusReading = 'away') =>
  slimeMood({ reaction: null, studying: true, focus, distractedMs })

/** Folds readings over trackDistraction, returning the distracted ms after each tick. */
function run(readings: FocusReading[], dt: number): number[] {
  const out: number[] = []
  let d = 0
  for (const r of readings) {
    d = trackDistraction(d, true, r, dt)
    out.push(d)
  }
  return out
}

describe('demo angry timing (R3)', () => {
  const demoDt = distractionTickMs(1000, true)

  it.each<FocusReading>(['looking away', 'away'])('demo, %s: not angry after 4 ticks, angry after 5', (r) => {
    const ms = run(Array(5).fill(r), demoDt)
    expect(mood(ms[3], r)).not.toBe('angry')
    expect(mood(ms[4], r)).toBe('angry')
  })

  it('demo: mixed looking away and away still reaches angry on tick 5', () => {
    const ms = run(['looking away', 'away', 'looking away', 'away', 'looking away'], demoDt)
    expect(mood(ms[3])).not.toBe('angry')
    expect(mood(ms[4])).toBe('angry')
  })

  it('demo: a focused reading in between resets the count', () => {
    const ms = run(['away', 'away', 'away', 'focused', 'away', 'away', 'away', 'away'], demoDt)
    expect(ms[3]).toBe(0)
    expect(mood(ms[7])).not.toBe('angry')
    const more = run(['away', 'away', 'away', 'focused', 'away', 'away', 'away', 'away', 'away'], demoDt)
    expect(mood(more[8])).toBe('angry')
  })

  it('demo: a null reading keeps the count', () => {
    const ms = run(['away', 'away', null, null, 'away', 'away'], demoDt)
    expect(ms[2]).toBe(ms[1])
    expect(ms[3]).toBe(ms[1])
    expect(mood(ms[4])).not.toBe('angry') // 3 counted ticks
    expect(mood(ms[5])).not.toBe('angry') // 4 counted ticks
    const five = run(['away', 'away', null, 'away', 'away', null, 'away'], demoDt)
    expect(mood(five[6])).toBe('angry') // 5 counted ticks
  })

  it('non-demo: 5 ticks are not angry, 120 ticks are, 119 are not', () => {
    const dt = distractionTickMs(1000, false)
    expect(dt).toBe(1000)
    const ms = run(Array(120).fill('away'), dt)
    expect(mood(ms[4])).not.toBe('angry')
    expect(mood(ms[118])).not.toBe('angry')
    expect(mood(ms[119])).toBe('angry')
  })

  it('demo tick is 24 times the normal tick', () => {
    expect(demoDt).toBe(24000)
  })
})

describe('demo angry timing: edge cases and properties (R3, R9)', () => {
  it('not studying resets to 0 and is never angry', () => {
    expect(trackDistraction(100000, false, 'away', 24000)).toBe(0)
    expect(slimeMood({ reaction: null, studying: false, focus: 'away', distractedMs: 999999 })).toBe('idle')
  })

  it('bad tick sizes (NaN, negative, Infinity) never add time', () => {
    expect(trackDistraction(5, true, 'away', NaN)).toBe(5)
    expect(trackDistraction(5, true, 'away', -1000)).toBe(5)
    expect(trackDistraction(5, true, 'away', Infinity)).toBe(5)
  })

  it('demo is never slower to anger than non-demo, for any tick size', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 100000 }), (tick) => {
        expect(distractionTickMs(tick, true)).toBeGreaterThanOrEqual(distractionTickMs(tick, false))
        expect(distractionTickMs(tick, false)).toBe(tick)
      }),
    )
  })

  it('distracted time never decreases without a focused reading while studying', () => {
    fc.assert(
      fc.property(
        fc.array(fc.constantFrom<FocusReading>('looking away', 'away', null), { maxLength: 50 }),
        fc.boolean(),
        (readings, demo) => {
          const ms = run(readings, distractionTickMs(1000, demo))
          for (let i = 1; i < ms.length; i++) expect(ms[i]).toBeGreaterThanOrEqual(ms[i - 1])
        },
      ),
    )
  })
})
