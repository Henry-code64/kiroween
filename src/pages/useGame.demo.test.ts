import fc from 'fast-check'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEMO_DAMAGED_KEY, DEMO_SAVE_KEY } from '../core/demo'
import { DAMAGED_KEY, SAVE_KEY, defaultSave, serializeSave } from '../core/save'
import { load, persist } from './useGame'

// R5 (separate save key in Demo Mode) and R9 (normal mode unchanged)
describe('save keys in Demo Mode', () => {
  const data = new Map<string, string>()
  const reads: string[] = []
  const writes: string[] = []
  beforeEach(() => {
    data.clear()
    reads.length = 0
    writes.length = 0
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string) => (reads.push(k), data.get(k) ?? null),
        setItem: (k: string, v: string) => void (writes.push(k), data.set(k, v)),
      },
    })
  })
  afterEach(() => vi.unstubAllGlobals())

  const real = { ...defaultSave(), coins: 70, exp: 40 }

  it('uses the expected key names', () => {
    expect(SAVE_KEY).toBe('studySlime.save')
    expect(DEMO_SAVE_KEY).toBe('studySlime.demo.save')
    expect(DEMO_DAMAGED_KEY).toBe('studySlime.demo.save.damaged.')
  })
  it('load(true) returns the default save and never reads the real save key', () => {
    data.set(SAVE_KEY, serializeSave(real))
    expect(load(true)).toEqual(defaultSave())
    expect(reads).not.toContain(SAVE_KEY)
    expect(reads).toContain(DEMO_SAVE_KEY)
    expect(writes).toEqual([])
  })
  it('persist(save, true) writes only the demo key', () => {
    persist(real, true)
    expect(writes).toEqual([DEMO_SAVE_KEY])
    expect([...data.keys()]).toEqual([DEMO_SAVE_KEY])
    expect(load(true)).toEqual(real)
  })
  it('round-trips any save through the demo key and leaves the real save alone', () => {
    fc.assert(
      fc.property(fc.nat({ max: 100000 }), fc.nat({ max: 100000 }), (coins, exp) => {
        data.clear()
        data.set(SAVE_KEY, 'untouched')
        const save = { ...defaultSave(), coins, exp }
        persist(save, true)
        expect(load(true)).toEqual(load(true))
        expect(load(true).coins).toBe(coins)
        expect(load(true).exp).toBe(exp)
        expect(data.get(SAVE_KEY)).toBe('untouched')
        expect([...data.keys()].sort()).toEqual([SAVE_KEY, DEMO_SAVE_KEY].sort())
      }),
    )
  })
  it('copies a broken demo save to the demo damaged key, not the real one', () => {
    data.set(DEMO_SAVE_KEY, '{"coins":')
    expect(load(true)).toEqual(defaultSave())
    expect(data.get(DEMO_DAMAGED_KEY + 1)).toBe('{"coins":')
    expect(data.get(DAMAGED_KEY + 1)).toBeUndefined()
    expect([...data.keys()].some((k) => k.startsWith(DAMAGED_KEY))).toBe(false)
  })
  it('does not touch demo keys in normal mode', () => {
    data.set(SAVE_KEY, serializeSave(real))
    data.set(DEMO_SAVE_KEY, serializeSave({ ...defaultSave(), coins: 5 }))
    expect(load(false)).toEqual(real)
    expect(reads).not.toContain(DEMO_SAVE_KEY)
    reads.length = 0
    persist({ ...real, coins: 71 }, false)
    expect(writes).toEqual([SAVE_KEY])
    expect(load(false).coins).toBe(71)
    expect(JSON.parse(data.get(DEMO_SAVE_KEY)!).coins).toBe(5)
  })
  it('broken normal save is copied to the normal damaged key', () => {
    data.set(SAVE_KEY, '{"coins":')
    load(false)
    expect(data.get(DAMAGED_KEY + 1)).toBe('{"coins":')
  })
  it('persist does not throw when storage is blocked', () => {
    vi.stubGlobal('window', { get localStorage() { throw new Error('blocked') } })
    expect(() => persist(real, true)).not.toThrow()
    expect(load(true)).toEqual(defaultSave())
  })
})

describe('SAVE_KEY use in source (R5)', () => {
  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((f) => {
      const p = join(dir, f)
      return statSync(p).isDirectory() ? walk(p) : [p]
    })
  it('appears only in the allowed non-test files', () => {
    const src = join(process.cwd(), 'src')
    const files = walk(src).filter((f) => /\.(ts|tsx)$/.test(f) && !/\.test\.(ts|tsx)$/.test(f))
    const hits = files
      .filter((f) => /\bSAVE_KEY\b/.test(readFileSync(f, 'utf8')))
      .map((f) => relative(src, f).split('\\').join('/'))
      .sort()
    // The spec names an allow-list. useGame.ts now reaches the key through saveKeysFor, so it may be absent.
    const allowed = ['core/demo.ts', 'core/save.ts', 'pages/useCloudSave.ts', 'pages/useGame.ts']
    expect(hits.filter((h) => !allowed.includes(h))).toEqual([])
    expect(hits).toContain('core/save.ts')
  })
})
