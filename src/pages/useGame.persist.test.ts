import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEMO_DAMAGED_KEY, DEMO_SAVE_KEY } from '../core/demo'
import { SAVE_KEY, defaultSave, serializeSave } from '../core/save'
import { load, persist } from './useGame'

describe('load and persist keys', () => {
  const data = new Map<string, string>()
  beforeEach(() => {
    data.clear()
    vi.stubGlobal('window', { localStorage: { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) } })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('demo load ignores the normal save', () => {
    data.set(SAVE_KEY, serializeSave({ ...defaultSave(), coins: 70 }))
    expect(load(true)).toEqual(defaultSave())
  })
  it('demo persist writes only the demo key and load(true) reads it back', () => {
    const save = { ...defaultSave(), coins: 5 }
    persist(save, true)
    expect([...data.keys()]).toEqual([DEMO_SAVE_KEY])
    expect(load(true)).toEqual(save)
  })
  it('keeps a broken demo save under the demo damaged key', () => {
    data.set(DEMO_SAVE_KEY, '{"coins":')
    load(true)
    expect(data.get(DEMO_DAMAGED_KEY + 1)).toBe('{"coins":')
  })
  it('normal persist uses the normal key', () => {
    persist(defaultSave(), false)
    expect([...data.keys()]).toEqual([SAVE_KEY])
  })
})
