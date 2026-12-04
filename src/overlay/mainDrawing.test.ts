import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// R1, R5, R9, R13: T9 "Draw the real art". main.ts needs a DOM, so its source is read as text.
const main = readFileSync(join(process.cwd(), 'src/overlay/main.ts'), 'utf8')
const canvas = readFileSync(join(process.cwd(), 'src/room/slimeCanvas.ts'), 'utf8')
const renderBody = main.slice(main.indexOf('function render('), main.indexOf('function redraw('))
const layoutBody = main.slice(main.indexOf('function layout('), main.indexOf('// ---------- drawing'))

describe('T9 overlay drawing source', () => {
  it('does not import the placeholder sprite', () => {
    expect(main).not.toMatch(/slimeSprite/)
    expect(main).not.toMatch(/\bdrawSlime\b/)
  })

  it('has exactly one full clear of the stage, inside layout', () => {
    const full = 'clearRect(0, 0, stage.width, stage.height)'
    expect(main.split(full).length - 1).toBe(1)
    expect(layoutBody).toContain(full)
  })

  it('clears only the last slime rectangle in render', () => {
    expect(renderBody).toContain('slimeDrawRect(lastDraw.feet, lastDraw.scale, lastDraw.hop)')
    expect(renderBody).toMatch(/stageCtx\.clearRect\(r\.x, r\.y, r\.w, r\.h\)/)
  })

  it('draws with the art helpers on the stage and in the miniature', () => {
    expect(renderBody).toContain('drawArtSlime(stageCtx')
    expect(renderBody).toContain('drawArtSlime(roomCtx')
    expect(renderBody).toContain('overlayLook(')
    expect(renderBody).toContain('frameAt(now, reduced)')
    expect(renderBody).toContain('stepBlink(')
  })

  it('uses actor.reducedMotion for frames, blink and hop', () => {
    expect(renderBody).toContain('actor.reducedMotion')
    expect(renderBody).toMatch(/const hop = !reduced/)
  })

  it('hops 2 logical pixels', () => {
    expect(main).toMatch(/const HOP_PX = 2\b/)
  })

  it('draws the book with gap 28 on the look side', () => {
    expect(main).toMatch(/const BOOK_GAP = 28\b/)
    expect(renderBody).toMatch(/drawBook\(stageCtx, feet\.x, feet\.y, look\.mirror \? 1 : -1, SLIME_SCALE, BOOK_GAP\)/)
  })

  it('preloads the art once at start and redraws on late load', () => {
    expect(main.match(/preloadSlime\(/g)?.length).toBe(1)
    expect(main).toMatch(/function redraw\(\): void \{\s*lastKey = ''\s*lastRoomKey = ''/)
  })

  it('drops colour, squash and ember use', () => {
    expect(main).not.toMatch(/\bcolour\b/)
    expect(main).not.toMatch(/squash[XY]/)
    expect(main).not.toMatch(/\bember\b/)
  })

  it('draws the sleeping slime in the miniature with closed eyes', () => {
    expect(renderBody).toContain("overlayLook('closed', 'downLeft'")
  })

  it('keeps the old input handling (hold, press, bubble)', () => {
    expect(main).toContain('const over = actor.held || press !== null || hit !== null')
    expect(main).toContain('interactiveStep(interactive, over, now)')
  })

  it('uses no soft-effect drawing in main.ts', () => {
    for (const bad of ['globalAlpha', 'shadowBlur', 'rgba(', 'filter']) expect(main).not.toContain(bad)
  })

  it('drawArtSlime turns smoothing off and uses the mirrored pivot', () => {
    const body = canvas.slice(canvas.indexOf('export function drawArtSlime'), canvas.indexOf('export function drawBook'))
    expect(body).toContain('imageSmoothingEnabled = false')
    expect(body).toContain('SLIME_ART - SLIME_PIVOT.x')
  })
})
