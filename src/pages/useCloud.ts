import { useCallback, useEffect, useRef, useState } from 'react'
import { AUTH_MESSAGES, currentUser, signOut as signOutOf, startSignIn, watchUser } from '../cloud/auth'
import type { AuthClientLike, CloudUser } from '../cloud/auth'
import { loadClient } from '../cloud/client'
import type { CloudClient } from '../cloud/client'
import { insertSave, pullSave, updateSave } from '../cloud/saves'
import type { SavesClient, SavesUpdateClient } from '../cloud/saves'
import type { CloudConfig } from '../cloud/config'
import { nextCloudStep, savesEqual } from '../core/cloudSave'
import type { SyncStatus } from '../core/cloudSave'
import { defaultSave, serializeSave } from '../core/save'
import type { SaveData } from '../core/save'
import type { GameStore } from './useGame'

/** The database slice the hook needs: read, first insert, and guarded update. */
export type CloudSaves = SavesClient & SavesUpdateClient

/** What the hook needs from the cloud layer. Injected so tests and the app can pass fakes or real parts. */
export interface CloudInput {
  config: CloudConfig | null
  /** The signed-in user, or null. */
  userId: string | null
  saves: CloudSaves | null
}

/** A question for the player. Nothing is written until it is answered. */
export type CloudChoice =
  | { kind: 'conflict'; online: SaveData; updatedAt: string; otherAccount: boolean }
  | { kind: 'owner' }

/** `device` keeps this device's save, `online` takes the online save, `fresh` starts a new game. */
export type CloudPick = 'device' | 'online' | 'fresh'

/** The part of localStorage the backups need. */
export interface BackupStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

/** The save not picked is copied to this key plus a number (1, 2, ...) before anything is replaced. */
export const BACKUP_KEY = 'studySlime.save.backup.'

/** Copies a save to the first free backup key. Returns false when that fails; never throws. */
export function backupSave(storage: BackupStorage, save: SaveData): boolean {
  try {
    let n = 1
    while (storage.getItem(BACKUP_KEY + n) !== null) n++
    storage.setItem(BACKUP_KEY + n, serializeSave(save))
    return true
  } catch {
    return false
  }
}

export interface CloudDeps {
  userId: string
  /** The store's latest save, including dispatches not yet rendered. Read again after each await. */
  getLocal: () => SaveData
  lastUserId: string | null
  saves: CloudSaves
  /** False once the user changed or the component unmounted. Checked after every await. */
  isCurrent: () => boolean
  setStatus: (status: SyncStatus) => void
  replaceSave: (save: SaveData) => void
  rememberUserId: (id: string) => void
  /** Records the cloud row's `updated_at` and the save it holds, for later guarded uploads. */
  setBaseline: (updatedAt: string, save: SaveData) => void
  setChoice: (choice: CloudChoice | null) => void
  /** Starts the whole flow again (pull and decide). */
  recheck: () => void
}

/** Uploads the first copy, then reads it back to learn `updated_at`. */
async function firstUpload(deps: CloudDeps, local: SaveData): Promise<void> {
  const { userId, saves } = deps
  const result = await insertSave(saves, userId, local)
  if (!deps.isCurrent()) return
  if (result.kind === 'exists') {
    // A row appeared meanwhile; it is not overwritten (R11). Look again and let the player choose.
    deps.setStatus('conflict')
    deps.recheck()
    return
  }
  if (result.kind !== 'ok') {
    deps.setStatus(result.kind === 'offline' ? 'offline' : 'error')
    return
  }
  const back = await pullSave(saves, userId)
  if (!deps.isCurrent()) return
  if (back.kind !== 'ok') {
    deps.setStatus(back.kind === 'offline' ? 'offline' : back.kind === 'invalid' ? 'invalid' : 'error')
    return
  }
  if (!savesEqual(back.save, local)) {
    deps.setStatus('conflict')
    deps.recheck()
    return
  }
  // A change made during the upload is not lost: the debounced upload sends it against this baseline.
  deps.setBaseline(back.updatedAt, back.save)
  deps.setStatus('synced')
  deps.rememberUserId(userId)
}

