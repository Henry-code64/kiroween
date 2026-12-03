import { defaultSave, readSave } from './save'
import type { SaveData } from './save'

export interface SignInState {
  /** The signed-in user's cloud data, or null if they have no cloud save yet. */
  cloud: unknown
  local: SaveData
  userId: string
  /** Account the browser save belongs to; null for a guest save. */
  owner: string | null
  /** True when the browser save has changes that never reached the cloud. */
  unsynced: boolean
}

/**
 * Which save a signed-in player continues with, and whether to upload it. Null means the cloud
 * save cannot be read (for example written by a newer app), so nothing may be overwritten.
 */
export function pickSave({ cloud, local, userId, owner, unsynced }: SignInState): { save: SaveData; upload: boolean } | null {
  // Another account's progress must never be copied into this one.
  if (cloud === null) return { save: owner === null || owner === userId ? local : defaultSave(), upload: true }
  const save = readSave(JSON.stringify(cloud))
  if (!save) return null
  // shortcut: last write wins across devices; compare timestamps if players lose progress.
  return owner === userId && unsynced ? { save: local, upload: true } : { save, upload: false }
}
