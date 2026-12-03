import { useCallback, useEffect, useRef, useState } from 'react'
import { AUTH_MESSAGES, currentUser, signOut as signOutOf, startSignIn, watchUser } from '../cloud/auth'
import type { AuthClientLike, CloudUser } from '../cloud/auth'
import { loadClient } from '../cloud/client'
import type { CloudClient } from '../cloud/client'
import { deleteSave, insertSave, pullSave, updateSave } from '../cloud/saves'
import type { SavesClient, SavesDeleteClient, SavesUpdateClient } from '../cloud/saves'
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
  /** Deletes the user's row. Optional: without it the delete button is not offered. */
  deleteSaves?: SavesDeleteClient
  /** Signs the user out; resolves false on failure. Optional so tests and guests can leave it out. */
  signOut?: () => Promise<boolean>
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

export type LogoutPick = 'keep' | 'clear'

/**
 * True when signing out would leave the device with progress the cloud does not have. Before the
 * player's first choice there is no baseline, so any played progress counts; an untouched new game does not.
 */
export function hasUnsyncedChange(local: SaveData, baseline: { updatedAt: string; save: SaveData } | null): boolean {
  return !savesEqual(local, baseline ? baseline.save : defaultSave())
}

export interface LogoutDeps {
  /** Signs out. Resolves false when that failed (the player is still signed in). */
  signOut: () => Promise<boolean>
  /** Cancels pending and late uploads, so nothing is sent for the account that just left. */
  stopSync: () => void
  replaceSave: (save: SaveData) => void
  /** Removes the remembered user id. */
  forgetUserId: () => void
  /** The store's latest save, read when the player answers and again after sign-out. */
  getLocal: () => SaveData
  /** The last known online save, or null before the first choice. */
  baseline: () => { updatedAt: string; save: SaveData } | null
  /** True when the player has already seen the "not saved online" warning. */
  warned: boolean
}

/** `done`: signed out. `failed`: still signed in. `warn`: nothing happened; ask again with the warning. */
export type LogoutResult = 'done' | 'failed' | 'warn'

/**
 * Signs out, then carries out the player's answer. `keep` leaves the save and the remembered user id,
 * so the next account is asked before anything uploads (R16). `clear` resets this device to a new game
 * and forgets the user id. Sign-out comes first and uploads stop before the reset, so the new game is
 * never sent over the account's online save. `clear` re-checks the save at the moment of clearing: if
 * it holds unsynced progress the player was not warned about, nothing happens and `warn` is returned;
 * if the save changed during sign-out, it is kept instead of wiped. Never throws.
 */
export async function runLogout(deps: LogoutDeps, pick: LogoutPick): Promise<LogoutResult> {
  const before = deps.getLocal()
  if (pick === 'clear' && !deps.warned && hasUnsyncedChange(before, deps.baseline())) return 'warn'
  let signedOut = false
  try {
    signedOut = await deps.signOut()
  } catch {
    signedOut = false
  }
  if (!signedOut) return 'failed'
  deps.stopSync()
  if (pick === 'clear' && savesEqual(deps.getLocal(), before)) {
    deps.forgetUserId()
    deps.replaceSave(defaultSave())
  }
  return 'done'
}

export interface DeleteDeps {
  userId: string
  saves: SavesDeleteClient
  /** Signs out. Resolves false when that failed (the player is still signed in). */
  signOut: () => Promise<boolean>
  /** Cancels pending and late uploads, so nothing is sent for the account after its row is gone. */
  stopSync: () => void
  /** False once the user changed or the component unmounted. Checked after the await. */
  isCurrent: () => boolean
}

/**
 * `done`: row deleted and signed out. `offline` / `error`: nothing was deleted, still signed in.
 * `signout-failed`: row deleted but still signed in; uploads are stopped. `stale`: the user changed
 * while deleting, so nobody is signed out.
 */
export type DeleteOutcome = 'done' | 'offline' | 'error' | 'signout-failed' | 'stale'

/**
 * Deletes the user's cloud row, then stops uploads, then signs out (R17). A failed delete signs
 * nobody out. The device save is never touched. Never throws.
 */
