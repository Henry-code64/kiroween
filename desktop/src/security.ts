import { ipcMain, session, shell } from 'electron'
import type { IpcMainEvent, WebContents } from 'electron'
import { isAllowedPermission, isAllowedRequest, isExternalWebUrl, isOwnUrl } from './helpers'

/** Where our own pages come from: the dev server origin, or the built web-dist folder. */
export interface Origin {
  appBase: string
  devHost?: string
}

/** External links open in the system browser. Nothing else may open a window or navigate away. */
export function lockDown(wc: WebContents, appBase: string): void {
  wc.setWindowOpenHandler(({ url }) => {
    if (isExternalWebUrl(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  wc.on('will-navigate', (event, url) => {
    if (isOwnUrl(url, appBase)) return
    event.preventDefault()
    if (isExternalWebUrl(url)) void shell.openExternal(url)
  })
}

/**
 * Session rules. `allowCamera` is true only in --standalone mode, where Electron loads the website.
 * The companion never uses the camera, so it denies every permission.
 */
export function setupSecurity(origin: Origin, allowCamera: boolean): void {
  const ses = session.defaultSession
  ses.setPermissionRequestHandler((wc, permission, callback, details) => {
    if (!allowCamera) return callback(false)
    const types = 'mediaTypes' in details ? details.mediaTypes : undefined
    callback(isAllowedPermission(permission, types, details.requestingUrl || wc.getURL(), origin.appBase))
  })
  ses.setPermissionCheckHandler((wc, permission, requestingOrigin, details) => {
    if (!allowCamera) return false
    const types = 'mediaType' in details && details.mediaType ? [details.mediaType] : undefined
    return isAllowedPermission(permission, types, requestingOrigin || wc?.getURL() || '', origin.appBase)
  })
  // No remote content.
  ses.webRequest.onBeforeRequest((details, callback) => {
    callback({ cancel: !isAllowedRequest(details.url, origin.devHost) })
  })
}

/** True when an IPC message comes from a frame of our own content. */
export function fromOwnContent(event: IpcMainEvent, appBase: string): boolean {
  return isOwnUrl(event.senderFrame?.url ?? '', appBase)
}

export { ipcMain }
