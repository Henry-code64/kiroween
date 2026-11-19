import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import {
  INITIAL_CLICK_STATE,
  RAPID_CLICK_COOLDOWN_MS,
  RAPID_CLICK_COUNT,
  RAPID_CLICK_WINDOW_MS,
  registerClick,
} from './clickReaction'
import type { ClickState } from './clickReaction'

function clickAt(state: ClickState, times: number[]) {
  const rapid: boolean[] = []
  for (const t of times) {
    const r = registerClick(state, t)
    state = r.state
    rapid.push(r.rapid)
  }
  return { state, rapid }
}

describe('registerClick', () => {
  it('triggers on the 5th click within 2 seconds', () => {
    const { rapid } = clickAt(INITIAL_CLICK_STATE, [0, 400, 800, 1200, 1600])
    expect(rapid).toEqual([false, false, false, false, true])
  })

  it('does not trigger when clicks are spread out', () => {
    const { rapid } = clickAt(INITIAL_CLICK_STATE, [0, 600, 1200, 1800, 2400, 3000, 3600])
    expect(rapid.some(Boolean)).toBe(false)
  })

  it('does not trigger on 4 fast clicks', () => {
    const { rapid } = clickAt(INITIAL_CLICK_STATE, [0, 100, 200, 300])
    expect(rapid.some(Boolean)).toBe(false)
  })

  it('does not retrigger during the cooldown', () => {
    const first = clickAt(INITIAL_CLICK_STATE, [0, 100, 200, 300, 400])
    expect(first.rapid[4]).toBe(true)
    const during = clickAt(first.state, [500, 600, 700, 800, 900, 1000, 1100])
    expect(during.rapid.some(Boolean)).toBe(false)
  })

  it('triggers again after the cooldown', () => {
    const first = clickAt(INITIAL_CLICK_STATE, [0, 100, 200, 300, 400])
    const t0 = 400 + RAPID_CLICK_COOLDOWN_MS
    const again = clickAt(first.state, [t0, t0 + 100, t0 + 200, t0 + 300, t0 + 400])
    expect(again.rapid[4]).toBe(true)
  })

  it('never triggers with fewer clicks in the window than the threshold', () => {
    fc.assert(
      fc.property(fc.array(fc.integer({ min: 0, max: 100000 }), { maxLength: 60 }), (raw) => {
        const times = [...raw].sort((a, b) => a - b)
        const { rapid } = clickAt(INITIAL_CLICK_STATE, times)
        return rapid.every((r, i) => {
          if (!r) return true
          const inWindow = times.filter((t) => t <= times[i] && times[i] - t < RAPID_CLICK_WINDOW_MS)
          return inWindow.length >= RAPID_CLICK_COUNT
        })
      }),
    )
  })
})
