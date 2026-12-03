import { paletteColours } from './petPalette'
import { FACES, HIGHLIGHT_ROWS, SLIME_H, SLIME_ROWS, SLIME_W } from './slimeSprite'
import type { Face } from './slimeSprite'
import { composeSlime, SLIME_ART, SLIME_PIVOT } from './slimeArt'
import type { SlimeLook as ArtLook } from '../core/slime'

const EMBER = '#FF5468' // same value as --ember
const TEAR = '#B7A9D6' // same value as --bone-dim

export interface SlimeLook {
  face: Face
  colour: string
  /** Angry: eyes in ember red with a hard-edged glow. */
  ember?: boolean
}

const cache = new Map<string, HTMLCanvasElement>()

/** The slime at native size (22x9), cached per look. */
export function slimeSprite(look: SlimeLook): HTMLCanvasElement {
  const key = `${look.face}|${look.colour}|${look.ember ? 1 : 0}`
  const hit = cache.get(key)
  if (hit) return hit
  const c = document.createElement('canvas')
  c.width = SLIME_W
  c.height = SLIME_H
  const ctx = c.getContext('2d')!
  const pal = paletteColours(look.colour)
  SLIME_ROWS.forEach(([x, w], y) => {
    ctx.fillStyle = y < HIGHLIGHT_ROWS ? pal.light : pal.body
    ctx.fillRect(x, y, w, 1)
  })
  const f = FACES[look.face]
  const eye = look.ember ? EMBER : pal.eye
  if (look.ember) {
    ctx.fillStyle = 'rgba(255, 84, 104, 0.35)' // hard-edged glow, constant (no flashing)
    for (const [x, y] of f.eye) ctx.fillRect(x - 1, y - 1, 3, 3)
  }
  ctx.fillStyle = eye
  for (const [x, y] of f.eye) ctx.fillRect(x, y, 1, 1)
  ctx.fillStyle = pal.eye
  for (const [x, y] of f.mouth) ctx.fillRect(x, y, 1, 1)
  ctx.fillStyle = TEAR
  for (const [x, y] of f.tear) ctx.fillRect(x, y, 1, 1)
  cache.set(key, c)
  return c
}

export interface DrawSlime extends SlimeLook {
  /** Bottom centre of the slime. */
  feetX: number
  feetY: number
  /** 1 = native size (one sprite pixel per canvas pixel). */
  scale: number
  facing: 1 | -1
  /** Height multiplier (sitting < 1, picked up > 1). */
  squashY?: number
  /** Width multiplier. */
  squashX?: number
}

/** Draws the slime with nearest-neighbour scaling. Positions are rounded to whole pixels. */
export function drawSlime(ctx: CanvasRenderingContext2D, d: DrawSlime): void {
  const sprite = slimeSprite(d)
  const w = Math.max(1, Math.round(SLIME_W * d.scale * (d.squashX ?? 1)))
  const h = Math.max(1, Math.round(SLIME_H * d.scale * (d.squashY ?? 1)))
  const x = Math.round(d.feetX - w / 2)
  const y = Math.round(d.feetY - h)
  ctx.imageSmoothingEnabled = false
  if (d.facing === -1) {
    ctx.save()
    ctx.translate(x + w, y)
    ctx.scale(-1, 1)
    ctx.drawImage(sprite, 0, 0, w, h)
    ctx.restore()
  } else {
    ctx.drawImage(sprite, x, y, w, h)
  }
}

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
