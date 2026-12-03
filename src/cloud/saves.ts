import { parseCloudSave, toCloudPayload } from '../core/cloudSave'
import type { SaveData } from '../core/save'

/** Error shape returned by the database layer. `code` is a Postgres code such as 23505. */
export interface SavesError {
  code?: string
  message?: string
  /** True when the request never reached the server. */
  network?: boolean
}

export interface SavesRow {
  data: unknown
  updated_at: string
}

export interface SavesInsert {
  user_id: string
  data: SaveData
  version: number
}

/**
 * The small slice of the database that saves.ts needs. The real client is
 * wrapped to this shape in client.ts, so tests use a fake and this file never
 * imports the Supabase package.
 */
export interface SavesClient {
  selectRow(userId: string): Promise<{ row: SavesRow | null; error: SavesError | null }>
  insertRow(row: SavesInsert): Promise<{ error: SavesError | null }>
}

/** Conditional update, kept apart from SavesClient so existing fakes keep compiling. */
export interface SavesUpdateClient {
  /**
   * Updates the user's row only where `updated_at` equals `expectedUpdatedAt`
   * (`... where user_id = $1 and updated_at = $2`). Returns the rows it changed,
   * so an empty list means nothing matched.
   */
  updateRow(
    userId: string,
    data: SaveData,
    version: number,
    expectedUpdatedAt: string,
  ): Promise<{ rows: { updated_at: string }[]; error: SavesError | null }>
}

/** Delete slice, kept apart like SavesUpdateClient so existing fakes keep compiling. */
export interface SavesDeleteClient {
  /** Deletes the user's own row (`... where user_id = $1`). Deleting a missing row is not an error. */
  deleteRow(userId: string): Promise<{ error: SavesError | null }>
}

export type DeleteResult = { kind: 'ok' } | { kind: 'offline' } | { kind: 'error' }

export type PullResult =
  | { kind: 'none' }
  | { kind: 'ok'; save: SaveData; updatedAt: string }
  | { kind: 'invalid' }
  | { kind: 'offline' }
  | { kind: 'error' }

export type InsertResult = { kind: 'ok' } | { kind: 'exists' } | { kind: 'offline' } | { kind: 'error' }

export type UpdateResult =
  | { kind: 'ok'; updatedAt: string }
  | { kind: 'conflict' }
  | { kind: 'offline' }
  | { kind: 'error' }

const UNIQUE_VIOLATION = '23505'

function isNetwork(e: SavesError): boolean {
  return e.network === true
}

/** Reads the user's row. Data is validated before it is returned. Never throws. */
export async function pullSave(client: SavesClient, userId: string): Promise<PullResult> {
  try {
    const { row, error } = await client.selectRow(userId)
    if (error) return isNetwork(error) ? { kind: 'offline' } : { kind: 'error' }
    if (!row) return { kind: 'none' }
    const save = parseCloudSave(row.data)
    if (!save || typeof row.updated_at !== 'string') return { kind: 'invalid' }
    return { kind: 'ok', save, updatedAt: row.updated_at }
  } catch {
    return { kind: 'offline' }
  }
}

/** Inserts one row built from toCloudPayload. A row that already exists gives `exists`. Never throws. */
export async function insertSave(client: SavesClient, userId: string, save: SaveData): Promise<InsertResult> {
  try {
    const payload = toCloudPayload(save)
    const { error } = await client.insertRow({ user_id: userId, data: payload, version: payload.version })
    if (!error) return { kind: 'ok' }
    if (error.code === UNIQUE_VIOLATION) return { kind: 'exists' }
    return isNetwork(error) ? { kind: 'offline' } : { kind: 'error' }
  } catch {
    return { kind: 'offline' }
  }
}

/**
 * Updates the row only if `updated_at` still equals `updatedAt` (the value from the last pull
 * or update). If it changed, or the row is gone, nothing is written and the result is `conflict`.
 * Never throws.
 */
export async function updateSave(
  client: SavesUpdateClient,
  userId: string,
  save: SaveData,
  updatedAt: string,
): Promise<UpdateResult> {
  try {
    const payload = toCloudPayload(save)
    const { rows, error } = await client.updateRow(userId, payload, payload.version, updatedAt)
    if (error) return isNetwork(error) ? { kind: 'offline' } : { kind: 'error' }
    const next = rows[0]
    if (!next || typeof next.updated_at !== 'string') return { kind: 'conflict' }
    return { kind: 'ok', updatedAt: next.updated_at }
  } catch {
    return { kind: 'offline' }
  }
}

/** Deletes the user's cloud save row. A row that is already gone counts as ok. Never throws. */
export async function deleteSave(client: SavesDeleteClient, userId: string): Promise<DeleteResult> {
  try {
    const { error } = await client.deleteRow(userId)
    if (!error) return { kind: 'ok' }
    return isNetwork(error) ? { kind: 'offline' } : { kind: 'error' }
  } catch {
    return { kind: 'offline' }
  }
}
