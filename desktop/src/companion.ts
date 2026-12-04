import { app, shell } from 'electron'
import type { Tray } from 'electron'
import * as fs from 'node:fs'
import * as path from 'node:path'
import { parseSavedRoom, snapshotRemainingSeconds } from '../../src/core/desktopLink'
import type { Snapshot } from '../../src/core/desktopLink'
import { defaultSave } from '../../src/core/save'
import { formatTrayTooltip } from '../../src/core/trayTooltip'
import { PROTOCOL, websiteUrl } from './config'
import { findLaunchUrl, parseLaunchUrl } from './helpers'
import { startLinkServer } from './link'
import type { LinkServer } from './link'
import { OneTimeToken, statusText } from './linkLogic'
import { createOverlay } from './overlay'
import type { OverlayController } from './overlay'
import { setupSecurity } from './security'
import { getSettings, updateSettings } from './store'
import { companionMenu, createTray, DEFAULT_TOOLTIP } from './tray'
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
 * Companion mode: overlay window, tray, protocol launch, and the local WebSocket link to the
 * website tab. The website is never loaded here, and the camera is never used.
 */
export function startCompanion(ctx: AppContext): void {
  let overlay: OverlayController | null = null
  let tray: Tray | null = null
  let link: LinkServer | null = null
  let quitting = false
  let ready = false

  // Link state (the website is the brain; this is only what it last told us).
  const launchToken = new OneTimeToken()
  let lastLaunchToken: string | null = null // only for the debug hook below
  let connected = false
  let everConnected = false
  let origin: string | null = null
  let snapshot: Snapshot | null = null
  // The last room the website sent, kept on disk so the corner room still matches it when the website is closed.
  const roomFile = path.join(app.getPath('userData'), 'room.json')
  let lastRoom: Snapshot['room'] | null = (() => {
    try {
      return parseSavedRoom(fs.readFileSync(roomFile, 'utf8'))
    } catch {
      return null
    }
  })()
  // Before the website has ever linked, show the same starter room a new website save has.
  const starter = defaultSave()
  const starterRoom: Snapshot['room'] = { wallStyle: starter.wallStyle, floorStyle: starter.floorStyle, placed: starter.placedItems.map((p) => ({ id: p.id, x: p.x, y: p.y, rot: p.rot })) }
  let tooltipTimer: NodeJS.Timeout | undefined

  const isPackaged = app.isPackaged
  const debug = process.env.STUDY_SLIME_DEBUG === '1'

  function status(): string {
    return statusText(connected, everConnected, origin)
  }

  function refreshTray(): void {
    if (!tray || !overlay) return
    const model: CompanionTrayModel = {
      overlayVisible: overlay.isVisible(),
      roamWhileStudying: getSettings().roamWhileStudying,
      status: status(),
      timerAvailable: false, // the timer window arrives in M3
      demo: !isPackaged && !connected,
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
        forgetWebsites: () => updateSettings({ origins: {} }),
        demoState: (state) => overlay?.send({ type: 'view', state }),
        quit: () => {
          quitting = true
          link?.close()
          overlay?.destroy()
          app.quit()
        },
      }),
    )
  }

  /** Tells the overlay what the website last said. Called on every change and when the overlay loads. */
  function pushState(): void {
    if (!overlay) return
    overlay.send({ type: 'link', connected })
    overlay.send({ type: 'timer', timer: connected && snapshot ? snapshot.timer : null })
    overlay.send({ type: 'room', room: (connected && snapshot?.room) || lastRoom || starterRoom })
    if (connected && snapshot) {
      overlay.send({ type: 'view', state: snapshot.pet.state })
      if (snapshot.pet.bubbleText) overlay.send({ type: 'bubble', text: snapshot.pet.bubbleText, ms: 3000 })
    }
  }

  /** Tray tooltip: the time left while a session is on, once a second. */
  function updateTooltip(): void {
    if (!tray) return
    const t = connected ? snapshot?.timer : null
    tray.setToolTip(t && t.phase !== 'idle' ? formatTrayTooltip(snapshotRemainingSeconds(t, Date.now())) : DEFAULT_TOOLTIP)
  }

  /** A launch link (or a second start of the app) opens only the overlay and tray, never the website. */
  function handleLaunch(url: string | null): void {
    const req = url ? parseLaunchUrl(url) : { token: null }
    if (!req) return
    if (req.token) {
      launchToken.set(req.token)
      lastLaunchToken = req.token
    }
    if (ready) overlay?.show()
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
    link?.close()
    overlay?.destroy()
    if (tooltipTimer) clearInterval(tooltipTimer)
  })
  // The tray keeps the app alive when every window is hidden or closed.
  app.on('window-all-closed', () => {
    if (quitting) app.quit()
  })

  void app.whenReady().then(async () => {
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
      onVisibilityChange: () => {
        link?.setOverlayVisible(overlay?.isVisible() ?? false)
        refreshTray()
      },
      onReady: pushState,
    })
    tray = createTray()
    tray.on('click', () => overlay?.show())
    refreshTray()

    link = await startLinkServer({
      isPackaged,
      token: launchToken,
      remembered: (o) => getSettings().origins[o],
      remember: (o, allowed) => updateSettings({ origins: { ...getSettings().origins, [o]: allowed } }),
      overlayVisible: () => overlay?.isVisible() ?? false,
      onConnected: (o) => {
        connected = true
        everConnected = true
        origin = o
        snapshot = null
        pushState()
        overlay?.send({ type: 'bubble', text: 'Connected to the website', ms: 3000 })
        refreshTray()
      },
      onDisconnected: () => {
        connected = false
        snapshot = null
        overlay?.send({ type: 'link', connected: false, closed: true })
        overlay?.send({ type: 'timer', timer: null })
        overlay?.send({ type: 'view', state: 'walk' }) // keeps roaming on its own
        updateTooltip()
        refreshTray()
      },
      onSnapshot: (s) => {
        snapshot = s
        if (JSON.stringify(s.room) !== JSON.stringify(lastRoom)) {
          lastRoom = s.room
          try {
            fs.writeFileSync(roomFile, JSON.stringify(s.room))
          } catch {
            // Not saving only means the room is empty after a restart.
          }
        }
        pushState()
        updateTooltip()
      },
      onSendHome: () => overlay?.send({ type: 'sendHome' }),
      onBringOut: () => overlay?.show(),
    })
    tooltipTimer = setInterval(updateTooltip, 1000)
    ready = true
    overlay.show() // opened directly or from a link: the overlay and the tray, nothing else
    ;(globalThis as { __companion?: unknown }).__companion = debug
      ? { token: () => lastLaunchToken, port: () => link?.port ?? null }
      : undefined
  })
}
