/** A quit study session, shown as a tombstone in the room. */
export interface Grave {
  minutes: number
  /** When the session was quit, in ms since the epoch (passed in, never read here). */
  at: number
}

export const MAX_GRAVES = 5

/** Appends a grave and keeps the newest MAX_GRAVES. */
export function addGrave(graves: readonly Grave[], minutes: number, atMs: number): Grave[] {
  return [...graves, { minutes, at: atMs }].slice(-MAX_GRAVES)
}

/** Drops the oldest grave. */
export function removeOldestGrave(graves: readonly Grave[]): Grave[] {
  return graves.slice(1)
}

/** For example `Here lies 25 minutes · 3 Dec`. */
export function graveText(g: Grave, locale?: string): string {
  const unit = g.minutes === 1 ? 'minute' : 'minutes'
  const date = new Date(g.at).toLocaleDateString(locale, { day: 'numeric', month: 'short' })
  return `Here lies ${g.minutes} ${unit} · ${date}`
}
