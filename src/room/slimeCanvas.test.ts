import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import fc from 'fast-check'
import type { SlimeLook as ArtLook } from '../core/slime'

// slimeArt touches `document` and Vite's glob at import time; replace it with a stub.
const art = { tag: 'art-canvas' }
const composeSlime = vi.fn((_look: unknown, _onLoad?: () => void) => art)
vi.mock('./slimeArt', () => ({
  SLIME_ART: 64,
  SLIME_PIVOT: { x: 33, y: 53 },
  composeSlime: (look: unknown, onLoad?: () => void) => composeSlime(look, onLoad),
}))

const { drawArtSlime, drawBook, drawZ } = await import('./slimeCanvas')

interface Call {
  fn: string
  args: unknown[]
}

function fakeCtx() {
  const calls: Call[] = []
  const ctx = {
    imageSmoothingEnabled: true,
    fillStyle: '',
    drawImage: (...args: unknown[]) => calls.push({ fn: 'drawImage', args }),
    fillRect: (...args: unknown[]) => calls.push({ fn: 'fillRect', args }),
  }
  return { ctx: ctx as unknown as CanvasRenderingContext2D, raw: ctx, calls }
}

const look = (mirror: boolean): ArtLook => ({ layers: ['base-idle-1'], mirror, facing: mirror ? 'downRight' : 'downLeft' })

describe('R1 drawArtSlime', () => {
  it('draws the 64x64 art with the pivot on the feet and smoothing off', () => {
    const { ctx, raw, calls } = fakeCtx()
    drawArtSlime(ctx, look(false), 100, 200, 1, () => {})
    expect(raw.imageSmoothingEnabled).toBe(false)
    expect(calls).toEqual([{ fn: 'drawImage', args: [art, 67, 147, 64, 64] }])
  })

  it('uses the mirrored pivot (64 - 33 = 31) when mirrored', () => {
    const { ctx, calls } = fakeCtx()
    drawArtSlime(ctx, look(true), 100, 200, 1, () => {})
    expect(calls[0].args).toEqual([art, 69, 147, 64, 64])
  })

  it('scales size and offsets by whole scale', () => {
    const { ctx, calls } = fakeCtx()
    drawArtSlime(ctx, look(false), 100, 200, 2, () => {})
    expect(calls[0].args).toEqual([art, 34, 94, 128, 128])
  })

  it('rounds fractional scale positions to whole pixels', () => {
    const { ctx, calls } = fakeCtx()
    drawArtSlime(ctx, look(false), 100, 200, 0.5, () => {})
    // 100 - 16.5 = 83.5 -> 84 ; 200 - 26.5 = 173.5 -> 174
    expect(calls[0].args).toEqual([art, 84, 174, 32, 32])
  })

  it('passes the look and onLoad to composeSlime', () => {
    const { ctx } = fakeCtx()
    const l = look(false)
    const cb = () => {}
    drawArtSlime(ctx, l, 0, 0, 1, cb)
    expect(composeSlime).toHaveBeenLastCalledWith(l, cb)
  })

  it('feet land on the pivot for any position and scale (property)', () => {
    fc.assert(
      fc.property(fc.integer({ min: -500, max: 2000 }), fc.integer({ min: -500, max: 2000 }), fc.constantFrom(0.25, 0.5, 1, 2, 3), fc.boolean(), (x, y, s, m) => {
        const { ctx, calls } = fakeCtx()
        drawArtSlime(ctx, look(m), x, y, s, () => {})
        const [, dx, dy, w, h] = calls[0].args as number[]
        const px = m ? 31 : 33
        expect(Number.isInteger(dx)).toBe(true)
        expect(Number.isInteger(dy)).toBe(true)
        expect(Math.abs(dx + px * s - x)).toBeLessThanOrEqual(0.5)
        expect(Math.abs(dy + 53 * s - y)).toBeLessThanOrEqual(0.5)
        expect(w).toBe(64 * s)
        expect(h).toBe(64 * s)
      }),
    )
  })
})

describe('R9 drawBook gap', () => {
  const rects = (facing: 1 | -1, scale?: number, gap?: number) => {
    const { ctx, calls } = fakeCtx()
    if (gap === undefined && scale === undefined) drawBook(ctx, 100, 50, facing)
    else if (gap === undefined) drawBook(ctx, 100, 50, facing, scale)
    else drawBook(ctx, 100, 50, facing, scale, gap)
    return calls.map((c) => c.args)
  }

  it('default gap 13 draws where it did before (gap-free literal)', () => {
    // x = 100 + 13 - 3 = 110, y = 50 - 4 = 46
    expect(rects(1, 1)).toEqual([
      [110, 46, 7, 4],
      [111, 47, 5, 2],
      [113, 47, 1, 2],
    ])
    expect(rects(-1, 1)).toEqual([
      [84, 46, 7, 4],
      [85, 47, 5, 2],
      [87, 47, 1, 2],
    ])
  })

  it('omitting scale and gap equals explicit 1 and 13', () => {
    expect(rects(1)).toEqual(rects(1, 1, 13))
  })

  it('a custom gap moves the book', () => {
    expect(rects(1, 1, 28)[0]).toEqual([125, 46, 7, 4])
    expect(rects(-1, 1, 28)[0]).toEqual([69, 46, 7, 4])
  })

  it('gap scales with scale', () => {
    expect(rects(1, 2, 13)[0]).toEqual([120, 42, 14, 8])
  })
})

describe('R1 exports kept', () => {
  it('drawZ still draws four rows', () => {
    const { ctx, calls } = fakeCtx()
    drawZ(ctx, 10, 20, 0)
    expect(calls.map((c) => c.args)).toEqual([
      [10, 20, 3, 1],
      [12, 21, 1, 1],
      [11, 22, 1, 1],
      [10, 23, 3, 1],
    ])
  })

  it('source keeps the exports main.ts needs and sets smoothing off', () => {
    const src = readFileSync('src/room/slimeCanvas.ts', 'utf8')
    for (const name of ['drawArtSlime', 'drawBook', 'drawZ']) expect(src).toMatch(new RegExp(`export function ${name}\\b`))
    expect(src).toContain('imageSmoothingEnabled = false')
    expect(src).toContain("SlimeLook as ArtLook")
  })
})

describe('R13 no glow in the art helper', () => {
  it('drawArtSlime and drawBook add no blur, filter or alpha', () => {
    const src = readFileSync('src/room/slimeCanvas.ts', 'utf8')
    const from = src.indexOf('export function drawArtSlime')
    expect(from).toBeGreaterThan(-1)
    const tail = src.slice(from)
    for (const bad of ['shadowBlur', 'globalAlpha', 'filter', 'rgba(']) expect(tail).not.toContain(bad)
  })
})
