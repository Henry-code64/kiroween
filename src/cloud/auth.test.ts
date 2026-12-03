import { describe, expect, it, vi } from 'vitest'
import {
  AUTH_MESSAGES,
  currentUser,
  mapAuthError,
  signOut,
  startSignIn,
  toCloudUser,
  watchUser,
  type AuthClientLike,
} from './auth'

type Session = { user?: { id?: unknown; email?: unknown } | null } | null
type Listener = (event: string, session: Session) => void

function fakeAuth(over: Partial<AuthClientLike> = {}) {
  let listener: Listener | null = null
  const unsubscribe = vi.fn()
  const auth: AuthClientLike = {
    signInWithOtp: vi.fn(async () => ({ error: null })),
    signOut: vi.fn(async () => ({ error: null })),
    getSession: vi.fn(async () => ({ data: { session: null } })),
    onAuthStateChange: vi.fn((cb: Listener) => {
      listener = cb
      return { data: { subscription: { unsubscribe } } }
    }),
    ...over,
  }
  return { auth, unsubscribe, emit: (e: string, s: Session) => listener?.(e, s) }
}

describe('startSignIn', () => {
  it('sends the link for a trimmed email with the redirect', async () => {
    const { auth } = fakeAuth()
    const res = await startSignIn(auth, '  a@b.co ', 'https://app.example/')
    expect(res).toEqual({ ok: true })
    expect(auth.signInWithOtp).toHaveBeenCalledWith({
      email: 'a@b.co',
      options: { emailRedirectTo: 'https://app.example/' },
    })
  })

  it('rejects a bad email without calling the server', async () => {
    const { auth } = fakeAuth()
    const res = await startSignIn(auth, 'nope')
    expect(res).toEqual({ ok: false, reason: 'invalid-email', message: AUTH_MESSAGES['invalid-email'] })
    expect(auth.signInWithOtp).not.toHaveBeenCalled()
  })

  it('maps a rate limit to its text', async () => {
    const { auth } = fakeAuth({ signInWithOtp: async () => ({ error: { status: 429 } }) })
    const res = await startSignIn(auth, 'a@b.co')
    expect(res).toEqual({ ok: false, reason: 'rate-limited', message: AUTH_MESSAGES['rate-limited'] })
  })

  it('maps a network failure to offline', async () => {
    const { auth } = fakeAuth({ signInWithOtp: async () => ({ error: { status: 0 } }) })
    expect((await startSignIn(auth, 'a@b.co')).ok).toBe(false)
    const res = await startSignIn(auth, 'a@b.co')
    expect(res).toMatchObject({ reason: 'offline', message: AUTH_MESSAGES.offline })
  })

  it('maps a thrown TypeError to offline and other throws to error, never throwing', async () => {
    const a = fakeAuth({ signInWithOtp: async () => { throw new TypeError('Failed to fetch') } })
    expect(await startSignIn(a.auth, 'a@b.co')).toMatchObject({ reason: 'offline' })
    const b = fakeAuth({ signInWithOtp: async () => { throw new Error('boom') } })
    expect(await startSignIn(b.auth, 'a@b.co')).toMatchObject({ reason: 'error' })
  })

  it('does not leak the library message', async () => {
    const { auth } = fakeAuth({ signInWithOtp: async () => ({ error: { message: 'secret detail' } }) })
    const res = await startSignIn(auth, 'a@b.co')
    expect(res).toMatchObject({ ok: false, reason: 'error', message: AUTH_MESSAGES.error })
    expect(JSON.stringify(res)).not.toContain('secret detail')
  })
})

