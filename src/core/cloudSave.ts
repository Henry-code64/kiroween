import { defaultSave, readSave } from './save'
import type { SaveData } from './save'

/** Largest save text the cloud accepts, matching the database size check. */
const MAX_BYTES = 65536

export type SyncStatus = 'off' | 'signed-out' | 'checking' | 'synced' | 'offline' | 'error' | 'invalid' | 'conflict' | 'ask-owner'

/** A save from the cloud, or the reason there is none. `ok` data is already validated. */
export type CloudPull = { kind: 'ok'; save: SaveData } | { kind: 'none' } | { kind: 'invalid' } | { kind: 'offline' } | { kind: 'error' }

export type CloudStep =
  | { type: 'insert' }
  | { type: 'synced' }
  | { type: 'load-cloud'; save: SaveData }
  | { type: 'ask' }
  | { type: 'ask-owner' }
  | { type: 'fail'; status: 'invalid' | 'offline' | 'error' }

/** A validated save from unknown cloud data, or null. Uses the same rules as loading from the device. Never throws. */
export function parseCloudSave(data: unknown): SaveData | null {
  try {
    const text = JSON.stringify(data)
    if (typeof text !== 'string' || new TextEncoder().encode(text).length > MAX_BYTES) return null
    return readSave(text)
  } catch {
    return null
  }
}

/** A copy holding only the SaveData keys. Anything extra on the input is dropped. */
export function toCloudPayload(s: SaveData): SaveData {
  return {
    version: s.version,
    coins: s.coins,
    exp: s.exp,
    level: s.level,
    energy: s.energy,
    ownedItems: s.ownedItems.slice(),
    placedItems: s.placedItems.map((p) => ({ id: p.id, x: p.x, y: p.y, rot: p.rot })),
    petColor: s.petColor,
    wallStyle: s.wallStyle,
    floorStyle: s.floorStyle,
    wornItems: s.wornItems.slice(),
  }
}

function deepEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false
  if (Array.isArray(a) !== Array.isArray(b)) return false
  const ka = Object.keys(a)
  const kb = Object.keys(b)
  if (ka.length !== kb.length) return false
  return ka.every((k) => k in b && deepEqual((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]))
}

export function savesEqual(a: SaveData, b: SaveData): boolean {
  return deepEqual(a, b)
}

/** The sign-in decision. The hook only carries out the answer. */
export function nextCloudStep(input: { pulled: CloudPull; local: SaveData; userId: string; lastUserId: string | null }): CloudStep {
  const { pulled, local, userId, lastUserId } = input
  if (pulled.kind === 'invalid' || pulled.kind === 'offline' || pulled.kind === 'error') return { type: 'fail', status: pulled.kind }
  const untouched = savesEqual(local, defaultSave())
  if (pulled.kind === 'none') {
    return lastUserId !== null && lastUserId !== userId && !untouched ? { type: 'ask-owner' } : { type: 'insert' }
  }
  if (savesEqual(pulled.save, local)) return { type: 'synced' }
  return untouched ? { type: 'load-cloud', save: pulled.save } : { type: 'ask' }
}
