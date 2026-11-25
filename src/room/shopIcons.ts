import { useEffect, useState } from 'react'
import { roomDef, spriteKey } from '../core/room'
import { accessoryDef, slimeLayers } from '../core/slime'
import { ORIGIN, ROOM_VIEW } from '../core/roomLayout'
import { drawBackScenery } from './roomScenery'
import { loadSprite } from './roomSprites'
import { composeSlime, loadSlimeParts } from './slimeArt'

/**
 * Shop icons, 128x128, made in the browser from the room art: a framed tile with the piece at a
 * whole-number scale (pixel art stays sharp). Walls and floors show a crop of the code-drawn room.
 */
const SIZE = 128
const FRAME: string = '#8b6848' // art colours (pack wood and cream), not UI tokens
const PAPER: string = '#f3ead8'
const cache = new Map<string, Promise<string | undefined>>()

function frame(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas')
  c.width = SIZE
  c.height = SIZE
  const ctx = c.getContext('2d')!
  ctx.imageSmoothingEnabled = false
  ctx.fillStyle = FRAME
  ctx.fillRect(0, 0, SIZE, SIZE)
  ctx.fillStyle = PAPER
  ctx.fillRect(4, 4, SIZE - 8, SIZE - 8)
  return [c, ctx]
}

/** Furniture and rugs all show at this scale, so their icons keep their sizes relative to each other. */
const FURNITURE_SCALE = 2
/** Inside the 4 px frame, with 2 px to spare. */
const INNER = SIZE - 12

/** Draws `src` (a crop of it) centred in the frame at `scale`, or as large as whole numbers allow. */
function fit(ctx: CanvasRenderingContext2D, src: CanvasImageSource, sx: number, sy: number, sw: number, sh: number, scale?: number) {
  const k = scale ?? Math.max(1, Math.floor(Math.min(INNER / sw, INNER / sh)))
  const w = sw * k
  const h = sh * k
  ctx.drawImage(src, sx, sy, sw, sh, Math.round((SIZE - w) / 2), Math.round((SIZE - h) / 2), w, h)
}

/** Visible bounds of an image or canvas. */
function bounds(img: HTMLImageElement | HTMLCanvasElement): [number, number, number, number] {
  const c = document.createElement('canvas')
  c.width = img instanceof HTMLImageElement ? img.naturalWidth : img.width
  c.height = img instanceof HTMLImageElement ? img.naturalHeight : img.height
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.drawImage(img, 0, 0)
  const d = g.getImageData(0, 0, c.width, c.height).data
  let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1
  for (let y = 0; y < c.height; y++)
    for (let x = 0; x < c.width; x++)
      if (d[(y * c.width + x) * 4 + 3] > 10) {
        if (x < x0) x0 = x
        if (x > x1) x1 = x
        if (y < y0) y0 = y
        if (y > y1) y1 = y
      }
  return x1 < 0 ? [0, 0, c.width, c.height] : [x0, y0, x1 - x0 + 1, y1 - y0 + 1]
}

/** Clothes: the slime wearing the accessory, facing the player. */
async function makeAccessoryIcon(id: string): Promise<string | undefined> {
  const look = slimeLayers('happy', 'downLeft', 1, { idleMouth: 'happy', angryMouth: 'neutral' }, [id])
  await loadSlimeParts(look.layers)
  const art = document.createElement('canvas')
  art.width = 64
  art.height = 64
  art.getContext('2d')!.drawImage(composeSlime(look), 0, 0)
  const [c, ctx] = frame()
  fit(ctx, art, ...bounds(art))
  return c.toDataURL('image/png')
}

async function makeIcon(id: string): Promise<string | undefined> {
  if (accessoryDef(id)) return makeAccessoryIcon(id)
  const def = roomDef(id)
  if (!def) return undefined
  const [c, ctx] = frame()
  if (def.kind === 'wall' || def.kind === 'floor') {
    const room = document.createElement('canvas')
    room.width = ROOM_VIEW.w
    room.height = ROOM_VIEW.h
    const rctx = room.getContext('2d')!
    drawBackScenery(rctx, def.kind === 'wall' ? def.style ?? 'sage' : 'sage', def.kind === 'floor' ? def.style ?? 'oak' : 'oak')
    // Crops of at most 52 px, so they show at 2x inside the frame.
    if (def.kind === 'wall') fit(ctx, room, ORIGIN.x - 26, ORIGIN.y - 40, 52, 52) // the back corner
    else fit(ctx, room, ORIGIN.x - 24, ORIGIN.y + 32, 48, 24) // a patch of floor in the middle
    return c.toDataURL('image/png')
  }
  const key = spriteKey(id, 0)
  const img = key ? await loadSprite(key) : undefined
  if (!img) return undefined
  // Small table add-ons are scaled up to fill the icon instead.
  fit(ctx, img, ...bounds(img), def.kind === 'addon' ? undefined : FURNITURE_SCALE)
  return c.toDataURL('image/png')
}

export function shopIcon(id: string): Promise<string | undefined> {
  let p = cache.get(id)
  if (!p) {
    p = makeIcon(id)
    cache.set(id, p)
  }
  return p
}

/** The icon's data URL for an item, or undefined while it is made. */
export function useShopIcon(id: string): string | undefined {
  const [url, setUrl] = useState<string | undefined>(undefined)
  useEffect(() => {
    let live = true
    setUrl(undefined)
    void shopIcon(id).then((u) => {
      if (live) setUrl(u)
    })
    return () => {
      live = false
    }
  }, [id])
  return url
}
