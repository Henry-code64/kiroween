import { describe, expect, it } from 'vitest'
import { bonusCoins, CANDY_FIELD, CATCHER_WIDTH, initCandy, stepCandy } from './candy'

const idle = { left: false, right: false }

describe('candy game', () => {
  it('catches a candy over the catcher and misses one beside it', () => {
    const s = initCandy(1)
    const caughtState = stepCandy({ ...s, candies: [{ x: s.catcherX + 4, y: 100 }] }, 500, idle, false)
    expect(caughtState.caught).toBe(1)
    const missed = stepCandy({ ...s, candies: [{ x: 0, y: 100 }] }, 500, idle, false)
    expect(missed.caught).toBe(0)
    expect(missed.candies).toHaveLength(0)
  })

  it('does nothing when paused, falls slower when reduced, clamps the catcher', () => {
    const s = { ...initCandy(2), candies: [{ x: 10, y: 10 }] }
    expect(stepCandy(s, 0, { left: true, right: false }, false)).toBe(s)
    expect(stepCandy(s, 500, idle, false).candies[0].y).toBeCloseTo(30)
    expect(stepCandy(s, 500, idle, true).candies[0].y).toBeCloseTo(20)
    const far = stepCandy(s, 100, { left: false, right: false, pointerX: 9999 }, false)
    expect(far.catcherX).toBe(CANDY_FIELD.width - CATCHER_WIDTH)
  })

  it('spawns every 900 ms and caps bonus coins at 5 per break', () => {
    expect(stepCandy(initCandy(3), 899, idle, false).candies).toHaveLength(0)
    expect(stepCandy(initCandy(3), 900, idle, false).candies).toHaveLength(1)
    expect(bonusCoins(4, 0)).toBe(0)
    expect(bonusCoins(12, 0)).toBe(2)
    expect(bonusCoins(100, 3)).toBe(2)
    expect(bonusCoins(100, 9)).toBe(0)
  })
})
