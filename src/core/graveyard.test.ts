import { describe, expect, it } from 'vitest'
import * as fc from 'fast-check'
import { addGrave, graveText, MAX_GRAVES, removeOldestGrave } from './graveyard'
import { gameReducer } from './game'
import { defaultSave, parseSave, serializeSave } from './save'

const at = Date.UTC(2026, 11, 3, 12)

describe('graveyard helpers', () => {
  it('appends a grave', () => {
    expect(addGrave([], 25, at)).toEqual([{ minutes: 25, at }])
  })
  it('keeps only the newest 5', () => {
    let g: { minutes: number; at: number }[] = []
    for (let i = 1; i <= 7; i++) g = addGrave(g, i, i)
    expect(g.map((x) => x.minutes)).toEqual([3, 4, 5, 6, 7])
  })
  it('removes the oldest, and nothing from an empty list', () => {
    expect(removeOldestGrave([{ minutes: 1, at: 1 }, { minutes: 2, at: 2 }])).toEqual([{ minutes: 2, at: 2 }])
    expect(removeOldestGrave([])).toEqual([])
  })
  it('does not change its input', () => {
    const g = [{ minutes: 1, at: 1 }]
    addGrave(g, 2, 2)
    removeOldestGrave(g)
    expect(g).toEqual([{ minutes: 1, at: 1 }])
  })
  it('writes the grave text with plural and singular minutes', () => {
    expect(graveText({ minutes: 25, at }, 'en-GB')).toBe('Here lies 25 minutes · 3 Dec')
    expect(graveText({ minutes: 1, at }, 'en-GB')).toBe('Here lies 1 minute · 3 Dec')
  })
  it('never holds more than the maximum', () => {
    fc.assert(
      fc.property(fc.array(fc.nat({ max: 500 }), { maxLength: 30 }), (mins) => {
        const g = mins.reduce((acc, m, i) => addGrave(acc, m, i), [] as { minutes: number; at: number }[])
        expect(g.length).toBeLessThanOrEqual(MAX_GRAVES)
      }),
    )
  })
})

describe('graves in the save', () => {
  it('a fresh save has no graves', () => {
    expect(defaultSave().graves).toEqual([])
  })
  it('an old save without graves loads with an empty list', () => {
    const { graves: _graves, ...old } = defaultSave()
    expect(parseSave(JSON.stringify(old)).graves).toEqual([])
  })
  it('a save with graves round-trips', () => {
    const s = { ...defaultSave(), graves: [{ minutes: 5, at: 1 }] }
    expect(parseSave(serializeSave(s))).toEqual(s)
  })
  it('a save with more than 5 graves falls back to the default', () => {
    const graves = Array.from({ length: 6 }, (_, i) => ({ minutes: i, at: i }))
    expect(parseSave(JSON.stringify({ ...defaultSave(), graves }))).toEqual(defaultSave())
  })
  it('the reducer adds and removes graves', () => {
    const s1 = gameReducer(defaultSave(), { type: 'addGrave', minutes: 10, at: 5 })
    expect(s1.graves).toEqual([{ minutes: 10, at: 5 }])
    expect(gameReducer(s1, { type: 'removeOldestGrave' }).graves).toEqual([])
  })
  it('the reducer ignores bad grave input and an empty removal', () => {
    const s = defaultSave()
    expect(gameReducer(s, { type: 'addGrave', minutes: 0, at: 5 })).toBe(s)
    expect(gameReducer(s, { type: 'addGrave', minutes: NaN, at: 5 })).toBe(s)
    expect(gameReducer(s, { type: 'addGrave', minutes: 10, at: Infinity })).toBe(s)
    expect(gameReducer(s, { type: 'removeOldestGrave' })).toBe(s)
    expect(gameReducer(s, { type: 'addGrave', minutes: 7.9, at: 5 }).graves).toEqual([{ minutes: 7, at: 5 }])
  })
})