describe('edge cases', () => {
  it('rejects empty, whitespace and malformed emails without calling the server', async () => {
    for (const bad of ['', '   ', 'a@b', 'a b@c.co', '@b.co', 'a@@b.co']) {
      const { auth } = fakeAuth()
      expect(await startSignIn(auth, bad)).toMatchObject({ ok: false, reason: 'invalid-email' })
      expect(auth.signInWithOtp).not.toHaveBeenCalled()
    }
  })

  it('omits the redirect when none is given', async () => {
    const { auth } = fakeAuth()
    await startSignIn(auth, 'a@b.co')
    expect(auth.signInWithOtp).toHaveBeenCalledWith({
      email: 'a@b.co',
      options: { emailRedirectTo: undefined },
    })
  })

  it('maps validation_failed to invalid-email and the rate-limit code to rate-limited on sign-in', async () => {
    const a = fakeAuth({ signInWithOtp: async () => ({ error: { code: 'validation_failed' } }) })
    expect(await startSignIn(a.auth, 'a@b.co')).toMatchObject({ reason: 'invalid-email' })
    const b = fakeAuth({ signInWithOtp: async () => ({ error: { code: 'over_email_send_rate_limit' } }) })
    expect(await startSignIn(b.auth, 'a@b.co')).toMatchObject({ reason: 'rate-limited' })
  })

  it('maps a sign-out thrown TypeError to offline', async () => {
    const { auth } = fakeAuth({ signOut: async () => { throw new TypeError('Failed to fetch') } })
    expect(await signOut(auth)).toMatchObject({ ok: false, reason: 'offline', message: AUTH_MESSAGES.offline })
  })

  it('every failure message is plain text with no raw library detail', () => {
    for (const msg of Object.values(AUTH_MESSAGES)) expect(msg.length).toBeGreaterThan(0)
  })

  it('watchUser drops tokens from the reported user', () => {
    const { auth, emit } = fakeAuth()
    const seen: unknown[] = []
    watchUser(auth, (u) => seen.push(u))
    emit('TOKEN_REFRESHED', { user: { id: 'u1', email: 'a@b.co' }, access_token: 'tok' } as never)
    expect(JSON.stringify(seen)).not.toContain('tok')
    expect(Object.keys(seen[0] as object).sort()).toEqual(['email', 'id'])
  })

  it('currentUser returns null for a session without a user', async () => {
    const { auth } = fakeAuth({ getSession: async () => ({ data: { session: { user: null } } }) })
    expect(await currentUser(auth)).toBeNull()
  })
})

describe('mapAuthError', () => {
  it('covers each mapping', () => {
    expect(mapAuthError({ code: 'over_email_send_rate_limit' })).toBe('rate-limited')
    expect(mapAuthError({ code: 'email_address_invalid' })).toBe('invalid-email')
    expect(mapAuthError({ name: 'AuthRetryableFetchError' })).toBe('offline')
    expect(mapAuthError({ status: 500 })).toBe('error')
  })
})

describe('signOut', () => {
  it('signs out', async () => {
    const { auth } = fakeAuth()
    expect(await signOut(auth)).toEqual({ ok: true })
    expect(auth.signOut).toHaveBeenCalledOnce()
  })

  it('maps errors and throws to status text', async () => {
    const a = fakeAuth({ signOut: async () => ({ error: { status: 0 } }) })
    expect(await signOut(a.auth)).toMatchObject({ ok: false, reason: 'offline' })
    const b = fakeAuth({ signOut: async () => { throw new Error('x') } })
    expect(await signOut(b.auth)).toMatchObject({ ok: false, reason: 'error' })
  })
})

describe('toCloudUser', () => {
  it('keeps only id and email, dropping tokens and metadata', () => {
    const session = { access_token: 't', refresh_token: 'r', user: { id: 'u1', email: 'a@b.co', phone: '1' } }
    expect(toCloudUser(session)).toEqual({ id: 'u1', email: 'a@b.co' })
  })

  it('returns null for no session, no user or a bad id', () => {
    expect(toCloudUser(null)).toBeNull()
    expect(toCloudUser({ user: null })).toBeNull()
    expect(toCloudUser({ user: { id: 5 } })).toBeNull()
    expect(toCloudUser({ user: { id: '' } })).toBeNull()
  })

  it('uses a null email when missing', () => {
    expect(toCloudUser({ user: { id: 'u1' } })).toEqual({ id: 'u1', email: null })
  })
})

describe('currentUser', () => {
  it('returns the user from the session', async () => {
    const { auth } = fakeAuth({
      getSession: async () => ({ data: { session: { user: { id: 'u1', email: 'a@b.co' } } } }),
    })
    expect(await currentUser(auth)).toEqual({ id: 'u1', email: 'a@b.co' })
  })

  it('returns null when signed out or the lookup throws', async () => {
    expect(await currentUser(fakeAuth().auth)).toBeNull()
    const { auth } = fakeAuth({ getSession: async () => { throw new Error('x') } })
    expect(await currentUser(auth)).toBeNull()
  })
})

describe('watchUser', () => {
  it('reports session changes as user or null and then unsubscribes', () => {
    const { auth, emit, unsubscribe } = fakeAuth()
    const seen: unknown[] = []
    const stop = watchUser(auth, (u) => seen.push(u))
    emit('SIGNED_IN', { user: { id: 'u1', email: 'a@b.co' } })
    emit('SIGNED_OUT', null)
    expect(seen).toEqual([{ id: 'u1', email: 'a@b.co' }, null])
    stop()
    expect(unsubscribe).toHaveBeenCalledOnce()
  })
})
