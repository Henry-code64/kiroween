import { ROOM_SIZE, SPRITES, addonsOn, footprint, roomDef, spriteKey } from './room'
import type { Placement } from './room'

/**
 * Turns the room state into an ordered list of sprites to draw on a fixed logical canvas
 * (ROOM_VIEW), one canvas pixel per art pixel. Cozy Interiors art at its large size: 2:1 isometric
 * tiles of 28x14 px. The canvas code in src/room scales this view up by whole numbers.
 * Pure: no DOM.
 */
export const TILE_W = 28
export const TILE_H = 14
/** Height of the tall back walls and the low front walls, in room pixels. */
export const WALL_H = 56
export const LOW_WALL_H = 6
/** Logical size of the room view. */
export const ROOM_VIEW = { w: 256, h: 192 } as const
/** Screen position of grid point (0, 0): the back corner of the floor. */
export const ORIGIN = { x: ROOM_VIEW.w / 2, y: 8 + WALL_H } as const

export function toScreen(gx: number, gy: number, z = 0): [number, number] {
  return [ORIGIN.x + ((gx - gy) * TILE_W) / 2, ORIGIN.y + ((gx + gy) * TILE_H) / 2 - z]
}

/** Inverse of toScreen on the floor (z = 0). */
export function toGrid(sx: number, sy: number): [number, number] {
  const a = (sx - ORIGIN.x) / (TILE_W / 2)
  const b = (sy - ORIGIN.y) / (TILE_H / 2)
  return [(a + b) / 2, (b - a) / 2]
}

/** Draw layers, bottom to top (the floor and walls are drawn around these by the renderer). */
const LAYER = { rug: 0, shadow: 1, object: 2 } as const

export interface DrawOp {
  /** Sprite key (cozySprites.json), plus "_shadow" for shadows. */
  sprite: string
  /** Top-left corner and size on the logical canvas, whole pixels. */
  x: number
  y: number
  w: number
  h: number
  /** The placed item this sprite shows, for selection. Shadows have none. */
  itemId?: string
  layer: number
  depth: number
}

/** Far corner x + w + y + h: furniture further back draws first. */
function itemDepth(p: Placement): number {
  const [w, h] = footprint(p.id, p.rot)
  return p.x + w + p.y + h
}

function itemOps(p: Placement, all: readonly Placement[]): DrawOp[] {
  const def = roomDef(p.id)
  const key = spriteKey(p.id, p.rot)
  if (!def || !key || !SPRITES[key]) return []
  const info = SPRITES[key]
  const [w, h] = footprint(p.id, p.rot)
  let z = 0
  let depth = itemDepth(p)
  let layer: number = LAYER.object
  if (def.kind === 'rug') layer = LAYER.rug
  if (def.kind === 'addon') {
    const host = all.find((q) => addonsOn(all, q).some((a) => a.id === p.id))
    z = host ? (roomDef(host.id)?.surfacePx ?? 0) : 0
    depth = (host ? itemDepth(host) : depth) + 0.01 + (p.x + p.y) * 0.001
  }
  // The pivot is the ground centre of the piece: put it on the centre of its footprint.
  const [sx, sy] = toScreen(p.x + w / 2, p.y + h / 2, z)
  const x = Math.round(sx - info.pivot[0])
  const y = Math.round(sy - info.pivot[1])
  const [iw, ih] = info.size
  const ops: DrawOp[] = [{ sprite: key, x, y, w: iw, h: ih, itemId: p.id, layer, depth }]
  if (def.kind !== 'rug') ops.push({ sprite: `${key}_shadow`, x, y, w: iw, h: ih, layer: def.kind === 'addon' ? layer : LAYER.shadow, depth: depth - 0.001 })
  return ops
}

/** Every placed sprite of the room in draw order. */
export function roomDrawList(state: { placedItems: readonly Placement[] }): DrawOp[] {
  const ops = state.placedItems.flatMap((p) => itemOps(p, state.placedItems))
  return ops
    .map((o, i) => ({ o, i }))
    .sort((a, b) => a.o.layer - b.o.layer || a.o.depth - b.o.depth || a.i - b.i)
    .map(({ o }) => o)
}

export { ROOM_SIZE }
