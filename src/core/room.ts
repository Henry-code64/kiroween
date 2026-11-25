import roomItems from '../data/roomItems.json'
import cozySprites from '../data/cozySprites.json'

/**
 * The room is a fixed ROOM_SIZE x ROOM_SIZE grid of floor tiles. Everything placed in it snaps to
 * whole tiles: furniture and rugs cover a rectangle of cells, and table add-ons sit on one cell of
 * a table top. Pure: no DOM, no clock.
 */
export const ROOM_SIZE = 8

/** Facing, a quarter turn per step: 0 = SE, 1 = SW, 2 = NW, 3 = NE (Cozy Interiors facings). */
export type Rot = 0 | 1 | 2 | 3
export const FACINGS = ['se', 'sw', 'nw', 'ne'] as const

export type RoomKind = 'wall' | 'floor' | 'rug' | 'furniture' | 'addon'

/** One placed item. `x`, `y` are the first cell of its footprint. */
export interface Placement {
  id: string
  x: number
  y: number
  rot: Rot
}

export interface RoomDef {
  kind: RoomKind
  /** Cozy Interiors sprite base name, e.g. "sofa_1_sage" (facing is added per placement). */
  sprite?: string
  /** Cells covered when facing SE, [along x, along y]. Defaults to [1, 1]. */
  footprint?: number[]
  /** Table top height in room pixels. Add-ons can only sit on furniture that has one. */
  surfacePx?: number
  /** Wall or floor style, drawn in code (the pack has no walls or floors). */
  style?: string
}

export interface SpriteInfo {
  size: number[]
  /** Ground centre of the piece, from the top-left of the image. */
  pivot: number[]
}

export const ROOM_DEFS: Readonly<Record<string, RoomDef>> = roomItems as Record<string, RoomDef>
export const SPRITES: Readonly<Record<string, SpriteInfo>> = cozySprites

export function roomDef(id: string): RoomDef | undefined {
  return Object.prototype.hasOwnProperty.call(ROOM_DEFS, id) ? ROOM_DEFS[id] : undefined
}

/** Sprite key for an item at a facing, e.g. "sofa_1_sage_sw". */
export function spriteKey(id: string, rot: Rot): string | undefined {
  const s = roomDef(id)?.sprite
  return s ? `${s}_${FACINGS[rot]}` : undefined
}

/** Walls and floors are styles for the whole room; everything else is placed on the grid. */
export function isPlaceable(id: string): boolean {
  const k = roomDef(id)?.kind
  return k === 'rug' || k === 'furniture' || k === 'addon'
}

const isRot = (r: unknown): r is Rot => r === 0 || r === 1 || r === 2 || r === 3
/** A quarter turn counterclockwise seen from above: SE -> NE -> NW -> SW -> SE. */
const ccwRot = (r: Rot): Rot => ((r + 3) % 4) as Rot

/** Footprint in cells [along x, along y]. Odd facings swap the two sides. */
export function footprint(id: string, rot: Rot): [number, number] {
  const def = roomDef(id)
  if (!def || def.kind === 'addon') return [1, 1]
  const a = def.footprint?.[0] ?? 1
  const b = def.footprint?.[1] ?? 1
  return rot % 2 === 1 ? [b, a] : [a, b]
}

export type Cell = readonly [number, number]

/** Cells covered on the floor. */
export function cellsOf(p: Placement): Cell[] {
  if (!roomDef(p.id)) return []
  const [w, h] = footprint(p.id, p.rot)
  const out: Cell[] = []
  for (let dx = 0; dx < w; dx++) for (let dy = 0; dy < h; dy++) out.push([p.x + dx, p.y + dy])
  return out
}

const sameCell = (a: Cell, b: Cell) => a[0] === b[0] && a[1] === b[1]
const inRoom = ([x, y]: Cell) => x >= 0 && y >= 0 && x < ROOM_SIZE && y < ROOM_SIZE

/** The furniture with a table top under this cell, if any. */
export function surfaceAt(placements: readonly Placement[], cell: Cell): Placement | undefined {
  return placements.find(
    (p) => roomDef(p.id)?.kind === 'furniture' && roomDef(p.id)?.surfacePx !== undefined && cellsOf(p).some((c) => sameCell(c, cell)),
  )
}

export type PlaceProblem = 'unknown' | 'outside' | 'blocked' | 'no-surface'

/**
 * Why `p` cannot go where it is, or null when it can. `others` are the other placed items
 * (an entry with the same id as `p` is ignored).
 */
export function checkPlacement(others: readonly Placement[], p: Placement): PlaceProblem | null {
  const def = roomDef(p.id)
  if (!def || !isPlaceable(p.id)) return 'unknown'
  if (!Number.isInteger(p.x) || !Number.isInteger(p.y) || !isRot(p.rot)) return 'outside'
  const rest = others.filter((o) => o.id !== p.id)
  const mine = cellsOf(p)
  if (!mine.every(inRoom)) return 'outside'
  const overlaps = (kind: RoomKind) =>
    rest.some((o) => roomDef(o.id)?.kind === kind && cellsOf(o).some((c) => mine.some((m) => sameCell(c, m))))
  if (def.kind === 'addon') {
    if (!surfaceAt(rest, mine[0])) return 'no-surface'
    return overlaps('addon') ? 'blocked' : null
  }
  return overlaps(def.kind) ? 'blocked' : null
}

