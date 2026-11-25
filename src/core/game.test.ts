import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { CATALOG, gameReducer, lockedAccessories, rewardFor, shopState } from './game'
import { ROOM_DEFS } from './room'
import { ACCESSORIES } from './slime'
import { defaultSave, isConsistent } from './save'
import { actionArb } from './save.test'

describe('catalog', () => {
  it('has unique kebab-case ids, valid prices and a room definition for each icon', () => {
    const ids = CATALOG.map((i) => i.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const i of CATALOG) {
      expect(i.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
      expect(Number.isInteger(i.price) && i.price >= 0).toBe(true)
      // Icons are made in the browser from the art (src/room/shopIcons.ts).
      expect(i.sprite).toBe(`icons/${i.id}`)
      if (i.category === 'clothes') expect(ACCESSORIES[i.id], i.id).toBeDefined()
      else expect(ROOM_DEFS[i.id], i.id).toBeDefined()
    }
  })
  it('has 3 to 5 items in each room sub-category', () => {
    const counts = new Map<string, number>()
    for (const i of CATALOG) counts.set(i.subcategory, (counts.get(i.subcategory) ?? 0) + 1)
    for (const [sub, n] of counts) expect(n, sub).toBeGreaterThanOrEqual(3)
    for (const [sub, n] of counts) expect(n, sub).toBeLessThanOrEqual(5)
  })
})

describe('buying', () => {
  const rich = { ...defaultSave(), stitches: 100 }
  it('spends the price and owns the item', () => {
    const s = gameReducer(rich, { type: 'buy', id: 'sofa' })
    expect(s.stitches).toBe(60) // sofa costs 40
    expect(s.ownedItems).toContain('sofa')
    expect(shopState(s, CATALOG.find((i) => i.id === 'sofa')!)).toBe('owned')
  })
  it('refuses when there are not enough stitches, and uses a bought wall right away', () => {
    const poor = defaultSave()
    expect(gameReducer(poor, { type: 'buy', id: 'sofa' })).toBe(poor)
    expect(gameReducer(rich, { type: 'buy', id: 'wall-rose' }).wallStyle).toBe('wall-rose')
  })
})

describe('accessories', () => {
  const rich = { ...defaultSave(), stitches: 200 }
  const unlock = (s: typeof rich, id: string) => {
    const locked = lockedAccessories(s)
    return gameReducer(s, { type: 'finishStudy', roll: locked.indexOf(id) / locked.length })
  }
  it('cannot be bought, only unlocked by finishing a study session', () => {
    const hat = CATALOG.find((i) => i.id === 'hat')!
    expect(shopState(rich, hat)).toBe('locked')
    expect(gameReducer(rich, { type: 'buy', id: 'hat' })).toBe(rich)
    const s = unlock(rich, 'hat')
    expect(s.ownedItems).toContain('hat')
    expect(s.stitches).toBe(200)
    expect(shopState(s, hat)).toBe('owned')
  })
  it('wears what it unlocks, swaps within a slot, and takes it off', () => {
    let s = unlock(rich, 'hat')
    expect(s.wornItems).toEqual(['hat'])
    s = unlock(unlock(s, 'bow'), 'camera')
    expect(s.wornItems.sort()).toEqual(['bow', 'camera'])
    s = gameReducer(s, { type: 'toggleWear', id: 'camera' })
    expect(s.wornItems).toEqual(['bow'])
  })
  it('unlocks at most one new accessory per session, and nothing once all are unlocked', () => {
    fc.assert(
      fc.property(fc.array(fc.double({ min: 0, max: 1, noNaN: true }), { maxLength: 10 }), (rolls) => {
        let s = defaultSave()
        for (const roll of rolls) {
          const next = gameReducer(s, { type: 'finishStudy', roll })
          const added = next.ownedItems.filter((id) => !s.ownedItems.includes(id))
          expect(added.length).toBeLessThanOrEqual(1)
          if (added.length === 1) expect(rewardFor(s, roll)).toBe(added[0])
          s = next
        }
        if (lockedAccessories(s).length === 0) expect(gameReducer(s, { type: 'finishStudy', roll: 0.5 })).toBe(s)
      }),
    )
  })
  it('cannot wear what is not owned', () => {
    expect(gameReducer(rich, { type: 'toggleWear', id: 'hat' })).toBe(rich)
  })
})

describe('game properties', () => {
  it('stitches never go negative, buying never spends more than owned, and the save stays consistent', () => {
    fc.assert(
      fc.property(fc.array(actionArb, { maxLength: 40 }), (actions) => {
        let s = defaultSave()
        for (const a of actions) {
          const next = gameReducer(s, a)
          expect(next.stitches).toBeGreaterThanOrEqual(0)
          if (a.type === 'buy') expect(s.stitches - next.stitches).toBeLessThanOrEqual(s.stitches)
          s = next
        }
        expect(isConsistent(s)).toBe(true)
      }),
    )
  })
})
