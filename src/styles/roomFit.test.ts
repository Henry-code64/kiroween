import { describe, expect, it } from 'vitest'
import { ROOM_VIEW } from '../core/roomLayout'

// node:fs is loaded through a variable so tsc (types: vite/client only) does not need @types/node.
const NODE_FS = 'node:fs'
type Fs = { readFileSync(path: string, encoding: string): string }
const fs = (await import(/* @vite-ignore */ NODE_FS)) as Fs
const read = (rel: string) => fs.readFileSync(decodeURIComponent(new URL(rel, import.meta.url).pathname), 'utf8')
const css = read('./pages.css').replace(/\/\*[\s\S]*?\*\//g, '')
const roomCanvas = read('../room/RoomCanvas.tsx')

/** Declarations of every `.room-fit { ... }` block inside the @media whose query contains `query`. */
function roomFitIn(query: string): string {
  const out: string[] = []
  const re = /@media\s*([^{]+)\{((?:[^{}]|\{[^{}]*\})*)\}/g
  for (const m of css.matchAll(re)) {
    if (!m[1].includes(query)) continue
    for (const b of m[2].matchAll(/\.room-fit\s*\{([^}]*)\}/g)) out.push(b[1])
  }
  return out.join('\n')
}

/** Width of the content box the room gets in the single-column hero at a viewport width. */
function panelInner(vw: number): number {
  const pagePad = vw >= 768 ? 48 * 2 : 16 * 2 * 1 + 0
  return vw - pagePad - 6 // hero border 3px each side
}

/** Mirrors RoomCanvas: largest whole-number scale that fits, at least 1. */
const fitScale = (w: number, h: number) => Math.max(1, Math.floor(Math.min(w / ROOM_VIEW.w, h / ROOM_VIEW.h)))

describe('Home room at tablet width (768px)', () => {
  const tablet = roomFitIn('min-width: 640px') + roomFitIn('min-width:640px')

  it('has a tablet rule for the room area', () => {
    expect(tablet).not.toBe('')
  })

  it('spans the full panel width, not an aspect-ratio box', () => {
    expect(tablet).toMatch(/width:\s*100%/)
    expect(tablet).toMatch(/aspect-ratio:\s*auto/)
    expect(tablet).toMatch(/max-height:\s*none/)
  })

  it('has a definite height', () => {
    expect(tablet).toMatch(/height:\s*400px/)
  })

  it('the 640-1023 rule comes after the 512-1023 aspect-ratio rule so it wins', () => {
    const a = css.indexOf('aspect-ratio: 256 / 192')
    const b = css.indexOf('aspect-ratio: auto')
    expect(a).toBeGreaterThan(-1)
    expect(b).toBeGreaterThan(a)
  })

  it('room-fit background is the night token, with no raw hex', () => {
    const base = css.match(/\.room-fit\s*\{([^}]*)\}/)![1]
    expect(base).toMatch(/background:\s*var\(--night\)/)
    expect(base).not.toMatch(/#[0-9a-f]{3,8}\b/i)
  })

  it('centres the stage in the area', () => {
    const stage = css.match(/\.room-stage\s*\{([^}]*)\}/)![1]
    expect(stage).toMatch(/position:\s*absolute/)
    expect(stage).toMatch(/inset:\s*0/)
    expect(stage).toMatch(/margin:\s*auto/)
  })

  it('picks scale 2 (512x384) at 768px and the stage fits inside the area', () => {
    const w = panelInner(768)
    expect(w).toBe(666)
    const s = fitScale(w, 400)
    expect(s).toBe(2)
    expect(ROOM_VIEW.w * s).toBeLessThanOrEqual(w)
    expect(ROOM_VIEW.h * s).toBeLessThanOrEqual(400)
  })

  it('stage size is a whole-number multiple of the room view', () => {
    expect(roomCanvas).toMatch(/width:\s*`\$\{ROOM_VIEW\.w \* scale\}px`/)
    expect(roomCanvas).toMatch(/height:\s*`\$\{ROOM_VIEW\.h \* scale\}px`/)
    expect(roomCanvas).toMatch(/Math\.floor\(/)
  })

  it('canvas keeps pixelated rendering', () => {
    expect(css.match(/\.room-canvas\s*\{([^}]*)\}/)![1]).toMatch(/image-rendering:\s*pixelated/)
  })
})

describe('other widths keep their layout', () => {
  it('375 (phone): fixed 208px strip, not touched by the tablet rule', () => {
    expect(roomFitIn('max-width: 511px')).toMatch(/height:\s*208px/)
    expect(roomFitIn('min-width: 640px) and (max-width: 1023px')).not.toMatch(/208px/)
  })

  it('1280 (desktop): second column, min-height 480, no tablet overrides', () => {
    const d = roomFitIn('min-width: 1024px')
    expect(d).toMatch(/grid-column:\s*2/)
    expect(d).toMatch(/min-height:\s*480px/)
    expect(css).toMatch(/\.hero\s*\{[^}]*\}[\s\S]*@media \(min-width: 1024px\)\s*\{\s*\.hero\s*\{\s*grid-template-columns:\s*minmax\(360px, 480px\) 1fr/)
  })

  it('tablet override stops below 1024px', () => {
    const m = css.match(/@media\s*\(min-width:\s*640px\)\s*and\s*\(max-width:\s*1023px\)\s*\{\s*\.room-fit/)
    expect(m).not.toBeNull()
  })

  it('512-639 range still uses the room aspect ratio', () => {
    const t = roomFitIn('min-width: 512px')
    expect(t).toMatch(/aspect-ratio:\s*256\s*\/\s*192/)
  })

  it('scale rule: phone strip and desktop heights give whole scales >= 1', () => {
    expect(fitScale(327, 208)).toBe(1)
    expect(fitScale(1120 - 480 - 6, 480)).toBe(2)
    expect(fitScale(10, 10)).toBe(1)
  })
})

describe('bad input to the scale rule', () => {
  it('zero size still gives scale 1', () => {
    expect(fitScale(0, 0)).toBe(1)
  })
})
