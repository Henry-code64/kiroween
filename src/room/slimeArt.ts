import { allSlimeParts } from '../core/slime'
import type { SlimeLook } from '../core/slime'

/** The room slime's art parts (64x64 each, all on one canvas), bundled by Vite. */
const urls = import.meta.glob('../assets/slime/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>

export const SLIME_ART = 64
/** Ground point under the slime in the art (bottom centre of the body). */
export const SLIME_PIVOT = { x: 33, y: 53 } as const
/** One art pixel is half a room pixel, so the 64 px slime stands 32 room pixels tall. */
export const SLIME_ROOM_SCALE = 0.5

const images = new Map<string, HTMLImageElement>()

function image(part: string, onLoad?: () => void): HTMLImageElement | undefined {
  let img = images.get(part)
  if (!img) {
    const url = urls[`../assets/slime/${part}.png`]
    if (!url) return undefined
    img = new Image()
    img.decoding = 'async'
    images.set(part, img)
    img.src = url
  }
  if (img.complete && img.naturalWidth > 0) return img
  if (onLoad) img.addEventListener('load', onLoad, { once: true })
  return undefined
}

/** Starts loading every part so frame and mood changes never show a gap. */
export function preloadSlime(onLoad: () => void): void {
  for (const p of allSlimeParts()) image(p, onLoad)
}

/** Loads the parts of one look, then resolves. */
export function loadSlimeParts(parts: readonly string[]): Promise<void> {
  const one = (p: string) =>
    new Promise<void>((resolve) => {
      if (image(p, resolve)) return resolve()
      const img = images.get(p)
      if (!img) return resolve() // unknown part
      img.addEventListener('error', () => resolve(), { once: true })
    })
  return Promise.all(parts.map(one)).then(() => undefined)
}

const stack = document.createElement('canvas')
stack.width = SLIME_ART
stack.height = SLIME_ART

/**
 * Stacks a look's layers on a 64x64 canvas (mirrored when the look says so) and returns it.
 * Parts that have not loaded yet are skipped. The canvas is reused: draw it right away.
 */
export function composeSlime(look: SlimeLook, onLoad?: () => void): HTMLCanvasElement {
  const ctx = stack.getContext('2d')!
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, SLIME_ART, SLIME_ART)
  ctx.imageSmoothingEnabled = false
  if (look.mirror) ctx.setTransform(-1, 0, 0, 1, SLIME_ART, 0)
  for (const part of look.layers) {
    const img = image(part, onLoad)
    if (img) ctx.drawImage(img, 0, 0)
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  return stack
}
