import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// Coverage review for the Demo Mode spec. Every requirement number must appear
// as a whole word in at least one of the demo test files (or in this file).
const files = [
  'src/core/demo.test.ts',
  'src/core/demoMood.test.ts',
  'src/pages/useTimer.demo.test.ts',
  'src/pages/useGame.demo.test.ts',
  'src/pages/supabase.demo.test.ts',
  'src/pages/Home.demo.test.ts',
  'src/components/DemoLabel.test.ts',
  'src/pages/demoScope.test.ts',
  'src/pages/demoCoverage.test.ts',
]

describe('demo mode test coverage', () => {
  const joined = files.map((f) => readFileSync(join(process.cwd(), f), 'utf8')).join('\n')

  it('reads all nine files', () => {
    expect(files).toHaveLength(9)
    expect(joined.length).toBeGreaterThan(0)
  })

  it('names every requirement number at least once', () => {
    for (let n = 1; n <= 11; n++) {
      const found = new RegExp(`\\bR${n}\\b`).test(joined)
      expect(found, `missing coverage for R${n}`).toBe(true)
    }
  })
})
