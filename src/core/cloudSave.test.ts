import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { nextCloudStep, parseCloudSave, savesEqual, toCloudPayload } from './cloudSave'
import type { CloudPull } from './cloudSave'
import { CATALOG, gameReducer } from './game'
import type { GameAction } from './game'
import { defaultSave } from './save'
import type { SaveData } from './save'

const rich = (coins: number): SaveData => ({ ...defaultSave(), coins })

describe('parseCloudSave', () => {
  it('accepts a valid save', () => {
    expect(parseCloudSave(rich(200))).toEqual(rich(200))
  })
  it('rejects null, a string, a wrong version, negative coins, duplicates and a bad placement', () => {
    const d = defaultSave()
    const bad: unknown[] = [
      null,
      undefined,
      'hello',
      42,
      { ...d, version: 99 },
      { ...d, coins: -1 },
      { ...d, ownedItems: [...d.ownedItems, d.ownedItems[0]] },
      { ...d, placedItems: [{ id: 'floor-lamp', x: 99, y: 99, rot: 0 }] },
    ]
    for (const b of bad) expect(parseCloudSave(b)).toBeNull()
  })
  it('drops extra fields', () => {
    const parsed = parseCloudSave({ ...defaultSave(), extra: 'x' })
    expect(parsed).toEqual(defaultSave())
    expect(parsed).not.toHaveProperty('extra')
  })
  it('migrates an older version', () => {
    const { wornItems: _w, coins: _c, ...rest } = defaultSave()
    expect(parseCloudSave({ ...rest, stitches: 5, version: 2 })).toEqual({ ...defaultSave(), coins: 5 })
  })
  it('rejects data above 64 KB', () => {
    expect(parseCloudSave({ ...defaultSave(), petColor: 'x'.repeat(70000) })).toBeNull()
  })
  it('never throws, even on circular data', () => {
    const loop: Record<string, unknown> = {}
    loop.self = loop
    expect(parseCloudSave(loop)).toBeNull()
    expect(parseCloudSave(BigInt(1))).toBeNull()
  })
})

describe('toCloudPayload', () => {
  it('has exactly the SaveData keys and drops extras', () => {
    const withExtra = { ...defaultSave(), frame: 'pixels', label: 'focused' } as SaveData
    expect(Object.keys(toCloudPayload(withExtra)).sort()).toEqual(Object.keys(defaultSave()).sort())
  })
  it('copies arrays instead of sharing them', () => {
    const s = defaultSave()
    const p = toCloudPayload(s)
    expect(p).toEqual(s)
    expect(p.ownedItems).not.toBe(s.ownedItems)
    expect(p.placedItems).not.toBe(s.placedItems)
  })
})

describe('savesEqual', () => {
  it('is true for equal content and false for a difference', () => {
    expect(savesEqual(defaultSave(), defaultSave())).toBe(true)
    expect(savesEqual(rich(50), rich(200))).toBe(false)
    expect(savesEqual({ ...defaultSave(), wornItems: [] }, { ...defaultSave(), ownedItems: [] })).toBe(false)
  })
  it('ignores key order', () => {
    const s = defaultSave()
    expect(savesEqual(s, Object.fromEntries(Object.entries(s).reverse()) as unknown as SaveData)).toBe(true)
  })
})

describe('nextCloudStep', () => {
  const ok = (save: SaveData): CloudPull => ({ kind: 'ok', save })
  const touched = rich(50)

  it('none, device save from another user: ask-owner (R16)', () => {
    expect(nextCloudStep({ pulled: { kind: 'none' }, local: touched, userId: 'b', lastUserId: 'a' })).toEqual({ type: 'ask-owner' })
  })
  it('none, no remembered user: insert', () => {
    expect(nextCloudStep({ pulled: { kind: 'none' }, local: touched, userId: 'b', lastUserId: null })).toEqual({ type: 'insert' })
  })
  it('none, remembered user is the same: insert', () => {
    expect(nextCloudStep({ pulled: { kind: 'none' }, local: touched, userId: 'a', lastUserId: 'a' })).toEqual({ type: 'insert' })
  })
  it('none, other user but untouched new game: insert', () => {
    expect(nextCloudStep({ pulled: { kind: 'none' }, local: defaultSave(), userId: 'b', lastUserId: 'a' })).toEqual({ type: 'insert' })
  })
  it('ok, same content: synced', () => {
    expect(nextCloudStep({ pulled: ok(rich(50)), local: touched, userId: 'a', lastUserId: 'a' })).toEqual({ type: 'synced' })
  })
  it('ok, untouched new game on device: load-cloud', () => {
    expect(nextCloudStep({ pulled: ok(rich(200)), local: defaultSave(), userId: 'a', lastUserId: null })).toEqual({ type: 'load-cloud', save: rich(200) })
  })
  it('ok, 200 coins online and 50 on device: ask, nothing else (R10)', () => {
    expect(nextCloudStep({ pulled: ok(rich(200)), local: rich(50), userId: 'a', lastUserId: 'a' })).toEqual({ type: 'ask' })
  })
  it('ok, different content from another user: still ask', () => {
    expect(nextCloudStep({ pulled: ok(rich(200)), local: rich(50), userId: 'b', lastUserId: 'a' })).toEqual({ type: 'ask' })
  })
  it('invalid, offline and error map to their status', () => {
    for (const kind of ['invalid', 'offline', 'error'] as const) {
      expect(nextCloudStep({ pulled: { kind }, local: touched, userId: 'a', lastUserId: 'a' })).toEqual({ type: 'fail', status: kind })
    }
  })
})

const ids = CATALOG.map((i) => i.id)
const actionArb: fc.Arbitrary<GameAction> = fc.oneof(
  fc.record({ type: fc.constant('buy' as const), id: fc.constantFrom(...ids) }),
  fc.record({ type: fc.constant('place' as const), id: fc.constantFrom(...ids) }),
  fc.record({ type: fc.constant('rotate' as const), id: fc.constantFrom(...ids) }),
  fc.record({ type: fc.constant('useStyle' as const), id: fc.constantFrom(...ids) }),
  fc.record({ type: fc.constant('toggleWear' as const), id: fc.constantFrom(...ids) }),
  fc.record({ type: fc.constant('grantCoins' as const), amount: fc.integer({ min: 0, max: 500 }) }),
)

describe('cloud round trip', () => {
  it('parse(payload(s)) equals s for saves built from defaultSave', () => {
    fc.assert(
      fc.property(fc.array(actionArb, { maxLength: 30 }), (actions) => {
        const s = actions.reduce(gameReducer, defaultSave())
        expect(parseCloudSave(toCloudPayload(s))).toEqual(s)
        expect(savesEqual(parseCloudSave(toCloudPayload(s)) as SaveData, s)).toBe(true)
        expect(Object.keys(toCloudPayload(s)).sort()).toEqual(Object.keys(defaultSave()).sort())
      }),
    )
  })
})
