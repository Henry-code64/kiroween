import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { buyLabel, pickSelected, shopDetail, sidebarKind } from './shopDetail'

const kinds = ['wall', 'floor', 'rug', 'addon', 'furniture'] as const

describe('shopDetail, owned', () => {
  it('uses the owned texts', () => {
    const d = (kind: string | undefined, isAccessory = false) => shopDetail({ state: 'owned', kind, isAccessory, price: 25 })
    expect(d('wall').text).toBe('Owned. Covers your walls.')
    expect(d('floor').text).toBe('Owned. Covers your floor.')
    expect(d('rug').text).toBe('Owned. Goes on your floor. Add it with Edit room on Home.')
    expect(d('addon').text).toBe('Owned. Goes on a table top. Add it with Edit room on Home.')
    expect(d('furniture').text).toBe('Owned. Goes in your room. Add it with Edit room on Home.')
    expect(d(undefined, true).text).toBe('Owned. Your slime wears it.')
  })

  it('never shows a price, the word coins or the coin icon', () => {
    fc.assert(
      fc.property(fc.constantFrom(...kinds, undefined), fc.boolean(), fc.nat(500), (kind, isAccessory, price) => {
        const d = shopDetail({ state: 'owned', kind, isAccessory, price })
        expect(d.text.startsWith('Owned.')).toBe(true)
        expect(d.text).not.toContain('coins')
        expect(d.text).not.toContain(String(price + 1000))
        expect(d.showCoin).toBe(false)
      }),
    )
  })
})

describe('shopDetail, not owned', () => {
  it('shows the price and where it goes', () => {
    const d = shopDetail({ state: 'default', kind: 'furniture', isAccessory: false, price: 25 })
    expect(d).toEqual({ text: '25 coins, goes in your room', showCoin: true })
    expect(shopDetail({ state: 'unaffordable', kind: 'wall', isAccessory: false, price: 30 }).text).toBe('30 coins, covers your walls')
    expect(shopDetail({ state: 'default', kind: 'addon', isAccessory: false, price: 6 }).text).toBe('6 coins, goes on a table top')
    expect(shopDetail({ state: 'default', kind: 'floor', isAccessory: false, price: 6 }).text).toBe('6 coins, covers your floor')
    expect(shopDetail({ state: 'default', kind: 'rug', isAccessory: false, price: 6 }).text).toBe('6 coins, goes on your floor')
  })

  it('shows the reward text for a locked accessory', () => {
    const d = shopDetail({ state: 'locked', kind: undefined, isAccessory: true, price: 30 })
    expect(d.text).toBe('A reward for finishing a study session, your slime wears it')
    expect(d.showCoin).toBe(false)
  })
})

describe('buyLabel', () => {
  it('covers each state', () => {
    expect(buyLabel('owned', 20, 0, false, undefined)).toBe('Owned')
    expect(buyLabel('default', 20, 50, false, undefined)).toBe('Buy for 20 coins')
    expect(buyLabel('locked', 20, 50, true, undefined)).toBe('Study to unlock')
    expect(buyLabel('locked', 20, 50, false, 3)).toBe('Needs level 3')
    expect(buyLabel('unaffordable', 20, 5, false, undefined)).toBe('Your purse is haunted by… nothing. Earn 15 more coins')
  })

  it('names the exact missing coins', () => {
    fc.assert(
      fc.property(fc.nat(1000), fc.integer({ min: 1, max: 1000 }), (coins, extra) => {
        const label = buyLabel('unaffordable', coins + extra, coins, false, undefined)
        expect(label).toContain(`Earn ${extra} more`)
        expect(label.startsWith('Your purse is haunted by… nothing. Earn ')).toBe(true)
      }),
    )
  })
})

describe('pickSelected', () => {
  const items = [{ id: 'a' }, { id: 'b' }]
  it('returns the match, else the first, else null', () => {
    expect(pickSelected(items, 'b')).toBe(items[1])
    expect(pickSelected(items, 'zzz')).toBe(items[0])
    expect(pickSelected(items, '')).toBe(items[0])
    expect(pickSelected([], '')).toBeNull()
  })
})

describe('sidebarKind', () => {
  it('is long above 4 sub-categories', () => {
    expect(sidebarKind(11)).toBe('long')
    expect(sidebarKind(5)).toBe('long')
    expect(sidebarKind(4)).toBe('short')
    expect(sidebarKind(2)).toBe('short')
  })
})