export async function runDeleteCloud(deps: DeleteDeps): Promise<DeleteOutcome> {
  const result = await deleteSave(deps.saves, deps.userId)
  if (!deps.isCurrent()) return 'stale'
  if (result.kind !== 'ok') return result.kind
  deps.stopSync()
  let signedOut = false
  try {
    signedOut = await deps.signOut()
  } catch {
    signedOut = false
  }
  return signedOut ? 'done' : 'signout-failed'
}

const DELETE_MESSAGES: Record<DeleteOutcome, string | null> = {
  done: 'Your online save was deleted. Your progress on this device was kept.',
  offline: 'You are offline. Nothing was deleted.',
  error: 'Something went wrong. Nothing was deleted.',
  'signout-failed': 'Your online save was deleted, but we could not sign you out. Uploads are stopped.',
  stale: null,
}

export interface CloudAccount {
  cloud: CloudInput
  email: string | null
  /** One-off line for the account panel after a sign-in or sign-out attempt. */
  message: string | null
  signIn: (email: string) => void
  /** Resolves false when sign-out failed. */
  signOut: () => Promise<boolean>
}

/** The structural slice of the loaded client that auth.ts needs. client.ts types it narrower, so cast here. */
function authOf(client: CloudClient): AuthClientLike {
  return (client.supabase as unknown as { auth: AuthClientLike }).auth
}

/**
 * The delete slice of a saves client, or undefined when it has none. Checked at run time because
 * the wrapper in src/cloud/client.ts decides whether it offers `deleteRow`.
 */
