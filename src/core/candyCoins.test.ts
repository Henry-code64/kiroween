import { describe, expect, it } from 'vitest'
import { gameReducer } from './game'
import { bonusCoins } from './candy'
import { defaultSave } from './save'

describe('candy bonus coins through the coin action', () => {
  it('adds only positive whole coins and never lowers the balance', () => {
    const s = { ...defaultSave(), coins: 3 }
    expect(gameReducer(s, { type: 'grantCoins', amount: 1 }).coins).toBe(4)
    expect(gameReducer(s, { type: 'grantCoins', amount: 0 })).toBe(s)
    expect(gameReducer(s, { type: 'grantCoins', amount: -2 })).toBe(s)
    expect(gameReducer(s, { type: 'grantCoins', amount: NaN })).toBe(s)
  })

  it('the screen award loop (caught minus 5 per coin given) stops at 5 per break', () => {
    let given = 0
    for (let caught = 0; caught <= 60; caught++) {
      const n = bonusCoins(caught - 5 * given, given)
      given += n
    }
    expect(given).toBe(5)
  })
})
