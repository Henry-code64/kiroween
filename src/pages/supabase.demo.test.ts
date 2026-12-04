import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createClient } from '@supabase/supabase-js'
import { Account } from './Account'
import type { CloudSave } from './useCloudSave'

vi.mock('@supabase/supabase-js', () => ({ createClient: vi.fn(() => ({ fake: true })) }))

// R6 (no cloud calls in Demo Mode) and R9 (normal mode unchanged)
describe('Supabase client in Demo Mode', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.mocked(createClient).mockClear()
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co')
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test')
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  const loadWith = async (search: string) => {
    vi.stubGlobal('window', { location: { search, protocol: 'https:' } })
    return (await import('./supabase')).supabase
  }

  it('is null and never calls createClient with ?demo', async () => {
    expect(await loadWith('?demo')).toBeNull()
    expect(createClient).not.toHaveBeenCalled()
  })

  it('is null with ?demo mixed among other params', async () => {
    expect(await loadWith('?x=1&demo')).toBeNull()
    expect(createClient).not.toHaveBeenCalled()
  })

  it('creates the client once without ?demo', async () => {
    expect(await loadWith('')).not.toBeNull()
    expect(createClient).toHaveBeenCalledTimes(1)
    expect(createClient).toHaveBeenCalledWith('https://example.supabase.co', 'sb_publishable_test')
  })

  it('stays null without ?demo when the cloud env is missing', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', '')
    expect(await loadWith('')).toBeNull()
    expect(createClient).not.toHaveBeenCalled()
  })

  it('stays null without ?demo on a non-http page', async () => {
    vi.stubGlobal('window', { location: { search: '', protocol: 'file:' } })
    expect((await import('./supabase')).supabase).toBeNull()
    expect(createClient).not.toHaveBeenCalled()
  })

  it('Account renders nothing when cloud is disabled', () => {
    const cloud = { enabled: false } as unknown as CloudSave // only `enabled` is read before the early return
    expect(renderToStaticMarkup(createElement(Account, { cloud }))).toBe('')
  })
})
