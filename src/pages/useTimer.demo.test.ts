import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const src = readFileSync(fileURLToPath(new URL('./useTimer.ts', import.meta.url)), 'utf8')

// R2, R9: the timer reads one clock, which Demo Mode speeds up.
describe('useTimer.ts clock source', () => {
  it('imports scaledNow from core/demo', () => {
    expect(src).toMatch(/import\s*\{[^}]*\bscaledNow\b[^}]*\}\s*from\s*'\.\.\/core\/demo'/)
  })

  it('imports DEMO from demoMode', () => {
    expect(src).toMatch(/import\s*\{[^}]*\bDEMO\b[^}]*\}\s*from\s*'\.\/demoMode'/)
  })

  it('defines now() on top of scaledNow and DEMO', () => {
    expect(src).toMatch(/const now = \(\) =>\s*scaledNow\(Date\.now\(\), ORIGIN, DEMO \? DEMO_SPEED : 1\)/)
  })

  it('has exactly 2 Date.now() matches (origin and the helper)', () => {
    expect(src.match(/Date\.now\(\)/g)?.length).toBe(2)
  })

  it('calls now() at least 3 times (initial state, tick, dispatch)', () => {
    const calls = src.match(/(?<![\w.])now\(\)/g) ?? []
    expect(calls.length).toBeGreaterThanOrEqual(3)
  })
})
