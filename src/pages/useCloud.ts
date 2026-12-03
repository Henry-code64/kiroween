import { useEffect, useRef, useState } from 'react'
import { AUTH_MESSAGES, currentUser, signOut as signOutOf, startSignIn, watchUser } from '../cloud/auth'
import type { AuthClientLike, CloudUser } from '../cloud/auth'
import { loadClient } from '../cloud/client'
import type { CloudClient } from '../cloud/client'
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
  /** The signed-in user, or null. */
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

export interface CloudAccount {
  cloud: CloudInput
  email: string | null
  /** One-off line for the account panel after a sign-in or sign-out attempt. */
  message: string | null
  signIn: (email: string) => void
  signOut: () => void
}

/** The structural slice of the loaded client that auth.ts needs. client.ts types it narrower, so cast here. */
function authOf(client: CloudClient): AuthClientLike {
  return (client.supabase as unknown as { auth: AuthClientLike }).auth
}

/**
 * Loads the Supabase client (only when configured) and follows the signed-in user. Exposes the
 * user id and email, nothing else. Never throws.
 */
export function useCloudAccount(config: CloudConfig | null): CloudAccount {
  const [client, setClient] = useState<CloudClient | null>(null)
  const [user, setUser] = useState<CloudUser | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const alive = useRef(true)

  useEffect(() => {
    alive.current = true
    if (!config) return
    // Local to this run: a cleaned-up run (StrictMode, config change) must ignore its late results.
    let cancelled = false
    let stop = () => {}
    void (async () => {
      const loaded = await loadClient(config)
      if (cancelled || !loaded) return
      setClient(loaded)
      const auth = authOf(loaded)
      stop = watchUser(auth, (u) => {
        if (!cancelled) setUser(u)
      })
      const existing = await currentUser(auth)
      if (cancelled) stop()
      else setUser((u) => u ?? existing)
    })()
    return () => {
      cancelled = true
      alive.current = false
      stop()
    }
  }, [config])

  // A one-off message belongs to one sign-in attempt; drop it when the user changes.
  const userId = user?.id ?? null
  useEffect(() => {
    setMessage(null)
  }, [userId])

  const signIn = (email: string) => {
    if (!client) {
      setMessage(AUTH_MESSAGES.error)
      return
    }
    setMessage(null)
    void startSignIn(authOf(client), email, window.location.origin).then((result) => {
      if (!alive.current) return
      setMessage(result.ok ? 'Check your email for the sign-in link.' : result.message)
    })
  }

  const signOut = () => {
    if (!client) return
    setMessage(null)
    void signOutOf(authOf(client)).then((result) => {
      if (alive.current && !result.ok) setMessage(result.message)
    })
  }

  const cloud: CloudInput = { config, userId: user?.id ?? null, saves: client?.saves ?? null }
  return { cloud, email: user?.email ?? null, message, signIn, signOut }
}

/** Browser connectivity, kept current from the `online` and `offline` events. */
export function useOnline(): boolean {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine))
  useEffect(() => {
    const up = () => setOnline(true)
    const down = () => setOnline(false)
    window.addEventListener('online', up)
    window.addEventListener('offline', down)
    return () => {
      window.removeEventListener('online', up)
      window.removeEventListener('offline', down)
    }
  }, [])
  return online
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
