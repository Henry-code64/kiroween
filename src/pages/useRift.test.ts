import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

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
