import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

// R1, R13: T11 "Remove the placeholder's users". Sources are read as text (no DOM needed).
const root = join(process.cwd(), 'src')
const canvas = readFileSync(join(root, 'room/slimeCanvas.ts'), 'utf8')
const actor = readFileSync(join(root, 'overlay/actor.ts'), 'utf8')

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name)
    return statSync(p).isDirectory() ? walk(p) : [p]
  })
}
const sources = walk(root).filter((p) => /\.tsx?$/.test(p) && !/\.test\.tsx?$/.test(p))
const poseBody = actor.slice(actor.indexOf('export interface Pose'), actor.indexOf('\n}', actor.indexOf('export interface Pose')))

describe('R1 T11 slimeCanvas.ts', () => {
  it('has no placeholder import, cache, old types or glow', () => {
    expect(canvas).not.toMatch(/slimeSprite/)
    expect(canvas).not.toMatch(/petPalette/)
    expect(canvas).not.toMatch(/\bdrawSlime\b/)
    expect(canvas).not.toMatch(/\bDrawSlime\b/)
    expect(canvas).not.toMatch(/\brgba\b/)
    expect(canvas).not.toMatch(/\bFACES\b|SLIME_ROWS|HIGHLIGHT_ROWS/)
    expect(canvas).not.toMatch(/\bnew Map\b/)
  })

  it('exports only drawArtSlime, drawBook and drawZ', () => {
    const names = [...canvas.matchAll(/^export\s+(?:function|const|type|interface|class)\s+(\w+)/gm)].map((m) => m[1])
    expect(names.sort()).toEqual(['drawArtSlime', 'drawBook', 'drawZ'])
  })

  it('does not re-export anything', () => {
    expect(canvas).not.toMatch(/export\s*\*|export\s*\{[^}]*\}\s*from/)
  })
})

describe('R1 T11 actor.ts', () => {
  it('does not import Face or the placeholder', () => {
    expect(actor).not.toMatch(/slimeSprite/)
    expect(actor).not.toMatch(/\bFace\b/)
  })

  it('Pose no longer has face, ember, squashX or squashY', () => {
    expect(poseBody.length).toBeGreaterThan(0)
    for (const f of ['face', 'ember', 'squashX', 'squashY']) expect(poseBody).not.toMatch(new RegExp(`^\\s*${f}\\s*:`, 'm'))
    expect(actor).not.toMatch(/\bsquash[XY]\b|\bember\b/)
  })

  it('Pose keeps the fields the art drawing uses', () => {
    for (const f of ['feet', 'scale', 'facing', 'inside', 'sitting', 'sleeping', 'hop', 'look', 'faceKind', 'held']) {
      expect(poseBody).toMatch(new RegExp(`^\\s*${f}\\s*:`, 'm'))
    }
  })
})

describe('R1 T11 no users left under src/', () => {
  it('no non-test file except slimeSprite.ts itself mentions slimeSprite', () => {
    const users = sources.filter((p) => !p.endsWith(join('room', 'slimeSprite.ts')) && readFileSync(p, 'utf8').includes('slimeSprite'))
    expect(users.map((p) => relative(root, p))).toEqual([])
  })

  it('no non-test file except slimeSprite.ts uses its exports', () => {
    for (const name of ['SLIME_ROWS', 'HIGHLIGHT_ROWS', 'FACES']) {
      const users = sources.filter((p) => !p.endsWith(join('room', 'slimeSprite.ts')) && new RegExp(`\\b${name}\\b`).test(readFileSync(p, 'utf8')))
      expect(users.map((p) => relative(root, p)), name).toEqual([])
    }
  })

  it('no import of the module by any path form, in non-test files', () => {
    const importer = /(?:from\s*|import\s*\(?\s*|require\s*\(\s*)['"][^'"]*slimeSprite(?:\.ts)?['"]/
    const users = sources.filter((p) => importer.test(readFileSync(p, 'utf8')))
    expect(users.map((p) => relative(root, p))).toEqual([])
  })
})