/**
 * The sign-in flow: pull, decide with nextCloudStep, carry out the answer. `ask` and `ask-owner`
 * only set a status and a choice; nothing is written until the player chooses (resolveChoice).
 * Never throws.
 */
export async function runCloudStep(deps: CloudDeps): Promise<void> {
  const { userId, saves } = deps
  deps.setChoice(null)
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
      if (pulled.kind === 'ok') {
        const otherAccount = deps.lastUserId !== null && deps.lastUserId !== userId
        deps.setChoice({ kind: 'conflict', online: pulled.save, updatedAt: pulled.updatedAt, otherAccount })
      }
      deps.setStatus('conflict')
      return
    case 'ask-owner':
      deps.setChoice({ kind: 'owner' })
      deps.setStatus('ask-owner')
      return
    case 'synced':
      if (pulled.kind === 'ok') deps.setBaseline(pulled.updatedAt, pulled.save)
      deps.setStatus('synced')
      deps.rememberUserId(userId)
      return
    case 'load-cloud':
      deps.replaceSave(step.save)
      if (pulled.kind === 'ok') deps.setBaseline(pulled.updatedAt, step.save)
      deps.setStatus('synced')
      deps.rememberUserId(userId)
      return
    case 'insert':
      await firstUpload(deps, local)
      return
  }
}

export interface ResolveDeps extends CloudDeps {
  storage: BackupStorage
}

/**
 * Carries out the player's answer. The save not picked is backed up first; if that fails nothing
 * is replaced or uploaded. Reads the store's latest save, so a payout that has not rendered yet is
 * kept. Never throws.
 */
export async function resolveChoice(deps: ResolveDeps, choice: CloudChoice, pick: CloudPick): Promise<void> {
  const { userId, saves, storage } = deps
  if (choice.kind === 'conflict') {
    if (pick === 'online') {
      if (!backupSave(storage, deps.getLocal())) return deps.setStatus('error')
      deps.replaceSave(choice.online)
      deps.setBaseline(choice.updatedAt, choice.online)
      deps.setChoice(null)
      deps.setStatus('synced')
      deps.rememberUserId(userId)
    } else if (pick === 'device') {
      if (!backupSave(storage, choice.online)) return deps.setStatus('error')
      const local = deps.getLocal()
      const result = await updateSave(saves, userId, local, choice.updatedAt)
      if (!deps.isCurrent()) return
      if (result.kind === 'ok') {
        deps.setBaseline(result.updatedAt, local)
        deps.setChoice(null)
        deps.setStatus('synced')
        deps.rememberUserId(userId)
      } else {
        deps.setStatus(result.kind)
        if (result.kind === 'conflict') deps.recheck() // the online save changed again: ask again
      }
    }
    return
  }
  if (pick === 'device') {
    deps.setChoice(null)
    await firstUpload(deps, deps.getLocal())
  } else if (pick === 'fresh') {
    if (!backupSave(storage, deps.getLocal())) return deps.setStatus('error')
    const fresh = defaultSave()
    deps.replaceSave(fresh)
    deps.setChoice(null)
    await firstUpload(deps, fresh)
  }
}

export interface UploadDeps {
  userId: string
  saves: SavesUpdateClient
  getLocal: () => SaveData
  /** The last known cloud state, or null before the player's first choice. */
  baseline: () => { updatedAt: string; save: SaveData } | null
  isCurrent: () => boolean
  setStatus: (status: SyncStatus) => void
  setBaseline: (updatedAt: string, save: SaveData) => void
  recheck: () => void
}

/**
 * Uploads the latest save if it differs from the last uploaded one. The update only succeeds while
 * `updated_at` still matches, so a newer save from another device is never overwritten. Never throws.
 */
