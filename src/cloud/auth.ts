/** What the rest of the app may know about the signed-in person. Nothing else leaves this module. */
export interface CloudUser {
  id: string
  email: string | null
}

/** Plain-text status for the account panel, never a raw library message. */
export type AuthFailure = 'invalid-email' | 'offline' | 'rate-limited' | 'error'

export type SignInResult = { ok: true } | { ok: false; reason: AuthFailure; message: string }
export type SignOutResult = { ok: true } | { ok: false; reason: AuthFailure; message: string }

export const AUTH_MESSAGES: Record<AuthFailure, string> = {
  'invalid-email': 'Enter a valid email address.',
  offline: 'You are offline. Your progress is saved on this device.',
  'rate-limited': 'Too many sign-in emails were requested. Wait a few minutes and try again.',
  error: 'We could not sign you in. Your progress on this device is safe.',
}

interface AuthError {
  status?: number
  code?: string
  name?: string
  message?: string
}

interface SessionLike {
  user?: { id?: unknown; email?: unknown } | null
}

/** The slice of `supabase.auth` used here, written structurally so tests pass a fake. */
export interface AuthClientLike {
  signInWithOtp(args: {
    email: string
    options?: { emailRedirectTo?: string; shouldCreateUser?: boolean }
  }): PromiseLike<{ error: AuthError | null }>
  signOut(): PromiseLike<{ error: AuthError | null }>
  getSession(): PromiseLike<{ data: { session: SessionLike | null }; error?: AuthError | null }>
  onAuthStateChange(callback: (event: string, session: SessionLike | null) => void): {
    data: { subscription: { unsubscribe(): void } }
  }
}

/** Maps a library error to one of our statuses. Status 0 or a fetch error means no response arrived. */
export function mapAuthError(error: AuthError): AuthFailure {
  if (error.status === 0 || error.name === 'AuthRetryableFetchError') return 'offline'
  if (error.status === 429 || error.code === 'over_email_send_rate_limit') return 'rate-limited'
  if (error.code === 'email_address_invalid' || error.code === 'validation_failed') return 'invalid-email'
  return 'error'
}

function fail(reason: AuthFailure): { ok: false; reason: AuthFailure; message: string } {
  return { ok: false, reason, message: AUTH_MESSAGES[reason] }
}

function thrown(e: unknown): AuthFailure {
  // A rejected fetch is a TypeError; treat it as no connection.
  return e instanceof TypeError ? 'offline' : 'error'
}

/** Reduces a session to the user id and email, or null. Everything else (tokens) is dropped. */
export function toCloudUser(session: SessionLike | null | undefined): CloudUser | null {
  const user = session?.user
  if (!user || typeof user.id !== 'string' || user.id === '') return null
  return { id: user.id, email: typeof user.email === 'string' && user.email !== '' ? user.email : null }
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * Sends the magic link. `redirectTo` is passed in by the caller so this module needs no `window`.
 * Never throws.
 */
export async function startSignIn(
  auth: AuthClientLike,
  email: string,
  redirectTo?: string,
): Promise<SignInResult> {
  const trimmed = email.trim()
  if (!EMAIL.test(trimmed)) return fail('invalid-email')
  try {
    const { error } = await auth.signInWithOtp({
      email: trimmed,
      options: { emailRedirectTo: redirectTo },
    })
    return error ? fail(mapAuthError(error)) : { ok: true }
  } catch (e) {
    return fail(thrown(e))
  }
}

/** Signs out. Never throws. */
export async function signOut(auth: AuthClientLike): Promise<SignOutResult> {
  try {
    const { error } = await auth.signOut()
    return error ? fail(mapAuthError(error)) : { ok: true }
  } catch (e) {
    return fail(thrown(e))
  }
}

/** The current user, or null when signed out or the lookup fails. Never throws. */
export async function currentUser(auth: AuthClientLike): Promise<CloudUser | null> {
  try {
    const { data } = await auth.getSession()
    return toCloudUser(data.session)
  } catch {
    return null
  }
}

/**
 * Calls `onChange` with the user (or null) on every session change. Returns the unsubscribe
 * function. Exposes only the user id and email.
 */
export function watchUser(auth: AuthClientLike, onChange: (user: CloudUser | null) => void): () => void {
  const { data } = auth.onAuthStateChange((_event, session) => onChange(toCloudUser(session)))
  return () => data.subscription.unsubscribe()
}
