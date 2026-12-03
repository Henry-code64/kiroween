import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DAMAGED_KEY, SAVE_KEY, defaultSave, serializeSave } from '../core/save'
import { load } from './useGame'

describe('load', () => {
  const data = new Map<string, string>()
  beforeEach(() => {
    data.clear()
    vi.stubGlobal('window', { localStorage: { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) } })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('copies each unreadable save once and starts fresh', () => {
    const newer = JSON.stringify({ ...defaultSave(), version: 5, coins: 900 })
    for (const raw of ['{"coins":', '{"coins":', newer, '']) {
      data.set(SAVE_KEY, raw)
      expect(load()).toEqual(defaultSave())
    }
    expect([1, 2, 3, 4].map((n) => data.get(DAMAGED_KEY + n))).toEqual(['{"coins":', newer, '', undefined])
  })
  it('makes no copy for a good save, an old version or a new player', () => {
    expect(load()).toEqual(defaultSave())
    const good = { ...defaultSave(), coins: 70 }
    data.set(SAVE_KEY, serializeSave(good))
    expect(load()).toEqual(good)
    const { coins: _, ...rest } = defaultSave()
    data.set(SAVE_KEY, JSON.stringify({ ...rest, stitches: 12, version: 3 }))
    expect(load().coins).toBe(12)
    expect([...data.keys()]).toEqual([SAVE_KEY])
  })
  it('starts fresh when storage is blocked', () => {
    vi.stubGlobal('window', { get localStorage() { throw new Error('blocked') } })
    expect(load()).toEqual(defaultSave())
  })
})
