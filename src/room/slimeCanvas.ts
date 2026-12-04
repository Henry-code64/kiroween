import { composeSlime, SLIME_ART, SLIME_PIVOT } from './slimeArt'
import type { SlimeLook as ArtLook } from '../core/slime'

/**
 * Draws the layered room art for one look with its feet on (feetX, feetY).
 * `scale` is canvas pixels per art pixel. Mirrored art uses the mirrored pivot.
 * `onLoad` runs when a part that was missing finishes loading.
 */
export function drawArtSlime(
  ctx: CanvasRenderingContext2D,
  look: ArtLook,
  feetX: number,
  feetY: number,
  scale: number,
  onLoad: () => void,
): void {
  const art = composeSlime(look, onLoad)
  const pivotX = look.mirror ? SLIME_ART - SLIME_PIVOT.x : SLIME_PIVOT.x
  const size = SLIME_ART * scale
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(art, Math.round(feetX - pivotX * scale), Math.round(feetY - SLIME_PIVOT.y * scale), size, size)
}

/** A tiny book next to a studying slime. Art colours, not UI colours. */
export function drawBook(
  ctx: CanvasRenderingContext2D,
  feetX: number,
  feetY: number,
  facing: 1 | -1,
  scale = 1,
  gap = 13,
): void {
  const x = Math.round(feetX + facing * gap * scale - 3 * scale)
  const y = Math.round(feetY - 4 * scale)
  const px = (dx: number, dy: number, w: number, h: number) => ctx.fillRect(x + dx * scale, y + dy * scale, w * scale, h * scale)
  ctx.fillStyle = '#6a4220'
  px(0, 0, 7, 4)
  ctx.fillStyle = '#eef2fa'
  px(1, 1, 5, 2)
  ctx.fillStyle = '#6a4220'
  px(3, 1, 1, 2)
}

/** A small "z" for sleeping. `frame` 0..2 moves it up in steps. */
export function drawZ(ctx: CanvasRenderingContext2D, x: number, y: number, frame: number): void {
  const oy = Math.round(y - frame * 2)
  const ox = Math.round(x + frame)
  ctx.fillStyle = '#B7A9D6'
  ctx.fillRect(ox, oy, 3, 1)
  ctx.fillRect(ox + 2, oy + 1, 1, 1)
  ctx.fillRect(ox + 1, oy + 2, 1, 1)
  ctx.fillRect(ox, oy + 3, 3, 1)
}
