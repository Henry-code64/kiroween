import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const srcRoot = fileURLToPath(new URL('..', import.meta.url))

/** Every .ts/.tsx file under src, by path. */
function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = dir + e.name
    return e.isDirectory() ? walk(p + '/') : /\.tsx?$/.test(e.name) ? [p] : []
  })
}
const allFiles = walk(srcRoot).filter((p) => !p.includes('/assets/'))
const find = (name: string) => allFiles.filter((p) => p.endsWith('/' + name) && !p.endsWith('.test.ts'))
const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')

describe('R8: no new assets, protected files untouched (source read)', () => {
  const riftFiles = ['rift.ts', 'useRift.ts', 'RoomCanvas.tsx']

  it('finds the rift files', () => {
    for (const f of riftFiles) expect(find(f), f).toHaveLength(1)
  })

  it('rift.ts, useRift.ts and RoomCanvas.tsx import nothing from src/assets and no asset file', () => {
    for (const f of riftFiles) {
      const text = stripComments(readFileSync(find(f)[0], 'utf8'))
      const specs = [...text.matchAll(/(?:from\s+|import\s*\(\s*|import\s+)['"]([^'"]+)['"]/g)].map((m) => m[1])
      for (const s of specs) {
        expect(s, `${f} imports ${s}`).not.toMatch(/(^|\/)assets(\/|$)/)
        expect(s, `${f} imports ${s}`).not.toMatch(/\.(png|svg|jpe?g|gif|webp|woff2?|ttf|otf|mp3|wav|ogg|json|bin|tflite)(\?.*)?$/i)
      }
    }
  })

  it('protected files do not contain the word rift', () => {
    const protectedFiles = [
      'useSessionReward.ts',
      'App.tsx',
      'game.ts',
      'timer.ts',
      'drawRoom.ts',
      'roomScenery.ts',
      'slimeCanvas.ts',
      'useSlime.ts',
      'slime.ts',
      'roomLayout.ts',
    ]
    // These must exist in this repo; the others are checked when present.
    const mustExist = ['useSessionReward.ts', 'App.tsx', 'game.ts', 'timer.ts', 'roomScenery.ts', 'useSlime.ts', 'slime.ts', 'roomLayout.ts']
    for (const f of mustExist) expect(find(f).length, `${f} not found`).toBeGreaterThan(0)
    for (const f of protectedFiles) {
      for (const p of find(f)) {
        expect(readFileSync(p, 'utf8'), p).not.toMatch(/\brift/i)
      }
    }
  })
})

const src = readFileSync(fileURLToPath(new URL('./useRift.ts', import.meta.url)), 'utf8')

describe('useRift.ts source', () => {
  it('imports only React, ../core/rift and the TimerPhase type', () => {
    const imports = [...src.matchAll(/^import[^'"]*from\s+['"]([^'"]+)['"]/gm)].map((m) => m[1])
    expect(imports.sort()).toEqual(['../core/rift', '../core/timer', 'react'])
    expect(src).toMatch(/import type \{[^}]*TimerPhase[^}]*\} from '\.\.\/core\/timer'/)
  })

  it('uses the core rift functions and the cleanup timeout', () => {
    for (const word of ['RIFT_CLEANUP_MS', 'clearTimeout', 'nextRiftState', 'clearRiftState', 'initialRiftState']) {
      expect(src).toContain(word)
    }
  })

  it('has no await', () => {
    expect(src).not.toMatch(/\bawait\b/)
  })

  it('keeps state with a lazy useState and no ref, dispatch or extra counter', () => {
    expect(src).toContain('useState(() => initialRiftState(phase))')
    expect(src).not.toMatch(/useRef|useReducer|dispatch/)
  })

  it('reads reduced motion from matchMedia when the phase changes', () => {
    expect(src).toContain("window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false")
    expect(src).toMatch(/setState\(\(s\) => nextRiftState\(s, phase, reduced\)\)/)
    expect(src).toMatch(/\[phase\]\)/)
  })

  it('starts no timer before the rift mounts: only one setTimeout, guarded by key > 0', () => {
    expect(src.match(/setTimeout\(/g)?.length).toBe(1)
    expect(src).toMatch(/if \(state\.key <= 0\) return/)
    expect(src).toContain('return () => clearTimeout(id)')
    expect(src).toMatch(/\[state\.key\]\)/)
  })

  it('returns riftKey and a clearRift that uses clearRiftState', () => {
    expect(src).toContain('return { riftKey: state.key, clearRift }')
    expect(src).toContain('const clearRift = () => setState(clearRiftState)')
  })

  it('does not use useGame, useTimer or useSessionReward', () => {
    for (const hook of ['useGame', 'useTimer', 'useSessionReward']) {
      expect(src).not.toContain(hook)
    }
  })
})
