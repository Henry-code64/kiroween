import { useEffect, useRef, useState } from 'react'
import { pickSave } from '../core/cloudSave'
import { defaultSave, serializeSave } from '../core/save'
import type { SaveData } from '../core/save'
import { supabase } from './supabase'
import type { GameStore } from './useGame'

const OWNER_KEY = 'studySlime.owner'
const UNSYNCED_KEY = 'studySlime.unsynced'
const BACKUP_KEY = 'studySlime.save.guestBackup'

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key)
    else window.localStorage.setItem(key, value)
  } catch {
    // Storage blocked or full: the cloud copy still works.
  }
}

async function upload(userId: string, save: SaveData): Promise<boolean> {
  const { error } = await supabase!.from('saves').upsert({ user_id: userId, data: save, updated_at: new Date().toISOString() })
  if (!error) write(UNSYNCED_KEY, null)
  return !error
}

/** Email and password accounts, and a copy of the game in the player's own `saves` row while signed in. */
export function useCloudSave({ game, dispatch }: GameStore) {
  const [user, setUser] = useState<{ id: string; email?: string } | null>(null)
  const [error, setError] = useState('')
  const [recovering, setRecovering] = useState(false) // opened from a password reset email
  const [syncedId, setSyncedId] = useState<string | null>(null) // nothing uploads before the cloud save is read
  const latest = useRef(game)
  latest.current = game
  const lastSent = useRef('')
  const queue = useRef<Promise<boolean>>(Promise.resolve(true))

  /** Uploads run one at a time, so an older save cannot land after a newer one. */
  const send = (userId: string) => {
    queue.current = queue.current.then(async () => {
      const save = latest.current
      const ok = await upload(userId, save).catch(() => false)
      if (ok) lastSent.current = serializeSave(save)
      setError(ok ? '' : 'Could not save online')
      return ok
    })
    return queue.current
  }

  useEffect(() => {
    if (!supabase) return
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
      setUser(session ? { id: session.user.id, email: session.user.email } : null)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const userId = user?.id
  useEffect(() => {
    setSyncedId(null)
    if (!supabase || !userId) return
    let cancelled = false
    void (async () => {
      const { data, error: failed } = await supabase.from('saves').select('data').eq('user_id', userId).maybeSingle()
      if (cancelled) return
      if (failed) return setError('Could not load your online save. Reload to retry.')
      const owner = read(OWNER_KEY)
      const picked = pickSave({ cloud: data?.data ?? null, local: latest.current, userId, owner, unsynced: read(UNSYNCED_KEY) !== null })
      if (!picked) return setError('Online save is unreadable. Update the app.')
      const before = serializeSave(latest.current)
      if (owner === null && serializeSave(picked.save) !== before) write(BACKUP_KEY, before)
      write(OWNER_KEY, userId)
      latest.current = picked.save
      lastSent.current = picked.upload ? '' : serializeSave(picked.save)
      dispatch({ type: 'load', save: picked.save })
      setSyncedId(userId)
      setError('')
    })()
    return () => {
      cancelled = true
    }
  }, [userId, dispatch])

  useEffect(() => {
    if (!userId || syncedId !== userId || serializeSave(game) === lastSent.current) return
    write(UNSYNCED_KEY, '1')
    const id = window.setTimeout(() => void send(userId), 500) // batches quick edits such as dragging
    return () => window.clearTimeout(id)
  }, [game, userId, syncedId])

  // Each returns the message to show in the form, or '' when there is nothing to say.
  const signIn = async (email: string, password: string) => {
    const { error: failed } = await supabase!.auth.signInWithPassword({ email, password })
    return failed?.message ?? ''
  }

  const signUp = async (email: string, password: string) => {
    const { data, error: failed } = await supabase!.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } })
    // No session means Supabase wants the email address confirmed first.
    return failed?.message ?? (data.session ? '' : 'Check your email to confirm your account.')
  }

  const sendReset = async (email: string) => {
    const { error: failed } = await supabase!.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin })
    return failed?.message ?? 'If that account exists, a reset link is on its way.'
  }

  const setPassword = async (password: string) => {
    const { error: failed } = await supabase!.auth.updateUser({ password })
    if (!failed) setRecovering(false)
    return failed?.message ?? ''
  }

  /** Signs out only once progress is online, then clears it from this (possibly shared) browser. */
  const signOut = async () => {
    if (!userId) return
    if (syncedId === userId && !(await send(userId))) return
    const { error: failed } = await supabase!.auth.signOut({ scope: 'local' })
    if (failed) return setError('Could not sign out')
    // Without a completed sync the browser save may be the only copy, so leave it alone.
    if (syncedId !== userId) return
    setSyncedId(null)
    write(OWNER_KEY, null)
    dispatch({ type: 'load', save: defaultSave() })
  }

  const endRecovery = () => setRecovering(false)
  return { enabled: supabase !== null, user, error, recovering, endRecovery, signIn, signUp, sendReset, setPassword, signOut }
}

export type CloudSave = ReturnType<typeof useCloudSave>
