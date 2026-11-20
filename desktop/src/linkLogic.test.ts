import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { ClientSlot, INITIAL_RATE, isOriginAllowed, OneTimeToken, rateStep, RATE_LIMIT_PER_SECOND, statusText } from './linkLogic'
import { allowedOrigins, DEV_ORIGIN, PRODUCTION_ORIGIN } from './config'
import { parseClientMessage } from '../../src/core/desktopLink'

describe('origin allowlist', () => {
  it('allows the production origin, and the dev origin only in development builds', () => {
    expect(allowedOrigins(true)).toEqual([PRODUCTION_ORIGIN])
    expect(allowedOrigins(false)).toEqual([PRODUCTION_ORIGIN, DEV_ORIGIN])
    expect(isOriginAllowed(DEV_ORIGIN, allowedOrigins(false))).toBe(true)
    expect(isOriginAllowed(DEV_ORIGIN, allowedOrigins(true))).toBe(false)
  })

  it('rejects any other origin, a missing origin and look-alikes', () => {
    const list = allowedOrigins(false)
    for (const o of [undefined, null, '', 'null', 'https://evil.example', `${PRODUCTION_ORIGIN}.evil.example`, `${PRODUCTION_ORIGIN}/`, 'http://localhost:5174', 'http://127.0.0.1:5173', 'file://']) {
      expect(isOriginAllowed(o, list)).toBe(false)
    }
  })

  it('rejects every origin that is not exactly on the list', () => {
    const list = allowedOrigins(false)
    fc.assert(fc.property(fc.anything(), (o) => isOriginAllowed(o, list) === (typeof o === 'string' && list.includes(o))))
    fc.assert(fc.property(fc.webUrl(), (u) => !list.includes(u) ? !isOriginAllowed(u, list) : true))
  })
})

describe('one-time token', () => {
  const tok = 'abcdefghijklmnop1234'
  it('accepts the current token once and never again', () => {
    const t = new OneTimeToken()
    t.set(tok)
    expect(t.consume(tok)).toBe(true)
    expect(t.consume(tok)).toBe(false)
    expect(t.has()).toBe(false)
  })
  it('rejects wrong, similar and non-string tokens, and keeps the real one valid', () => {
    const t = new OneTimeToken()
    t.set(tok)
    for (const bad of [undefined, null, 5, '', 'abcdefghijklmnop123', 'abcdefghijklmnop1235', tok + 'x', tok.toUpperCase()]) expect(t.consume(bad)).toBe(false)
    expect(t.has()).toBe(true)
    expect(t.consume(tok)).toBe(true)
  })
  it('a new launch link replaces the old token', () => {
    const t = new OneTimeToken()
    t.set(tok)
    t.set('zzzzzzzzzzzzzzzz9999')
    expect(t.consume(tok)).toBe(false)
    expect(t.consume('zzzzzzzzzzzzzzzz9999')).toBe(true)
  })
  it('accepts only the current token, for any input', () => {
    fc.assert(fc.property(fc.anything(), (x) => { const t = new OneTimeToken(); t.set(tok); return t.consume(x) === (x === tok) }))
  })
})

describe('one client at a time', () => {
  it('a second authenticated client replaces the first', () => {
    const slot = new ClientSlot<string>()
    expect(slot.authenticate('tab1')).toBeNull()
    expect(slot.isActive('tab1')).toBe(true)
    expect(slot.authenticate('tab2')).toBe('tab1')
    expect(slot.isActive('tab1')).toBe(false)
    expect(slot.isActive('tab2')).toBe(true)
    expect(slot.authenticate('tab2')).toBeNull() // same client again is not a replacement
  })
  it('releasing a replaced client does not free the new one', () => {
    const slot = new ClientSlot<string>()
    slot.authenticate('a'); slot.authenticate('b'); slot.release('a')
    expect(slot.get()).toBe('b')
    slot.release('b')
    expect(slot.get()).toBeNull()
  })
  it('there is never more than one active client', () => {
    fc.assert(fc.property(fc.array(fc.integer({ min: 0, max: 5 }), { minLength: 1 }), (ids) => {
      const slot = new ClientSlot<number>()
      for (const id of ids) slot.authenticate(id)
      return ids.filter((id) => slot.isActive(id)).every((id) => id === ids.at(-1)) && slot.get() === ids.at(-1)
    }))
  })
})

describe('rate limit', () => {
  it('allows the limit per second, then refuses until the next second', () => {
    let s = INITIAL_RATE
    let refused = 0
    for (let i = 0; i < RATE_LIMIT_PER_SECOND + 10; i++) {
      const r = rateStep(s, 5000 + i, RATE_LIMIT_PER_SECOND)
      s = r.state
      if (!r.ok) refused++
    }
    expect(refused).toBe(10)
    expect(rateStep(s, 6100).ok).toBe(true)
  })
  it('a normal website (4 snapshots a second) is never limited', () => {
    let s = INITIAL_RATE
    for (let i = 0; i < 200; i++) { const r = rateStep(s, 1000 + i * 250); s = r.state; expect(r.ok).toBe(true) }
  })
})

describe('whole handshake input', () => {
  it('garbage never throws and is never accepted', () => {
    fc.assert(fc.property(fc.anything(), (x) => parseClientMessage(x) === null))
  })
})

describe('status text', () => {
  it('reads as the brief says', () => {
    expect(statusText(false, false, null)).toBe('Website not connected')
    expect(statusText(false, true, 'http://x')).toBe('Website closed')
    expect(statusText(true, true, 'http://x')).toBe('Connected to http://x')
  })
})
