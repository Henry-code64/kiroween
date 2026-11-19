/** Pure helpers for the main process. No Electron imports, so they can be unit tested. */

export const DEFAULT_TOOLTIP = 'Study Slime'
const MAX_TOOLTIP_LENGTH = 120

/** True when `url` is part of our own app content. `base` is the dev origin or the web-dist file URL. */
export function isOwnUrl(url: string, base: string): boolean {
  let u: URL
  let b: URL
  try {
    u = new URL(url)
    b = new URL(base)
  } catch {
    return false
  }
  if (b.protocol === 'file:') return u.protocol === 'file:' && u.href.startsWith(b.href)
  return u.origin === b.origin
}

/** Only web links may be handed to the system browser. */
export function isExternalWebUrl(url: string): boolean {
  try {
    const { protocol } = new URL(url)
    return protocol === 'https:' || protocol === 'http:'
  } catch {
    return false
  }
}

/**
 * Only camera ("media") permission, only for our own content, never with audio.
 * `mediaTypes` comes from the permission request details.
 */
export function isAllowedPermission(
  permission: string,
  mediaTypes: readonly string[] | undefined,
  requestUrl: string,
  base: string,
): boolean {
  if (permission !== 'media') return false
  if (!isOwnUrl(requestUrl, base)) return false
  return !(mediaTypes ?? []).includes('audio')
}

/** Network rule for the "no remote content" promise. `devHost` is set only in development. */
export function isAllowedRequest(url: string, devHost?: string): boolean {
  let u: URL
  try {
    u = new URL(url)
  } catch {
    return false
  }
  if (['file:', 'data:', 'blob:', 'devtools:'].includes(u.protocol)) return true
  if (devHost && u.host === devHost && ['http:', 'ws:'].includes(u.protocol)) return true
  return false
}

/** Tooltip text from the web app: a string without control characters, length capped. */
export function sanitizeTooltip(text: unknown): string {
  if (typeof text !== 'string') return ''
  // eslint-disable-next-line no-control-regex
  return text.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, MAX_TOOLTIP_LENGTH)
}

/** The web app sends an empty tooltip when no session is running. */
export function isSessionRunning(tooltip: string): boolean {
  return tooltip !== ''
}

/** Closing hides to the tray only while a session runs and we are not quitting. */
export function shouldHideOnClose(sessionRunning: boolean, quitting: boolean): boolean {
  return sessionRunning && !quitting
}
