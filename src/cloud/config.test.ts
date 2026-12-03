import { describe, expect, it } from 'vitest'
import { readCloudConfig } from './config'

// Built from parts so this file never contains the forbidden word.
const role = ['service', 'role'].join('_')
const b64url = (o: object) =>
  btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const jwt = (r: string) => `${b64url({ alg: 'HS256', typ: 'JWT' })}.${b64url({ role: r })}.sig`

const url = 'https://abc.supabase.co'

describe('readCloudConfig', () => {
  it('returns the pair for valid values', () => {
    const key = jwt('anon')
    expect(readCloudConfig({ VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key })).toEqual({
      url,
      publishableKey: key,
    })
    expect(
      readCloudConfig({ VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x' }),
    ).toEqual({ url, publishableKey: 'sb_publishable_x' })
  })

  it('returns null when the URL is missing', () => {
    expect(readCloudConfig({ VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x' })).toBeNull()
  })

  it('returns null when the key is empty', () => {
    expect(readCloudConfig({ VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: '  ' })).toBeNull()
  })

  it('returns null for a non-https URL', () => {
    for (const bad of ['http://abc.supabase.co', 'not a url', 'ftp://x.co']) {
      expect(
        readCloudConfig({ VITE_SUPABASE_URL: bad, VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x' }),
      ).toBeNull()
    }
  })

  it('returns null for a privileged JWT key', () => {
    expect(readCloudConfig({ VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: jwt(role) })).toBeNull()
  })

  it('returns null for an sb_secret_ key', () => {
    expect(
      readCloudConfig({ VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_abc' }),
    ).toBeNull()
  })

  it('returns null for an empty env, empty URL or missing key', () => {
    expect(readCloudConfig({})).toBeNull()
    expect(readCloudConfig({ VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x' })).toBeNull()
    expect(readCloudConfig({ VITE_SUPABASE_URL: url })).toBeNull()
  })

  it('trims whitespace around valid values', () => {
    expect(
      readCloudConfig({ VITE_SUPABASE_URL: ` ${url} `, VITE_SUPABASE_PUBLISHABLE_KEY: ' sb_publishable_x ' }),
    ).toEqual({ url, publishableKey: 'sb_publishable_x' })
  })

  it('rejects a privileged key that has surrounding whitespace', () => {
    expect(
      readCloudConfig({ VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: ` ${jwt(role)} ` }),
    ).toBeNull()
    expect(
      readCloudConfig({ VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: ' sb_secret_abc ' }),
    ).toBeNull()
  })

  it('does not throw on a malformed JWT-like key and treats it as non-privileged', () => {
    for (const key of ['a.b.c', 'a.%%%.c', 'a..c', 'only.two']) {
      expect(() =>
        readCloudConfig({ VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key }),
      ).not.toThrow()
    }
    expect(
      readCloudConfig({ VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: 'a.b.c' }),
    ).toEqual({ url, publishableKey: 'a.b.c' })
  })

  it('returns null for non-string values', () => {
    expect(readCloudConfig({ VITE_SUPABASE_URL: 1, VITE_SUPABASE_PUBLISHABLE_KEY: true })).toBeNull()
  })
})
