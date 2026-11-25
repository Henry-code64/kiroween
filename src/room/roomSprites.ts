/**
 * Cozy Interiors art (large size), bundled by Vite. Sprite keys match src/data/cozySprites.json,
 * e.g. "sofa_1_sage_se"; shadows add "_shadow".
 */
const urls = import.meta.glob('../assets/cozy/props/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>

export function spriteUrl(key: string): string | undefined {
  return urls[`../assets/cozy/props/${key}.png`]
}

const images = new Map<string, HTMLImageElement>()
const alpha = new Map<string, ImageData>()
const waiting = new Map<string, Set<() => void>>()

/** The loaded image for a sprite, or undefined while it loads. `onLoad` fires once it is ready. */
export function spriteImage(key: string, onLoad?: () => void): HTMLImageElement | undefined {
  let img = images.get(key)
  if (!img) {
    const url = spriteUrl(key)
    if (!url) return undefined
    img = new Image()
    img.decoding = 'async'
    img.addEventListener('load', () => {
      waiting.get(key)?.forEach((f) => f())
      waiting.delete(key)
    }, { once: true })
    img.src = url
    images.set(key, img)
  }
  if (img.complete && img.naturalWidth > 0) return img
  if (onLoad) {
    const set = waiting.get(key) ?? new Set()
    set.add(onLoad)
    waiting.set(key, set)
  }
  return undefined
}

/** Resolves once the sprite has loaded (or failed). */
export function loadSprite(key: string): Promise<HTMLImageElement | undefined> {
  return new Promise((resolve) => {
    const now = spriteImage(key, () => resolve(spriteImage(key)))
    if (now) resolve(now)
    else if (!spriteUrl(key)) resolve(undefined)
  })
}

/** True when the sprite pixel at (x, y) is visible. Used to pick the item under the pointer. */
export function isOpaqueAt(key: string, x: number, y: number): boolean {
  const img = images.get(key)
  if (!img || !img.complete || img.naturalWidth === 0) return false
  let data = alpha.get(key)
  if (!data) {
    const c = document.createElement('canvas')
    c.width = img.naturalWidth
    c.height = img.naturalHeight
    const ctx = c.getContext('2d', { willReadFrequently: true })
    if (!ctx) return false
    ctx.drawImage(img, 0, 0)
    data = ctx.getImageData(0, 0, c.width, c.height)
    alpha.set(key, data)
  }
  const px = Math.floor(x)
  const py = Math.floor(y)
  if (px < 0 || py < 0 || px >= data.width || py >= data.height) return false
  return data.data[(py * data.width + px) * 4 + 3] > 40
}
