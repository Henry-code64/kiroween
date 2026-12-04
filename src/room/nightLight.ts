import { ROOM_VIEW } from '../core/roomLayout'
import type { DrawOp } from '../core/roomLayout'

const BANDS: readonly { r: number; alpha: number }[] = [
  { r: 56, alpha: 0.16 },
  { r: 38, alpha: 0.22 },
  { r: 20, alpha: 0.3 },
]

/** Glow centre of each lamp: sprite's horizontal middle, a quarter of its height from the top. */
export function lampCentres(ops: readonly DrawOp[]): { x: number; y: number }[] {
  return ops.filter((o) => o.sprite.includes('lamp') && !o.sprite.endsWith('_shadow')).map((o) => ({ x: o.x + o.w / 2, y: o.y + o.h / 4 }))
}

/** Night shade over the whole view, then pixel-diamond lamp bands. Never uses arc(). */
export function drawNightLight(ctx: CanvasRenderingContext2D, centres: readonly { x: number; y: number }[], night: string, lamp: string) {
  ctx.save()
  ctx.globalCompositeOperation = 'source-atop' // only pixels that already hold art
  ctx.globalAlpha = 0.38
  ctx.fillStyle = night
  ctx.fillRect(0, 0, ROOM_VIEW.w, ROOM_VIEW.h)
  ctx.globalCompositeOperation = 'source-atop'
  ctx.fillStyle = lamp
  for (const c of centres) {
    const cx = Math.round(c.x)
    const cy = Math.round(c.y)
    for (const { r, alpha } of BANDS) {
      ctx.globalAlpha = alpha
      for (let dy = -r; dy <= r; dy++) {
        const half = r - Math.abs(dy)
        ctx.fillRect(cx - half, cy + dy, 2 * half + 1, 1)
      }
    }
  }
  ctx.restore()
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}