export async function uploadChange(deps: UploadDeps): Promise<void> {
  const base = deps.baseline()
  if (!base) return
  const local = deps.getLocal()
  if (savesEqual(local, base.save)) return
  const result = await updateSave(deps.saves, deps.userId, local, base.updatedAt)
  if (!deps.isCurrent()) return
  if (result.kind === 'ok') {
    deps.setBaseline(result.updatedAt, local)
    deps.setStatus('synced')
  } else {
    deps.setStatus(result.kind)
    if (result.kind === 'conflict') deps.recheck()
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

/** localStorage, read lazily so blocked storage throws inside backupSave's try, not at render. */
const deviceStorage: BackupStorage = {
  getItem: (key) => window.localStorage.getItem(key),
  setItem: (key, value) => window.localStorage.setItem(key, value),
}

/** How long the save must stay unchanged before it is uploaded. */
export const UPLOAD_DELAY_MS = 2000

export interface CloudState {
  status: SyncStatus
  userId: string | null
  /** The question waiting for the player, or null. */
  choice: CloudChoice | null
  /** Answers the question. */
  choose: (pick: CloudPick) => void
}

/** Cloud save status for the app. With no config it returns `off` and does nothing. */
export function useCloud(store: GameStore, cloud: CloudInput): CloudState {
  const [flow, setFlow] = useState<SyncStatus>('checking')
  const [choice, setChoice] = useState<CloudChoice | null>(null)
  const [round, setRound] = useState(0)
  const baseline = useRef<{ updatedAt: string; save: SaveData } | null>(null)
  /** Changes whenever the user, the client or a re-check starts a new run. Old runs see it and stop. */
  const session = useRef(0)
  const uploads = useRef<Promise<void>>(Promise.resolve())
  const resolving = useRef(false)
  const { game, dispatch, getLatest } = store
  const { config, userId, saves } = cloud

  const buildDeps = (id: string, api: CloudSaves, token: number): ResolveDeps => ({
    userId: id,
    getLocal: getLatest,
    lastUserId: readLastUser(),
    saves: api,
    storage: deviceStorage,
    isCurrent: () => session.current === token,
    setStatus: setFlow,
    replaceSave: (save) => dispatch({ type: 'replaceSave', save }),
    rememberUserId: writeLastUser,
    setBaseline: (updatedAt, save) => {
      baseline.current = { updatedAt, save }
    },
    setChoice,
    recheck: () => setRound((r) => r + 1),
  })

  useEffect(() => {
    if (!config || !userId || !saves) return
    const token = ++session.current
    baseline.current = null
    void runCloudStep(buildDeps(userId, saves, token))
    return () => {
      session.current++
    }
    // buildDeps only reads refs and stable setters, so it is left out of the dependency list.
  }, [config, userId, saves, dispatch, getLatest, round])

  // Debounced upload after changes. Only after the first choice has set a baseline.
  const waiting = flow === 'checking' || flow === 'conflict' || flow === 'ask-owner' || flow === 'invalid'
  useEffect(() => {
    if (!config || !userId || !saves || waiting) return
    const base = baseline.current
    if (!base || savesEqual(game, base.save)) return
    const token = session.current
    const timer = setTimeout(() => {
      // One upload at a time, so each one starts from the updated_at the last one returned.
      uploads.current = uploads.current.then(() =>
        uploadChange({
          userId,
          saves,
          getLocal: getLatest,
          baseline: () => baseline.current,
          isCurrent: () => session.current === token,
          setStatus: setFlow,
          setBaseline: (updatedAt, save) => {
            baseline.current = { updatedAt, save }
          },
          recheck: () => setRound((r) => r + 1),
        }),
      )
    }, UPLOAD_DELAY_MS)
    return () => clearTimeout(timer)
  }, [config, userId, saves, waiting, game, getLatest, flow])

  const choose = useCallback(
    (pick: CloudPick) => {
      if (!choice || !userId || !saves || resolving.current) return
      resolving.current = true
      void resolveChoice(buildDeps(userId, saves, session.current), choice, pick).finally(() => {
        resolving.current = false
      })
    },
    // buildDeps only reads refs and stable setters, so it is left out of the dependency list.
    [choice, userId, saves, dispatch, getLatest],
  )

  const status: SyncStatus = !config ? 'off' : !userId || !saves ? 'signed-out' : flow
  return { status, userId: config ? userId : null, choice: config && userId && saves ? choice : null, choose }
}

