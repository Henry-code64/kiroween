import { describe, expect, it } from 'vitest'
import type { DrawOp } from '../core/roomLayout'
import { drawNightLight, lampCentres } from './nightLight'

const op = (sprite: string, x: number, y: number, w: number, h: number) => ({ sprite, x, y, w, h }) as unknown as DrawOp

function fakeCtx() {
  const calls: { fn: string; args: unknown[]; op: string; alpha: number; fill: unknown }[] = []
  const ctx = {
    globalCompositeOperation: 'source-over',
    globalAlpha: 1,
    fillStyle: '',
    save() {},
    restore() {},
    fillRect: (...args: unknown[]) => calls.push({ fn: 'fillRect', args, op: ctx.globalCompositeOperation, alpha: ctx.globalAlpha, fill: ctx.fillStyle }),
    arc: () => {
      throw new Error('arc is not allowed')
    },
  }
  return { ctx: ctx as unknown as CanvasRenderingContext2D, raw: ctx, calls }
}

describe('lampCentres', () => {
  it('uses the sprite middle and a quarter of its height, for lamps only', () => {
    const c = lampCentres([op('floor-lamp-se', 10, 20, 28, 40), op('bed-se', 0, 0, 50, 50)])
    expect(c).toEqual([{ x: 24, y: 30 }])
  })
  it('returns one centre per lamp, ignoring its shadow op', () => {
    const c = lampCentres([op('floor-lamp-se_shadow', 10, 20, 28, 40), op('floor-lamp-se', 10, 20, 28, 40)])
    expect(c).toEqual([{ x: 24, y: 30 }])
  })
  it('returns nothing with no lamp', () => {
    expect(lampCentres([op('bed-se', 0, 0, 50, 50)])).toEqual([])
  })
})

describe('drawNightLight', () => {
  it('draws only the shade when there is no lamp, then resets state', () => {
    const { ctx, raw, calls } = fakeCtx()
    drawNightLight(ctx, [], '#111', '#fa0')
    expect(calls).toHaveLength(1)
    expect(calls[0]).toMatchObject({ args: [0, 0, 256, 192], op: 'source-atop', alpha: 0.24, fill: '#111' })
    expect(raw.globalCompositeOperation).toBe('source-over')
    expect(raw.globalAlpha).toBe(1)
  })
  it('draws three source-atop bands per lamp from 1px rows', () => {
    const { ctx, calls } = fakeCtx()
    drawNightLight(ctx, [{ x: 100, y: 80 }], '#111', '#fa0')
    const rows = calls.slice(1)
    expect(rows.every((r) => r.op === 'source-atop' && r.args[3] === 1 && r.fill === '#fa0')).toBe(true)
    expect([...new Set(rows.map((r) => r.alpha))]).toEqual([0.07, 0.1, 0.14])
    const widest = Math.max(...rows.filter((r) => r.alpha === 0.07).map((r) => r.args[2] as number))
    expect(widest).toBe(97) // radius 48 -> 2*48+1
  })
  it('draws round bands: row half-width is floor(sqrt(r*r - dy*dy))', () => {
    const { ctx, calls } = fakeCtx()
    drawNightLight(ctx, [{ x: 100, y: 80 }], '#111', '#fa0')
    const small = calls.slice(1).filter((r) => r.alpha === 0.14)
    expect(small).toHaveLength(2 * 18 + 1)
    for (const r of small) {
      const dy = (r.args[1] as number) - 80
      const half = Math.floor(Math.sqrt(18 * 18 - dy * dy))
      expect(r.args[0]).toBe(100 - half)
      expect(r.args[2]).toBe(2 * half + 1)
    }
    // a circle is wider near the top than a diamond: dy=-9 -> half 15, not 9
    expect(small.find((r) => r.args[1] === 71)?.args[2]).toBe(31)
  })
})