export function deleteClientOf(saves: object | null): SavesDeleteClient | undefined {
  return saves && typeof (saves as Partial<SavesDeleteClient>).deleteRow === 'function'
    ? (saves as SavesDeleteClient)
    : undefined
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

  const signOut = async (): Promise<boolean> => {
    if (!client) return false
    setMessage(null)
    const result = await signOutOf(authOf(client))
    if (alive.current && !result.ok) setMessage(result.message)
    return result.ok
  }

  const cloud: CloudInput = {
    config,
    userId: user?.id ?? null,
    saves: client?.saves ?? null,
    deleteSaves: deleteClientOf(client?.saves ?? null),
    signOut,
  }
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

function forgetLastUser() {
  try {
    window.localStorage.removeItem(LAST_USER_KEY)
  } catch {
    // Storage blocked: nothing to forget.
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
  /** Set while the player is answering the logout question; `unsynced` adds a warning. */
  logoutAsk: { unsynced: boolean } | null
  /** Opens the logout question. Nothing is signed out or cleared yet. */
  requestLogout: () => void
  cancelLogout: () => void
  /** Signs out and keeps or clears this device's progress. */
  finishLogout: (pick: LogoutPick) => void
  /** True when deletion is available (signed in and the delete client exists). */
  canDelete: boolean
  /** True while the player is asked to confirm deleting the cloud save. */
  deleteAsk: boolean
  /** Result of the last delete attempt, or null. Survives sign-out so the player sees it. */
  deleteMessage: string | null
  requestDelete: () => void
  /** Drops the delete message, e.g. when a new sign-in starts. */
  clearDeleteMessage: () => void
  cancelDelete: () => void
  /** Deletes the cloud save row, then signs out. The device save stays. */
  confirmDelete: () => void
}

/** Cloud save status for the app. With no config it returns `off` and does nothing. */
export function useCloud(store: GameStore, cloud: CloudInput): CloudState {
  const [flow, setFlow] = useState<SyncStatus>('checking')
  const [choice, setChoice] = useState<CloudChoice | null>(null)
  const [round, setRound] = useState(0)
  const [logoutAsk, setLogoutAsk] = useState<{ unsynced: boolean } | null>(null)
  const loggingOut = useRef(false)
  const [deleteAsk, setDeleteAsk] = useState(false)
  const [deleteMessage, setDeleteMessage] = useState<string | null>(null)
  /** Set after the row was deleted but sign-out failed: no upload may recreate it. */
  const [halted, setHalted] = useState(false)
  const deleting = useRef(false)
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
    if (!config || !userId || !saves || waiting || halted) return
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
          recheck: () => {
            // A conflict caused by our own delete must not restart the flow and re-insert the row.
            if (!deleting.current) setRound((r) => r + 1)
          },
        }),
      )
    }, UPLOAD_DELAY_MS)
    return () => clearTimeout(timer)
  }, [config, userId, saves, waiting, halted, game, getLatest, flow])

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

  const requestLogout = useCallback(() => {
    // Read the latest save, so a payout not yet rendered counts as a change.
    setLogoutAsk({ unsynced: hasUnsyncedChange(getLatest(), baseline.current) })
  }, [getLatest])

  const cancelLogout = useCallback(() => setLogoutAsk(null), [])

  const finishLogout = useCallback(
    (pick: LogoutPick) => {
      if (!cloud.signOut || loggingOut.current) return
      loggingOut.current = true
      void runLogout(
        {
          signOut: cloud.signOut,
          stopSync: () => {
            session.current++
            baseline.current = null
          },
          replaceSave: (save) => dispatch({ type: 'replaceSave', save }),
          forgetUserId: forgetLastUser,
          getLocal: getLatest,
          baseline: () => baseline.current,
          warned: logoutAsk?.unsynced ?? false,
        },
        pick,
      ).then((result) => {
        if (result === 'warn') setLogoutAsk({ unsynced: true })
        else if (result === 'done') {
          setChoice(null)
          setLogoutAsk(null)
        }
      }).finally(() => {
        loggingOut.current = false
      })
    },
    [cloud.signOut, dispatch, getLatest, logoutAsk],
  )

  // The session ended some other way (another tab, token expiry): drop any open question.
  useEffect(() => {
    if (!userId) setLogoutAsk(null)
    if (!userId) setDeleteAsk(false)
    setHalted(false)
  }, [userId])

  const deleteSaves = cloud.deleteSaves
  const signedInNow = !!config && !!userId && !!saves
  const canDelete = signedInNow && !!deleteSaves && !!cloud.signOut

  // A delete message belongs to the account that was deleted. Signing in as anyone drops it; signing out keeps it.
  useEffect(() => {
    if (userId) setDeleteMessage(null)
  }, [userId])

  const requestDelete = useCallback(() => {
    setDeleteMessage(null)
    setDeleteAsk(true)
  }, [])
  const clearDeleteMessage = useCallback(() => setDeleteMessage(null), [])
  const cancelDelete = useCallback(() => setDeleteAsk(false), [])

  const confirmDelete = useCallback(() => {
    if (!userId || !deleteSaves || !cloud.signOut || deleting.current) return
    deleting.current = true
    setHalted(true) // no new upload may start while the row is being deleted
    const token = session.current
    void runDeleteCloud({
      userId,
      saves: deleteSaves,
      signOut: cloud.signOut,
      stopSync: () => {
        session.current++
        baseline.current = null
      },
      isCurrent: () => session.current === token,
    })
      .then((outcome) => {
        if (outcome === 'stale') return
        setDeleteMessage(DELETE_MESSAGES[outcome])
        if (outcome === 'offline' || outcome === 'error') setHalted(false) // nothing was deleted: sync as before
        if (outcome === 'done' || outcome === 'signout-failed') {
          setDeleteAsk(false)
          setChoice(null)
          setLogoutAsk(null)
        } else setDeleteAsk(false)
      })
      .finally(() => {
        deleting.current = false
      })
  }, [userId, deleteSaves, cloud.signOut])

  const status: SyncStatus = !config ? 'off' : !userId || !saves ? 'signed-out' : flow
  const signedIn = signedInNow
  return {
    status,
    userId: config ? userId : null,
    choice: signedIn ? choice : null,
    choose,
    logoutAsk: signedIn ? logoutAsk : null,
    requestLogout,
    cancelLogout,
    finishLogout,
    canDelete,
    deleteAsk: signedIn ? deleteAsk : false,
    deleteMessage,
    requestDelete,
    clearDeleteMessage,
    cancelDelete,
    confirmDelete,
  }
}

