import * as z from 'zod/mini'
import { checkPlacement, isPlaceable, roomDef } from './room'
import { accessoryDef } from './slime'
import type { Placement } from './room'
import { MAX_GRAVES, type Grave } from './graveyard'

/**
 * Versioned save, stored as JSON under one localStorage key (the storage itself lives outside
 * src/core). Loading never throws: missing, malformed or inconsistent data gives a fresh save.
 */
export const SAVE_VERSION = 4
export const SAVE_KEY = 'studySlime.save'
/** Unreadable saves are copied to this key plus a number (1, 2, ...) before a fresh save replaces them. */
export const DAMAGED_KEY = 'studySlime.save.damaged.'

export interface SaveData {
  version: typeof SAVE_VERSION
  coins: number
  exp: number
  level: number
  energy: number
  ownedItems: string[]
  placedItems: Placement[]
  petColor: string
  /** Owned wall and floor items currently used by the room. */
  wallStyle: string
  floorStyle: string
  /** Owned accessories the slime wears, at most one per slot. */
  wornItems: string[]
  /** Quit sessions shown as tombstones, newest last, at most MAX_GRAVES. Old saves have none. */
  graves?: Grave[]
}

const count = z.int().check(z.minimum(0))
const schema = z.object({
  version: z.literal(SAVE_VERSION),
  coins: count,
  exp: count,
  level: z.int().check(z.minimum(1)),
  energy: count,
  ownedItems: z.array(z.string()),
  placedItems: z.array(
    z.object({ id: z.string(), x: z.int(), y: z.int(), rot: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]) }),
  ),
  petColor: z.string(),
  wallStyle: z.string(),
  floorStyle: z.string(),
  wornItems: z.array(z.string()),
  graves: z.optional(z.array(z.object({ minutes: count, at: z.number() })).check(z.maxLength(MAX_GRAVES))),
})

/** The room a new player starts with. */
const STARTER_OWNED = ['wall-sage', 'floor-oak', 'armchair', 'floor-lamp', 'potted-fern', 'rug-sage']
const STARTER_PLACED: Placement[] = [
  { id: 'floor-lamp', x: 0, y: 0, rot: 0 },
  { id: 'armchair', x: 1, y: 0, rot: 0 },
  { id: 'potted-fern', x: 6, y: 0, rot: 0 },
  { id: 'rug-sage', x: 3, y: 3, rot: 0 },
]

export function defaultSave(): SaveData {
  return {
    version: SAVE_VERSION,
    coins: 0,
    exp: 0,
    level: 1,
    energy: 100,
    ownedItems: STARTER_OWNED.slice(),
    placedItems: STARTER_PLACED.map((p) => ({ ...p })),
    petColor: 'green',
    wallStyle: 'wall-sage',
    floorStyle: 'floor-oak',
    wornItems: [],
    graves: [],
  }
}

/** Saves from before graves have none. */
function withGraves(s: SaveData): SaveData {
  return s.graves ? s : { ...s, graves: [] }
}

/** The rules a save must keep, beyond its shape. */
export function isConsistent(s: SaveData): boolean {
  const owned = new Set(s.ownedItems)
  if (owned.size !== s.ownedItems.length) return false
  if (!owned.has(s.wallStyle) || roomDef(s.wallStyle)?.kind !== 'wall') return false
  if (!owned.has(s.floorStyle) || roomDef(s.floorStyle)?.kind !== 'floor') return false
  const slots = s.wornItems.map((id) => accessoryDef(id)?.slot)
  if (!s.wornItems.every((id) => owned.has(id)) || slots.some((slot) => slot === undefined) || new Set(slots).size !== slots.length) return false
  const ids = s.placedItems.map((p) => p.id)
  if (new Set(ids).size !== ids.length) return false
  if (!ids.every((id) => owned.has(id) && isPlaceable(id))) return false
  // Place furniture and rugs first so add-ons find their table tops.
  const order = [...s.placedItems].sort((a, b) => Number(roomDef(a.id)?.kind === 'addon') - Number(roomDef(b.id)?.kind === 'addon'))
  return order.every((p, i) => checkPlacement(order.slice(0, i), p) === null)
}

/** Versions 1 to 3 called the currency "stitches"; version 4 calls it "coins". */
function renameStitches(data: unknown): unknown {
  if (typeof data !== 'object' || data === null || !('stitches' in data)) return data
  const { stitches, ...rest } = data as Record<string, unknown>
  return { ...rest, coins: stitches }
}

const v1Progress = z.object({
  version: z.literal(1),
  coins: count,
  exp: count,
  level: z.int().check(z.minimum(1)),
  energy: count,
  petColor: z.string(),
})

/**
 * Version 1 saves held Sunny Rooms items, which no longer exist. Keep the player's progress
 * (coins, EXP, level, energy, pet colour) and give them the new starter room.
 */
export function migrateV1(data: unknown): SaveData | null {
  const v1 = v1Progress.safeParse(data)
  if (!v1.success) return null
  const { coins, exp, level, energy, petColor } = v1.data
  return { ...defaultSave(), coins, exp, level, energy, petColor }
}

/**
 * Version 2 had no accessories (the slime starts with none worn). Version 3 is version 4 with
 * the old currency name, already renamed by `renameStitches`.
 */
export function migrateV2orV3(data: unknown): SaveData | null {
  if (typeof data !== 'object' || data === null) return null
  const version = (data as { version?: unknown }).version
  if (version !== 2 && version !== 3) return null
  const parsed = schema.safeParse({ wornItems: [], ...data, version: SAVE_VERSION })
  return parsed.success && isConsistent(parsed.data) ? withGraves(parsed.data) : null
}

/** The saved game, or null when the text is malformed, inconsistent or from an unknown version. */
export function readSave(raw: string): SaveData | null {
  try {
    const data = renameStitches(JSON.parse(raw))
    const migrated = migrateV1(data) ?? migrateV2orV3(data)
    if (migrated) return migrated
    const parsed = schema.safeParse(data)
    return parsed.success && isConsistent(parsed.data) ? withGraves(parsed.data) : null
  } catch {
    return null
  }
}

export function parseSave(raw: string | null): SaveData {
  return (raw === null ? null : readSave(raw)) ?? defaultSave()
}

export function serializeSave(save: SaveData): string {
  return JSON.stringify(save)
}
