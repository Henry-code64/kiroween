import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import fc from 'fast-check'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defaultSave, serializeSave } from '../core/save'
import { load, persist } from './useGame'

// R5, R9: Demo Mode uses its own save key and never touches the normal save.
describe('demo save keys', () => {
  const data = new Map<string, string>()
  let reads: string[] = []
  let writes: string[] = []
  beforeEach(() => {
    data.clear()
    reads = []
    writes = []
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string) => (reads.push(k), data.get(k) ?? null),
        setItem: (k: string, v: string) => {
          writes.push(k)
          data.set(k, v)
        },
      },
    })
  })
  afterEach(() => vi.unstubAllGlobals())

  const normal = { ...defaultSave(), coins: 500 }

  it('load(true) ignores a valid normal save and never reads its key', () => {
    data.set('studySlime.save', serializeSave(normal))
    expect(load(true)).toEqual(defaultSave())
    expect(reads).not.toContain('studySlime.save')
  })
  it('persist(save, true) writes only the demo key', () => {
    const s = { ...defaultSave(), coins: 42 }
    persist(s, true)
    expect(writes).toEqual(['studySlime.demo.save'])
    expect(load(true)).toEqual(s)
  })
  it('demo save then load round-trips (property)', () => {
    fc.assert(
      fc.property(fc.nat({ max: 100000 }), (coins) => {
        const s = { ...defaultSave(), coins }
        persist(s, true)
        expect(load(true)).toEqual(s)
      }),
    )
  })
  it('copies a broken demo save to the demo damaged key', () => {
    data.set('studySlime.demo.save', '{"coins":')
    expect(load(true)).toEqual(defaultSave())
    expect(data.get('studySlime.demo.save.damaged.1')).toBe('{"coins":')
    expect(writes.every((k) => k.startsWith('studySlime.demo.'))).toBe(true)
  })
  it('does not copy a broken normal save when in demo mode', () => {
    data.set('studySlime.save', '{"coins":')
    load(true)
    expect(writes).toEqual([])
  })
  it('load(false) and persist(save, false) use the normal key', () => {
    data.set('studySlime.save', serializeSave(normal))
    expect(load(false)).toEqual(normal)
    persist({ ...normal, coins: 7 }, false)
    expect(writes).toEqual(['studySlime.save'])
    expect(data.has('studySlime.demo.save')).toBe(false)
  })
  it('persist survives blocked storage', () => {
    vi.stubGlobal('window', { localStorage: { setItem: () => { throw new Error('full') } } })
    expect(() => persist(defaultSave(), true)).not.toThrow()
  })
})

describe('SAVE_KEY use in source', () => {
  const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)],
    )
  it('appears only in the allowed files', () => {
    const root = join(__dirname, '..')
    const files = walk(root).filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f))
    const found = files
      .filter((f) => /\bSAVE_KEY\b/.test(readFileSync(f, 'utf8')))
      .map((f) => f.slice(root.length + 1).replace(/\\/g, '/'))
      .sort()
    const allowed = ['core/save.ts', 'core/demo.ts', 'pages/useGame.ts', 'pages/useCloudSave.ts']
    expect(found.filter((f) => !allowed.includes(f))).toEqual([])
  })
})
