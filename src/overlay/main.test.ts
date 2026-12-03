// T19. Source checks for the overlay (R1, R9, R10, R11, R13).
// The files are read as text: main.ts needs a DOM and cannot be imported here.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const read = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8')
const main = read('./main.ts')
const actor = read('./actor.ts')
const canvas = read('../room/slimeCanvas.ts')
const srcDir = fileURLToPath(new URL('..', import.meta.url))

function walk(dir: string): string[] {
  const out: string[] = []
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) out.push(...walk(p))
    else out.push(p)
  }
  return out
}

describe('R1 and R13: the placeholder sprite has no users', () => {
  const files = walk(srcDir).filter(
    (f) =>
      (f.endsWith('.ts') || f.endsWith('.tsx')) &&
      !f.endsWith('.test.ts') &&
      !f.endsWith('.test.tsx') &&
      !f.endsWith(join('room', 'slimeSprite.ts')),
  )

  it('walks a real set of source files', () => {
    expect(files.length).toBeGreaterThan(20)
    expect(files.some((f) => f.endsWith(join('overlay', 'main.ts')))).toBe(true)
  })

  it('no other non-test file mentions slimeSprite', () => {
    const users = files.filter((f) => readFileSync(f, 'utf8').includes('slimeSprite'))
    expect(users).toEqual([])
  })
})

describe('R1, R9, R10, R11: main.ts uses the real art and the new loop', () => {
  it.each(['preloadSlime', 'overlayLook', 'drawArtSlime', 'slimeDrawRect', 'loopDelay', 'frameDt', 'releaseDelay'])(
    'uses %s',
    (name) => {
      expect(main).toContain(name)
    },
  )

  it('has no setInterval', () => {
    expect(main).not.toContain('setInterval')
  })

  it('clears the whole stage exactly once', () => {
    expect(main.split('clearRect(0, 0, stage.width, stage.height)').length - 1).toBe(1)
  })

  it('reads reduced motion and page visibility', () => {
    expect(main).toContain('prefers-reduced-motion')
    expect(main).toContain('visibilityState')
  })
})

describe('R1: slimeCanvas.ts exports', () => {
  it('still exports drawBook and drawZ', () => {
    expect(canvas).toMatch(/export function drawBook\b/)
    expect(canvas).toMatch(/export function drawZ\b/)
  })
})

describe('R13: no glow, blur or filter effects', () => {
  const banned = ['rgba(', 'globalAlpha', 'shadowBlur', 'filter']
  const sources: Array<[string, string]> = [
    ['main.ts', main],
    ['actor.ts', actor],
    ['slimeCanvas.ts', canvas],
  ]
  for (const [name, text] of sources) {
    for (const word of banned) {
      it(`${name} has no ${word}`, () => {
        expect(text).not.toContain(word)
      })
    }
  }
})
