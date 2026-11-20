/** Pure rules for the website link: who may connect, one-time tokens, one client, rate limit. No Electron or ws imports. */

/** True when the Origin header is exactly one of the allowed origins. A missing Origin is rejected. */
export function isOriginAllowed(origin: unknown, allowed: readonly string[]): boolean {
  return typeof origin === 'string' && origin.length > 0 && allowed.includes(origin)
}

/** The current one-time launch token. It works once, then it is gone. */
export class OneTimeToken {
  private current: string | null = null

  set(token: string | null): void {
    this.current = token
  }

  /** True (and the token is used up) only when `given` is the current token. */
  consume(given: unknown): boolean {
    if (typeof given !== 'string' || this.current === null || given.length !== this.current.length) return false
    // Compare every character so the time does not depend on where the first difference is.
    let diff = 0
    for (let i = 0; i < given.length; i++) diff |= given.charCodeAt(i) ^ this.current.charCodeAt(i)
    if (diff !== 0) return false
    this.current = null
    return true
  }

  has(): boolean {
    return this.current !== null
  }
}

/** Only one authenticated website client at a time. A newer one replaces the older one. */
export class ClientSlot<T> {
  private active: T | null = null

  /** Makes `client` the active one and returns the client it replaced, if any. */
  authenticate(client: T): T | null {
    const previous = this.active !== client ? this.active : null
    this.active = client
    return previous
  }

  isActive(client: T): boolean {
    return this.active === client
  }

  release(client: T): void {
    if (this.active === client) this.active = null
  }

  get(): T | null {
    return this.active
  }
}

export const RATE_LIMIT_PER_SECOND = 30

export interface RateState {
  windowStartMs: number
  count: number
}

export const INITIAL_RATE: RateState = { windowStartMs: 0, count: 0 }

/** Counts a message. `ok` is false once more than `limit` messages arrive within one second. */
export function rateStep(s: RateState, nowMs: number, limit: number = RATE_LIMIT_PER_SECOND): { state: RateState; ok: boolean } {
  if (!(nowMs - s.windowStartMs < 1000) || nowMs < s.windowStartMs) return { state: { windowStartMs: nowMs, count: 1 }, ok: true }
  const count = s.count + 1
  return { state: { windowStartMs: s.windowStartMs, count }, ok: count <= limit }
}

/** Short text for the tray status line. */
export function statusText(connected: boolean, everConnected: boolean, origin: string | null): string {
  if (connected) return `Connected to ${origin ?? 'the website'}`
  return everConnected ? 'Website closed' : 'Website not connected'
}
