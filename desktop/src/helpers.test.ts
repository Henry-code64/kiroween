import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import {
  isAllowedPermission,
  isAllowedRequest,
  isExternalWebUrl,
  isOwnUrl,
  isSessionRunning,
  sanitizeTooltip,
  shouldHideOnClose,
} from './helpers'

const DEV = 'http://127.0.0.1:5173/'
const FILE = 'file:///app/web-dist/'

describe('isOwnUrl', () => {
  it('matches the dev origin only', () => {
    expect(isOwnUrl('http://127.0.0.1:5173/shop', DEV)).toBe(true)
    expect(isOwnUrl('http://127.0.0.1:51730/', DEV)).toBe(false)
    expect(isOwnUrl('https://evil.example/', DEV)).toBe(false)
    expect(isOwnUrl('not a url', DEV)).toBe(false)
  })
  it('matches files inside web-dist only', () => {
    expect(isOwnUrl('file:///app/web-dist/index.html', FILE)).toBe(true)
    expect(isOwnUrl('file:///app/web-dist-evil/index.html', FILE)).toBe(false)
    expect(isOwnUrl('file:///etc/passwd', FILE)).toBe(false)
  })
})

describe('isAllowedPermission', () => {
  it('allows camera for our own content', () => {
    expect(isAllowedPermission('media', ['video'], 'http://127.0.0.1:5173/', DEV)).toBe(true)
    expect(isAllowedPermission('media', undefined, 'file:///app/web-dist/index.html', FILE)).toBe(true)
  })
  it('denies audio, other permissions and other origins', () => {
    expect(isAllowedPermission('media', ['video', 'audio'], 'http://127.0.0.1:5173/', DEV)).toBe(false)
    expect(isAllowedPermission('geolocation', [], 'http://127.0.0.1:5173/', DEV)).toBe(false)
    expect(isAllowedPermission('media', ['video'], 'https://evil.example/', DEV)).toBe(false)
  })
  it('denies every permission except media', () => {
    fc.assert(
      fc.property(fc.string().filter((p) => p !== 'media'), (p) =>
        !isAllowedPermission(p, ['video'], 'http://127.0.0.1:5173/', DEV),
      ),
    )
  })
})

describe('isAllowedRequest', () => {
  it('allows local content and the dev server, blocks the rest', () => {
    expect(isAllowedRequest('file:///app/web-dist/a.js')).toBe(true)
    expect(isAllowedRequest('data:image/png;base64,AA')).toBe(true)
    expect(isAllowedRequest('http://127.0.0.1:5173/src/main.tsx', '127.0.0.1:5173')).toBe(true)
    expect(isAllowedRequest('ws://127.0.0.1:5173/', '127.0.0.1:5173')).toBe(true)
    expect(isAllowedRequest('http://127.0.0.1:5173/x')).toBe(false)
    expect(isAllowedRequest('https://fonts.googleapis.com/css', '127.0.0.1:5173')).toBe(false)
  })
})

describe('isExternalWebUrl', () => {
  it('allows http(s) only', () => {
    expect(isExternalWebUrl('https://kiro.dev')).toBe(true)
    expect(isExternalWebUrl('file:///etc/passwd')).toBe(false)
    expect(isExternalWebUrl('javascript:alert(1)')).toBe(false)
  })
})

describe('sanitizeTooltip', () => {
  it('passes normal text through', () => {
    expect(sanitizeTooltip('24:10 left, focused')).toBe('24:10 left, focused')
  })
  it('rejects non-strings and strips control characters', () => {
    expect(sanitizeTooltip(42)).toBe('')
    expect(sanitizeTooltip(undefined)).toBe('')
    expect(sanitizeTooltip('a\u0000b\nc')).toBe('a b c')
  })
  it('never returns more than 120 characters or control characters', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 500 }), (s) => {
        const out = sanitizeTooltip(s)
        // eslint-disable-next-line no-control-regex
        return out.length <= 120 && !/[\u0000-\u001f\u007f]/.test(out)
      }),
    )
  })
})

describe('close behaviour', () => {
  it('hides to the tray only while a session runs and not quitting', () => {
    expect(shouldHideOnClose(true, false)).toBe(true)
    expect(shouldHideOnClose(false, false)).toBe(false)
    expect(shouldHideOnClose(true, true)).toBe(false)
  })
  it('treats an empty tooltip as no session', () => {
    expect(isSessionRunning('')).toBe(false)
    expect(isSessionRunning('24:10 left')).toBe(true)
  })
})
