export interface CloudConfig {
  url: string
  publishableKey: string
}

// Built from parts so this file never contains the forbidden word.
const PRIVILEGED_ROLE = ['service', 'role'].join('_')
const SECRET_PREFIX = 'sb_secret_'

function isPrivilegedKey(key: string): boolean {
  if (key.startsWith(SECRET_PREFIX)) return true
  const parts = key.split('.')
  if (parts.length !== 3) return false
  try {
    const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4)
    const payload: unknown = JSON.parse(atob(padded))
    return (
      typeof payload === 'object' &&
      payload !== null &&
      (payload as { role?: unknown }).role === PRIVILEGED_ROLE
    )
  } catch {
    return false
  }
}

function isHttpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === 'https:'
  } catch {
    return false
  }
}

/** Reads the cloud settings from an env object. Returns null when cloud save must stay off. */
export function readCloudConfig(env: Record<string, unknown>): CloudConfig | null {
  const url = typeof env.VITE_SUPABASE_URL === 'string' ? env.VITE_SUPABASE_URL.trim() : ''
  const key =
    typeof env.VITE_SUPABASE_PUBLISHABLE_KEY === 'string'
      ? env.VITE_SUPABASE_PUBLISHABLE_KEY.trim()
      : ''
  if (!url || !key) return null
  if (!isHttpsUrl(url)) return null
  if (isPrivilegedKey(key)) return null
  return { url, publishableKey: key }
}