/** Add-ons standing on the given furniture. */
export function addonsOn(placements: readonly Placement[], host: Placement): Placement[] {
  if (roomDef(host.id)?.kind !== 'furniture') return []
  const cells = cellsOf(host)
  return placements.filter((p) => roomDef(p.id)?.kind === 'addon' && cells.some((c) => sameCell(c, [p.x, p.y])))
}

const replace = (list: readonly Placement[], changed: readonly Placement[]) => {
  const byId = new Map(changed.map((c) => [c.id, c]))
  return list.map((p) => byId.get(p.id) ?? p)
}

type Change = { placements: Placement[]; problem: null } | { placements: null; problem: PlaceProblem }

/** Apply a move/turn of one item, carrying the add-ons on furniture. */
function change(placements: readonly Placement[], id: string, next: (p: Placement) => Placement, carry: (a: Placement, host: Placement) => Placement): Change {
  const p = placements.find((q) => q.id === id)
  if (!p) return { placements: null, problem: 'unknown' }
  const moved = next(p)
  const riders = addonsOn(placements, p)
  const others = placements.filter((q) => q.id !== id && !riders.some((r) => r.id === q.id))
  const problem = checkPlacement(others, moved)
  if (problem !== null) return { placements: null, problem }
  return { placements: replace(placements, [moved, ...riders.map((a) => carry(a, p))]), problem: null }
}

const moveChange = (placements: readonly Placement[], id: string, dx: number, dy: number) =>
  change(placements, id, (p) => ({ ...p, x: p.x + dx, y: p.y + dy }), (a) => ({ ...a, x: a.x + dx, y: a.y + dy }))

// A quarter turn keeps the first cell; a long piece swaps its sides around it. Add-ons keep their
// spot on the table top (their offset is mirrored across the diagonal, like the footprint).
const rotateChange = (placements: readonly Placement[], id: string) =>
  change(
    placements,
    id,
    (p) => ({ ...p, rot: ccwRot(p.rot) }),
    (a, host) => ({ ...a, rot: ccwRot(a.rot), x: host.x + (a.y - host.y), y: host.y + (a.x - host.x) }),
  )

/** Why moving an item by (dx, dy) tiles is refused, or null when it is allowed. */
export function moveProblem(placements: readonly Placement[], id: string, dx: number, dy: number): PlaceProblem | null {
  return moveChange(placements, id, dx, dy).problem
}

/** Why turning an item is refused, or null when it is allowed. */
export function rotateProblem(placements: readonly Placement[], id: string): PlaceProblem | null {
  return rotateChange(placements, id).problem
}

/** Moves an item by whole tiles. Null when refused. */
export function moveItem(placements: readonly Placement[], id: string, dx: number, dy: number): Placement[] | null {
  return moveChange(placements, id, dx, dy).placements
}

/** Moves an item so its first cell is (x, y). */
export function moveItemTo(placements: readonly Placement[], id: string, x: number, y: number): Placement[] | null {
  const p = placements.find((q) => q.id === id)
  return p ? moveItem(placements, id, x - p.x, y - p.y) : null
}

/** Turns an item a quarter turn counterclockwise. Null when refused (no room to turn). */
export function rotateItem(placements: readonly Placement[], id: string): Placement[] | null {
  return rotateChange(placements, id).placements
}

/** Takes an item out of the room. Add-ons on furniture come off with it. */
export function removeItem(placements: readonly Placement[], id: string): Placement[] {
  const p = placements.find((q) => q.id === id)
  if (!p) return placements.slice()
  const gone = new Set([id, ...addonsOn(placements, p).map((a) => a.id)])
  return placements.filter((q) => !gone.has(q.id))
}

/** A free spot for a new item, nearest the middle of the room, or null. */
export function findSpot(placements: readonly Placement[], id: string): Placement | null {
  if (!isPlaceable(id)) return null
  const mid = (ROOM_SIZE - 1) / 2
  const cells: Cell[] = []
  for (let x = 0; x < ROOM_SIZE; x++) for (let y = 0; y < ROOM_SIZE; y++) cells.push([x, y])
  cells.sort((a, b) => Math.hypot(a[0] - mid, a[1] - mid) - Math.hypot(b[0] - mid, b[1] - mid) || a[0] - b[0] || a[1] - b[1])
  for (const [x, y] of cells) {
    const c: Placement = { id, x, y, rot: 0 }
    if (checkPlacement(placements, c) === null) return c
  }
  return null
}

/** The free floor cell nearest the middle, where the slime stands. Falls back to the middle. */
export function slimeCell(placements: readonly Placement[]): Cell {
  const taken = placements.filter((p) => roomDef(p.id)?.kind === 'furniture').flatMap(cellsOf)
  const mid = (ROOM_SIZE - 1) / 2
  let best: Cell = [Math.floor(mid), Math.ceil(mid)]
  let bestD = Infinity
  for (let x = 0; x < ROOM_SIZE; x++)
    for (let y = 0; y < ROOM_SIZE; y++) {
      if (taken.some((c) => sameCell(c, [x, y]))) continue
      const d = Math.hypot(x - mid, y - mid - 0.5)
      if (d < bestD) {
        bestD = d
        best = [x, y]
      }
    }
  return best
}
