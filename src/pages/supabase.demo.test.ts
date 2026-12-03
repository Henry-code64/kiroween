import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Account } from './Account'
import type { CloudSave } from './useCloudSave'

// R6, R9: no Supabase client and no sign-in control in Demo Mode.
const createClient = vi.fn(() => ({ fake: true }))
vi.mock('@supabase/supabase-js', () => ({ createClient: (...args: unknown[]) => (createClient as (...a: unknown[]) => unknown)(...args) }))

async function loadSupabase(search: string) {
  vi.resetModules()
  vi.stubGlobal('window', { location: { search, protocol: 'https:' } })
  vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co')
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test')
  return (await import('./supabase')).supabase
}

describe('supabase client in Demo Mode (R6)', () => {
  beforeEach(() => createClient.mockClear())
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it('is null and createClient is not called with ?demo', async () => {
    expect(await loadSupabase('?demo')).toBeNull()
    expect(createClient).not.toHaveBeenCalled()
  })

  it('is null with ?demo mixed with other params', async () => {
    expect(await loadSupabase('?a=1&demo')).toBeNull()
    expect(createClient).not.toHaveBeenCalled()
  })

  it('creates the client once without ?demo', async () => {
    expect(await loadSupabase('')).not.toBeNull()
    expect(createClient).toHaveBeenCalledTimes(1)
  })

  it('stays null without ?demo when the env is missing', async () => {
    vi.resetModules()
    vi.stubGlobal('window', { location: { search: '', protocol: 'https:' } })
    vi.stubEnv('VITE_SUPABASE_URL', '')
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', '')
    expect((await import('./supabase')).supabase).toBeNull()
    expect(createClient).not.toHaveBeenCalled()
  })
})

describe('Account in Demo Mode (R6)', () => {
  it('renders nothing when cloud is disabled', () => {
    // Only `enabled` is read before the early return.
    const cloud = { enabled: false } as unknown as CloudSave
    expect(renderToStaticMarkup(createElement(Account, { cloud }))).toBe('')
  })
})
