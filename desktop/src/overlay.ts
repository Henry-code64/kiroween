import { BrowserWindow, ipcMain, Menu, screen, shell } from 'electron'
import type { IpcMainEvent } from 'electron'
import * as path from 'node:path'
import { pathToFileURL } from 'node:url'
import type { ContextTarget, OverlayMessage } from '../../src/core/overlayMessages'
import { websiteUrl } from './config'
import { lockDown } from './security'

export interface OverlayHost {
  devUrl: string | undefined
  webDir: string
  appBase: string
  isPackaged: boolean
  debug: boolean
  /** True in development, where the tray offers a Demo menu. */
  demo: boolean
  getRoamWhileStudying(): boolean
  /** The timer window exists from M3 on. */
  timerAvailable(): boolean
  showTimer(): void
  onVisibilityChange(): void
  /** The page has loaded: send it the current link state. */
  onReady(): void
}

export interface OverlayController {
  /** Show the overlay (create it if needed). */
  show(): void
  hide(): void
  isVisible(): boolean
  send(message: OverlayMessage): void
  destroy(): void
}

/**
 * The overlay: one transparent, always-on-top, click-through window over the work area of the
 * primary display. It shows the roaming slime and the room miniature. It never takes focus.
 */
export function createOverlay(host: OverlayHost): OverlayController {
  let win: BrowserWindow | null = null
  let ready = false
  let interactive = false
  let pendingComeOut = false

  const alive = () => win !== null && !win.isDestroyed()
  const fromOverlay = (e: IpcMainEvent) => alive() && e.sender === win!.webContents

  function workArea() {
    return screen.getPrimaryDisplay().workArea
  }

  function send(message: OverlayMessage): void {
    if (alive() && ready) win!.webContents.send('overlay:message', message)
  }

  function applyBounds(): void {
    if (!alive()) return
    const a = workArea()
    win!.setBounds({ x: Math.round(a.x), y: Math.round(a.y), width: Math.round(a.width), height: Math.round(a.height) })
    send({ type: 'work', work: { w: a.width, h: a.height } })
  }

  function pageUrl(): string {
    const base = host.devUrl ? new URL('/pet.html', host.devUrl).href : pathToFileURL(path.join(host.webDir, 'pet.html')).href
    return host.debug ? `${base}?debug=1` : base
  }

  function create(): void {
    const a = workArea()
    win = new BrowserWindow({
      x: a.x,
      y: a.y,
      width: a.width,
      height: a.height,
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      hasShadow: false,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      focusable: false, // never steal keyboard focus from what the user is studying in
      alwaysOnTop: true,
      show: false,
      title: 'Study Slime overlay',
      webPreferences: {
        preload: path.join(__dirname, 'overlay-preload.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        backgroundThrottling: false,
      },
    })
    const w = win
    ready = false
    interactive = false
    w.setAlwaysOnTop(true, 'screen-saver')
    if (process.platform === 'darwin') w.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
    w.setIgnoreMouseEvents(true, { forward: true }) // click-through until the page says otherwise
    lockDown(w.webContents, host.appBase)
    w.once('ready-to-show', () => {
      w.showInactive() // does not take focus
      host.onVisibilityChange()
    })
    w.on('closed', () => {
      win = null
      ready = false
      host.onVisibilityChange()
    })
    void w.loadURL(pageUrl())
  }

  // ---------- IPC from the overlay page ----------
  ipcMain.on('overlay:ready', (e) => {
    if (!fromOverlay(e)) return
    ready = true
    const a = workArea()
    send({ type: 'init', work: { w: a.width, h: a.height }, debug: host.debug, demo: host.demo, roamWhileStudying: host.getRoamWhileStudying() })
    if (pendingComeOut) {
      pendingComeOut = false
      send({ type: 'comeOut' })
    }
    host.onReady()
  })

  ipcMain.on('overlay:interactive', (e, value: unknown) => {
    if (!fromOverlay(e) || typeof value !== 'boolean' || value === interactive) return
    interactive = value
    if (!alive()) return
    if (value) win!.setIgnoreMouseEvents(false)
    else win!.setIgnoreMouseEvents(true, { forward: true })
  })

  ipcMain.on('overlay:context', (e, target: unknown) => {
    if (!fromOverlay(e) || (target !== 'slime' && target !== 'room')) return
    const t: ContextTarget = target
    const openWebsite = { label: 'Open website', click: () => void shell.openExternal(websiteUrl(host.isPackaged)) }
    const sendHome = { label: t === 'room' ? 'Send slime home' : 'Send home', click: () => send({ type: 'sendHome' }) }
    const items =
      t === 'slime'
        ? [sendHome, { label: 'Show timer', enabled: host.timerAvailable(), click: () => host.showTimer() }, openWebsite]
        : [openWebsite, sendHome]
    Menu.buildFromTemplate(items).popup({ window: win! })
  })

  ipcMain.on('overlay:home-reached', (e) => {
    if (fromOverlay(e)) controller.hide() // the tray keeps running
  })
  ipcMain.on('overlay:open-website', (e) => {
    if (fromOverlay(e)) void shell.openExternal(websiteUrl(host.isPackaged))
  })
  ipcMain.on('overlay:show-timer', (e) => {
    if (fromOverlay(e) && host.timerAvailable()) host.showTimer()
  })

  // Follow display changes: size and position come from the work area, never the full display.
  const onDisplay = () => applyBounds()
  screen.on('display-metrics-changed', onDisplay)
  screen.on('display-added', onDisplay)
  screen.on('display-removed', onDisplay)

  const controller: OverlayController = {
    show() {
      if (!alive()) {
        create()
        return
      }
      if (!win!.isVisible()) {
        win!.showInactive()
        host.onVisibilityChange()
      }
      if (ready) send({ type: 'comeOut' })
      else pendingComeOut = true
    },
    hide() {
      if (alive() && win!.isVisible()) {
        win!.hide()
        host.onVisibilityChange()
      }
    },
    isVisible: () => alive() && win!.isVisible(),
    send,
    destroy() {
      if (alive()) win!.destroy()
      win = null
    },
  }
  return controller
}
