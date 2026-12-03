import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { DEMO_SPEED, scaledNow } from '../core/demo'

const src = readFileSync(fileURLToPath(new URL('./useTimer.ts', import.meta.url)), 'utf8')

// R2, R9
describe('useTimer.ts clock source', () => {
  it('imports scaledNow and DEMO', () => {
    expect(src).toMatch(/import\s*\{[^}]*\bscaledNow\b[^}]*\}\s*from\s*'\.\.\/core\/demo'/)
    expect(src).toMatch(/import\s*\{\s*DEMO\s*\}\s*from\s*'\.\/demoMode'/)
  })

  it('defines ORIGIN and now using scaledNow with the demo speed', () => {
    expect(src).toContain('const ORIGIN = Date.now()')
    expect(src).toMatch(/const now = \(\) => scaledNow\(Date\.now\(\), ORIGIN, DEMO \? DEMO_SPEED : 1\)/)
  })

  it('has exactly 2 Date.now() matches (the helper lines)', () => {
    expect(src.match(/Date\.now\(\)/g)?.length).toBe(2)
  })

  it('calls now() at least 3 times outside its definition', () => {
    const uses = src.match(/(?<![\w.])now\(\)/g)?.length ?? 0
    // one match is the `const now = () =>` arrow, which is "now = ()" and not "now()"
    expect(uses).toBeGreaterThanOrEqual(3)
  })

  it('does not use the raw clock in the state, tick or dispatch', () => {
    expect(src).toContain('useState(() => now())')
    expect(src).toContain('const n = now()')
    expect(src).not.toMatch(/nowMs:\s*Date\.now/)
  })
})

describe('scaled clock as useTimer builds it', () => {
  it('speed 1 is real time, demo speed runs 6 times faster from the origin', () => {
    expect(scaledNow(1000, 0, 1)).toBe(1000)
    expect(DEMO_SPEED).toBe(6)
    expect(scaledNow(1000, 0, DEMO_SPEED)).toBe(6000)
    expect(scaledNow(5000, 4000, DEMO_SPEED)).toBe(10000)
  })
})
