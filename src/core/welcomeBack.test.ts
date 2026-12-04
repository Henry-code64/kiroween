import { describe, expect, it } from 'vitest'
import { AWAY_MS, DEMO_AWAY_MS, initAway, stepAway } from './welcomeBack'
import type { FocusReading } from './slime'

function run(steps: [FocusReading, number][], threshold: number): boolean[] {
  let s = initAway()
  return steps.map(([f, t]) => {
    const r = stepAway(s, f, t, threshold)
    s = r.state
    return r.show
  })
}

describe('welcome back tracker', () => {
  it('has the agreed thresholds', () => {
    expect(AWAY_MS).toBe(60000)
    expect(DEMO_AWAY_MS).toBe(10000)
  })

  it('shows once when focus returns after a long away spell', () => {
    expect(run([['focused', 0], ['away', 1000], ['away', 70000], ['focused', 71000], ['focused', 72000]], AWAY_MS)).toEqual([false, false, false, true, false])
  })

  it('shows when the reading changes to looking away', () => {
    expect(run([['away', 0], ['away', 60000], ['looking away', 61000]], AWAY_MS)).toEqual([false, false, true])
  })

  it('does not show for a spell under the threshold', () => {
    expect(run([['away', 0], ['focused', 59999]], AWAY_MS)).toEqual([false, false])
  })

  it('shows once per spell', () => {
    expect(run([['away', 0], ['focused', 60000], ['away', 61000], ['focused', 62000], ['away', 63000], ['focused', 123000]], AWAY_MS)).toEqual([false, true, false, false, false, true])
  })

  it('uses the demo threshold', () => {
    expect(run([['away', 0], ['focused', 10000]], DEMO_AWAY_MS)).toEqual([false, true])
    expect(run([['away', 0], ['focused', 9999]], DEMO_AWAY_MS)).toEqual([false, false])
  })

  it('keeps the spell when the camera gives no reading', () => {
    expect(run([['away', 0], [null, 5000], ['focused', 70000]], AWAY_MS)).toEqual([false, false, true])
  })
})
