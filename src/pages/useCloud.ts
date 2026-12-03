import { useEffect, useRef, useState } from 'react'
import { insertSave, pullSave } from '../cloud/saves'
import type { SavesClient } from '../cloud/saves'
import type { CloudConfig } from '../cloud/config'
import { nextCloudStep, savesEqual } from '../core/cloudSave'
import type { SyncStatus } from '../core/cloudSave'
import type { SaveData } from '../core/save'
import type { GameStore } from './useGame'

/** What the hook needs from the cloud layer. Injected so tests and the app can pass fakes or real parts. */
export interface CloudInput {
  config: CloudConfig | null
  /** The signed-in user, or null. Stays null until sign-in exists (B1, B2). */
  userId: string | null
  saves: SavesClient | null
}

export interface CloudDeps {
  userId: string
  /** The store's save right now. Read again after each await so a payout in between is not lost. */
  getLocal: () => SaveData
  lastUserId: string | null
  saves: SavesClient
  /** False once the user changed or the component unmounted. Checked after every await. */
  isCurrent: () => boolean
  setStatus: (status: SyncStatus) => void
  replaceSave: (save: SaveData) => void
  rememberUserId: (id: string) => void
}

/**
 * The sign-in flow: pull, decide with nextCloudStep, carry out the answer. `ask` and `ask-owner`
 * only set a status; nothing is written until the player chooses (B3b, B4). Never throws.
 */
export async function runCloudStep(deps: CloudDeps): Promise<void> {
  const { userId, saves } = deps
  deps.setStatus('checking')
  const pulled = await pullSave(saves, userId)
  if (!deps.isCurrent()) return
  const local = deps.getLocal()
  const step = nextCloudStep({ pulled, local, userId, lastUserId: deps.lastUserId })
  switch (step.type) {
    case 'fail':
      deps.setStatus(step.status)
      return
    case 'ask':
      deps.setStatus('conflict')
      return
    case 'ask-owner':
      deps.setStatus('ask-owner')
      return
    case 'synced':
      deps.setStatus('synced')
      deps.rememberUserId(userId)
      return
    case 'load-cloud':
      deps.replaceSave(step.save)
      deps.setStatus('synced')
      deps.rememberUserId(userId)
      return
    case 'insert': {
      const result = await insertSave(saves, userId, local)
      if (!deps.isCurrent()) return
      if (result.kind === 'ok') {
        // The save changed while uploading, so the cloud copy is already behind: do not claim synced.
        if (savesEqual(deps.getLocal(), local)) {
          deps.setStatus('synced')
          deps.rememberUserId(userId)
        } else {
          deps.setStatus('conflict')
        }
      } else {
        // `exists` means a row appeared meanwhile; it is not overwritten (R11: conflict).
        deps.setStatus(result.kind === 'offline' ? 'offline' : result.kind === 'exists' ? 'conflict' : 'error')
      }
      return
    }
  }
}

const LAST_USER_KEY = 'studySlime.cloudUser'

function readLastUser(): string | null {
  try {
    return window.localStorage.getItem(LAST_USER_KEY)
  } catch {
    return null
  }
}

function writeLastUser(id: string) {
  try {
    window.localStorage.setItem(LAST_USER_KEY, id)
  } catch {
    // Storage blocked: the id is simply not remembered.
  }
}

/** Cloud save status for the app. With no config it returns `off` and does nothing. */
export function useCloud(store: GameStore, cloud: CloudInput): { status: SyncStatus; userId: string | null } {
  const [flow, setFlow] = useState<SyncStatus>('checking')
  const gameRef = useRef(store.game)
  gameRef.current = store.game
  const { dispatch } = store
  const { config, userId, saves } = cloud

  useEffect(() => {
    if (!config || !userId || !saves) return
    let current = true
    void runCloudStep({
      userId,
      getLocal: () => gameRef.current,
      lastUserId: readLastUser(),
      saves,
      isCurrent: () => current,
      setStatus: setFlow,
      replaceSave: (save) => dispatch({ type: 'replaceSave', save }),
      rememberUserId: writeLastUser,
    })
    return () => {
      current = false
    }
  }, [config, userId, saves, dispatch])

  const status: SyncStatus = !config ? 'off' : !userId || !saves ? 'signed-out' : flow
  return { status, userId: config ? userId : null }
}
