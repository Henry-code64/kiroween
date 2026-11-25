import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { gameReducer } from './game'
import type { GameAction } from './game'
import { defaultSave, isConsistent, parseSave, serializeSave } from './save'
import { CATALOG } from './game'

const ids = CATALOG.map((i) => i.id)
export const actionArb: fc.Arbitrary<GameAction> = fc.oneof(
  fc.record({ type: fc.constant('buy' as const), id: fc.constantFrom(...ids) }),
  fc.record({ type: fc.constant('place' as const), id: fc.constantFrom(...ids) }),
  fc.record({ type: fc.constant('move' as const), id: fc.constantFrom(...ids), dx: fc.integer({ min: -2, max: 2 }), dy: fc.integer({ min: -2, max: 2 }) }),
  fc.record({ type: fc.constant('rotate' as const), id: fc.constantFrom(...ids) }),
  fc.record({ type: fc.constant('remove' as const), id: fc.constantFrom(...ids) }),
  fc.record({ type: fc.constant('useStyle' as const), id: fc.constantFrom(...ids) }),
  fc.record({ type: fc.constant('toggleWear' as const), id: fc.constantFrom(...ids) }),
  fc.record({ type: fc.constant('finishStudy' as const), roll: fc.double({ min: 0, max: 1, noNaN: true }) }),
  fc.record({ type: fc.constant('grantStitches' as const), amount: fc.integer({ min: -50, max: 200 }) }),
)

describe('save', () => {
  it('starts with a consistent room', () => {
    expect(isConsistent(defaultSave())).toBe(true)
  })
  it('falls back to a fresh save for missing or malformed data', () => {
    for (const raw of [null, '', '{', '[]', '{"version":4}', JSON.stringify({ ...defaultSave(), stitches: -1 })]) {
      expect(parseSave(raw)).toEqual(defaultSave())
    }
  })
  it('keeps progress from a version 1 save but gives it the new starter room', () => {
    const v1 = { version: 1, stitches: 42, exp: 7, level: 2, energy: 80, ownedItems: ['wall-cream', 'sunny-sofa'], placedItems: [{ id: 'sunny-sofa', x: 0, y: 0, rot: 1 }], petColor: 'blue', wallStyle: 'wall-cream', floorStyle: 'floor-oak' }
    const s = parseSave(JSON.stringify(v1))
    expect(s).toEqual({ ...defaultSave(), stitches: 42, exp: 7, level: 2, energy: 80, petColor: 'blue' })
    expect(isConsistent(s)).toBe(true)
  })
  it('adds an empty accessory list to a version 2 save', () => {
    const { wornItems: _, ...rest } = { ...defaultSave(), stitches: 5 }
    expect(parseSave(JSON.stringify({ ...rest, version: 2 }))).toEqual({ ...defaultSave(), stitches: 5 })
  })
  it('rejects two accessories in one slot, or one that is not owned', () => {
    const owned = { ...defaultSave(), ownedItems: [...defaultSave().ownedItems, 'hat', 'bow'] }
    expect(parseSave(JSON.stringify({ ...owned, wornItems: ['hat', 'bow'] }))).toEqual(defaultSave())
    expect(parseSave(JSON.stringify({ ...defaultSave(), wornItems: ['hat'] }))).toEqual(defaultSave())
    expect(parseSave(JSON.stringify({ ...owned, wornItems: ['hat'] })).wornItems).toEqual(['hat'])
  })
  it('rejects a placed item that is not owned', () => {
    const bad = { ...defaultSave(), placedItems: [{ id: 'sofa', x: 3, y: 3, rot: 0 }] }
    expect(parseSave(JSON.stringify(bad))).toEqual(defaultSave())
  })
  it('never throws on any string', () => {
    fc.assert(fc.property(fc.string(), (raw) => void expect(isConsistent(parseSave(raw))).toBe(true)))
  })
  it('save then load gives the same state after any actions', () => {
    fc.assert(
      fc.property(fc.array(actionArb, { maxLength: 30 }), (actions) => {
        const s = actions.reduce(gameReducer, defaultSave())
        expect(parseSave(serializeSave(s))).toEqual(s)
      }),
    )
  })
})
