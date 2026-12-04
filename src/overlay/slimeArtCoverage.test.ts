// T20. Coverage review for desktop-slime-art: every requirement R1 to R14 must be named
// in a comment or describe title of the test files from T12 to T19, T22 and T23, or here.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const read = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8')

const TEST_FILES = [
  '../core/overlayFacing.test.ts', // T12
  '../core/overlayLook.test.ts', // T13
  '../core/overlayAnim.test.ts', // T14
  '../core/overlayLoop.test.ts', // T15
  '../core/hitTest.test.ts', // T16
  '../core/overlayLayout.test.ts', // T17
  '../core/roomTrip.test.ts', // T17
  './actor.test.ts', // T18
  './main.test.ts', // T19
  './actorBounds.test.ts', // T22
  './actorReduced.test.ts', // T23
  './slimeArtCoverage.test.ts', // this file
]

const joined = TEST_FILES.map(read).join('\n')

describe('desktop slime art: every requirement has a test', () => {
  it('reads every listed test file', () => {
    for (const f of TEST_FILES) expect(read(f).length, f).toBeGreaterThan(0)
  })

  it('names each of R1 to R14 as a whole word', () => {
    const missing: string[] = []
    for (let n = 1; n <= 14; n++) {
      if (!new RegExp(`\\bR${n}\\b`).test(joined)) missing.push(`missing coverage for R${n}`)
    }
    expect(missing).toEqual([])
  })
})

describe('R14 coverage: no extras outside src', () => {
  const tasks = read('../../.kiro/specs/desktop-slime-art/tasks.md')
  const filesLines = tasks.split('\n').filter((l) => l.startsWith('- Files:'))

  it('finds the Files lines of the tasks', () => {
    expect(filesLines.length).toBeGreaterThanOrEqual(20)
  })

  it('every path on a Files line starts with src/', () => {
    const bad: string[] = []
    for (const line of filesLines) {
      const paths = line
        .slice('- Files:'.length)
        .split(',')
        .map((p) => p.trim())
        .filter((p) => p.length > 0)
      expect(paths.length, line).toBeGreaterThan(0)
      for (const p of paths) if (!p.startsWith('src/')) bad.push(p)
    }
    expect(bad).toEqual([])
  })
})
