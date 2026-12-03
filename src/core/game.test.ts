import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { CATALOG, coinsForSession, gameReducer, lockedAccessories, rewardFor, shopState } from './game'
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
  const rich = { ...defaultSave(), coins: 100 }
  it('spends the price and owns the item', () => {
    const s = gameReducer(rich, { type: 'buy', id: 'sofa' })
    expect(s.coins).toBe(60) // sofa costs 40
    expect(s.ownedItems).toContain('sofa')
    expect(shopState(s, CATALOG.find((i) => i.id === 'sofa')!)).toBe('owned')
  })
  it('refuses when there are not enough coins, and uses a bought wall right away', () => {
    const poor = defaultSave()
    expect(gameReducer(poor, { type: 'buy', id: 'sofa' })).toBe(poor)
    expect(gameReducer(rich, { type: 'buy', id: 'wall-rose' }).wallStyle).toBe('wall-rose')
  })
})

describe('accessories', () => {
  const rich = { ...defaultSave(), coins: 200 }
  const unlock = (s: typeof rich, id: string) => {
    const locked = lockedAccessories(s)
    return gameReducer(s, { type: 'finishStudy', minutes: 25, roll: locked.indexOf(id) / locked.length })
  }
  it('cannot be bought, only unlocked by finishing a study session', () => {
    const hat = CATALOG.find((i) => i.id === 'hat')!
    expect(shopState(rich, hat)).toBe('locked')
    expect(gameReducer(rich, { type: 'buy', id: 'hat' })).toBe(rich)
    const s = unlock(rich, 'hat')
    expect(s.ownedItems).toContain('hat')
    expect(s.coins).toBe(225) // unlocking is free; the 25 minutes earned 25 coins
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
  it('earns one coin per minute of a finished session, even once every accessory is unlocked', () => {
    expect(coinsForSession(25)).toBe(25)
    expect(coinsForSession(0)).toBe(0)
    expect(coinsForSession(-5)).toBe(0)
    expect(coinsForSession(Number.NaN)).toBe(0)
    let s = defaultSave()
    for (let i = 0; i < 20; i++) s = gameReducer(s, { type: 'finishStudy', minutes: 1, roll: 0 })
    expect(lockedAccessories(s)).toEqual([])
    expect(gameReducer(s, { type: 'finishStudy', minutes: 55, roll: 0.5 }).coins).toBe(s.coins + 55)
  })
  it('unlocks at most one new accessory per session', () => {
    fc.assert(
      fc.property(fc.array(fc.double({ min: 0, max: 1, noNaN: true }), { maxLength: 10 }), (rolls) => {
        let s = defaultSave()
        for (const roll of rolls) {
          const next = gameReducer(s, { type: 'finishStudy', minutes: 25, roll })
          const added = next.ownedItems.filter((id) => !s.ownedItems.includes(id))
          expect(added.length).toBeLessThanOrEqual(1)
          if (added.length === 1) expect(rewardFor(s, roll)).toBe(added[0])
          s = next
        }
      }),
    )
  })
  it('cannot wear what is not owned', () => {
    expect(gameReducer(rich, { type: 'toggleWear', id: 'hat' })).toBe(rich)
  })
})

describe('replaceSave', () => {
  const current = { ...defaultSave(), coins: 50 }
  it('replaces the state with a valid save', () => {
    const incoming = { ...defaultSave(), coins: 200, exp: 30, level: 2 }
    expect(gameReducer(current, { type: 'replaceSave', save: incoming })).toBe(incoming)
  })
  it('keeps the state when the save is inconsistent', () => {
    const dup = { ...defaultSave(), ownedItems: ['wall-sage', 'wall-sage', 'floor-oak'] }
    expect(gameReducer(current, { type: 'replaceSave', save: dup })).toBe(current)
    const unowned = { ...defaultSave(), wallStyle: 'wall-rose' }
    expect(gameReducer(current, { type: 'replaceSave', save: unowned })).toBe(current)
  })
  it('returns the same object when the incoming save is the current state', () => {
    expect(gameReducer(current, { type: 'replaceSave', save: current })).toBe(current)
  })
  it('keeps the state when a number is negative or level is below 1', () => {
    for (const bad of [{ coins: -1 }, { exp: -1 }, { energy: -1 }, { level: 0 }, { coins: 1.5 }]) {
      expect(gameReducer(current, { type: 'replaceSave', save: { ...defaultSave(), ...bad } })).toBe(current)
    }
  })
  it('keeps the state when a number is NaN or infinite', () => {
    for (const bad of [{ coins: Number.NaN }, { exp: Infinity }, { energy: Number.NaN }, { level: Number.NaN }, { level: Infinity }]) {
      expect(gameReducer(current, { type: 'replaceSave', save: { ...defaultSave(), ...bad } })).toBe(current)
    }
  })
  it('keeps the state when a placement is outside the room or an accessory is not owned', () => {
    const outside = { ...defaultSave(), placedItems: [{ id: 'armchair', x: 99, y: 99, rot: 0 as const }] }
    expect(gameReducer(current, { type: 'replaceSave', save: outside })).toBe(current)
    const unownedWorn = { ...defaultSave(), wornItems: ['hat'] }
    expect(gameReducer(current, { type: 'replaceSave', save: unownedWorn })).toBe(current)
  })
  it('does not change the previous state object', () => {
    const before = JSON.stringify(current)
    gameReducer(current, { type: 'replaceSave', save: { ...defaultSave(), coins: 7 } })
    expect(JSON.stringify(current)).toBe(before)
  })
  it('never yields negative coins, exp or energy, or a level below 1', () => {
    const num = fc.integer({ min: -5, max: 500 })
    fc.assert(
      fc.property(num, num, num, num, (coins, exp, energy, level) => {
        const next = gameReducer(current, { type: 'replaceSave', save: { ...defaultSave(), coins, exp, energy, level } })
        expect(next.coins).toBeGreaterThanOrEqual(0)
        expect(next.exp).toBeGreaterThanOrEqual(0)
        expect(next.energy).toBeGreaterThanOrEqual(0)
        expect(next.level).toBeGreaterThanOrEqual(1)
      }),
    )
  })
})

describe('game properties', () => {
  it('coins never go negative, buying never spends more than owned, and the save stays consistent', () => {
    fc.assert(
      fc.property(fc.array(actionArb, { maxLength: 40 }), (actions) => {
        let s = defaultSave()
        for (const a of actions) {
          const next = gameReducer(s, a)
          expect(next.coins).toBeGreaterThanOrEqual(0)
          if (a.type === 'buy') expect(s.coins - next.coins).toBeLessThanOrEqual(s.coins)
          s = next
        }
        expect(isConsistent(s)).toBe(true)
      }),
    )
  })
})

