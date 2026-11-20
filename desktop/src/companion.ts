import { app, shell } from 'electron'
import type { Tray } from 'electron'
import * as path from 'node:path'
import { PROTOCOL, websiteUrl } from './config'
import { findLaunchUrl, parseLaunchUrl } from './helpers'
import { createOverlay } from './overlay'
import type { OverlayController } from './overlay'
import { setupSecurity } from './security'
import { getSettings, updateSettings } from './store'
import { companionMenu, createTray } from './tray'
import type { CompanionTrayModel } from './tray'

export interface AppContext {
  devUrl: string | undefined
  webDir: string
  indexFile: string
  appBase: string
  devHost: string | undefined
}

/** Registers studyslime:// for this app. A dev build passes the Electron binary and our folder. */
function registerProtocol(): boolean {
  if (process.defaultApp) {
    if (process.argv.length < 2) return false
    return app.setAsDefaultProtocolClient(PROTOCOL, process.execPath, [path.resolve(process.argv[1])])
  }
  return app.setAsDefaultProtocolClient(PROTOCOL)
}

/**
 * Companion mode: overlay window, tray, protocol launch. The website is never loaded here.
 * The website (in the user's browser) reaches this app over a local WebSocket (M2).
 */
export function startCompanion(ctx: AppContext): void {
  let overlay: OverlayController | null = null
  let tray: Tray | null = null
  let quitting = false
  let ready = false
  let launchPending = false
  /** One-time token from the last studyslime://launch link. The link (M2) checks it. */
  let launchToken: string | null = null
  let status = 'Website not connected'

  const isPackaged = app.isPackaged
  const debug = process.env.STUDY_SLIME_DEBUG === '1'

  function refreshTray(): void {
    if (!tray || !overlay) return
    const model: CompanionTrayModel = {
      overlayVisible: overlay.isVisible(),
      roamWhileStudying: getSettings().roamWhileStudying,
      status,
      timerAvailable: false, // the timer window arrives in M3
      demo: !isPackaged,
    }
    tray.setContextMenu(
      companionMenu(model, {
        showTimer: () => {},
        openWebsite: () => void shell.openExternal(websiteUrl(isPackaged)),
        sendHome: () => overlay?.send({ type: 'sendHome' }),
        bringOut: () => overlay?.show(),
        setRoamWhileStudying: (value) => {
          updateSettings({ roamWhileStudying: value })
          overlay?.send({ type: 'settings', roamWhileStudying: value })
          refreshTray()
        },
        demoState: (state) => overlay?.send({ type: 'view', state }),
        quit: () => {
          quitting = true
          overlay?.destroy()
          app.quit()
        },
      }),
    )
  }

  /** A launch link (or a second start of the app) opens only the overlay and tray, never the website. */
  function handleLaunch(url: string | null): void {
    const req = url ? parseLaunchUrl(url) : { token: null }
    if (!req) return
    if (req.token) launchToken = req.token
    if (!ready) {
      launchPending = true
      return
    }
    overlay?.show()
  }

  const pending = findLaunchUrl(process.argv)
  if (pending) handleLaunch(pending)

  // macOS delivers links through open-url, possibly before the app is ready.
  app.on('open-url', (event, url) => {
    event.preventDefault()
    handleLaunch(url)
  })
  // Windows (and Linux) start a second process with the link in argv. We are the first one.
  app.on('second-instance', (_event, argv) => handleLaunch(findLaunchUrl(argv)))
  app.on('before-quit', () => {
    quitting = true
    overlay?.destroy()
  })
  // The tray keeps the app alive when every window is hidden or closed.
  app.on('window-all-closed', () => {
    if (quitting) app.quit()
  })

  void app.whenReady().then(() => {
    if (process.platform === 'darwin') app.dock?.hide() // tray-only app
    setupSecurity({ appBase: ctx.appBase, devHost: ctx.devHost }, false)
    registerProtocol()
    overlay = createOverlay({
      devUrl: ctx.devUrl,
      webDir: ctx.webDir,
      appBase: ctx.appBase,
      isPackaged,
      debug,
      demo: !isPackaged,
      getRoamWhileStudying: () => getSettings().roamWhileStudying,
      timerAvailable: () => false,
      showTimer: () => {},
      onVisibilityChange: refreshTray,
    })
    tray = createTray()
    tray.on('click', () => overlay?.show())
    refreshTray()
    ready = true
    void launchPending
    overlay.show() // opened directly or from a link: the overlay and the tray, nothing else
    ;(globalThis as { __companion?: unknown }).__companion = debug ? { token: () => launchToken } : undefined
  })
}
