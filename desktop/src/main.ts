import { app, BrowserWindow, dialog, ipcMain, Menu, nativeImage, session, shell, Tray } from 'electron'
import type { IpcMainEvent, WebContents } from 'electron'
import * as fs from 'node:fs'
import * as path from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  DEFAULT_TOOLTIP,
  isAllowedPermission,
  isAllowedRequest,
  isExternalWebUrl,
  isOwnUrl,
  isSessionRunning,
  sanitizeTooltip,
  shouldHideOnClose,
} from './helpers'
import { initPet } from './pet'
import type { PetController } from './pet'

// Keep the timer and webcam focus detection running while minimised or hidden to the tray.
// These must be set before the app is ready.
app.commandLine.appendSwitch('disable-renderer-backgrounding')
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows')
if (process.platform === 'win32') {
  app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion')
}

const DEV_URL = process.env.STUDY_SLIME_DEV_URL // set by `npm run desktop:dev`
const WEB_DIR = path.join(__dirname, '..', 'web-dist')
const INDEX_FILE = path.join(WEB_DIR, 'index.html')
/** Our own content: the dev server origin, or the built web app folder. */
const APP_BASE = DEV_URL ? new URL(DEV_URL).origin + '/' : pathToFileURL(WEB_DIR + path.sep).href
const DEV_HOST = DEV_URL ? new URL(DEV_URL).host : undefined

let win: BrowserWindow | null = null
let petCtl: PetController | null = null
let tray: Tray | null = null
let sessionRunning = false
let quitting = false

function showWindow(): void {
  if (!win) return
  if (win.isMinimized()) win.restore()
  win.show()
  win.focus()
}

/** External links open in the system browser. Nothing else may open a window or navigate away. */
function lockDown(wc: WebContents): void {
  wc.setWindowOpenHandler(({ url }) => {
    if (isExternalWebUrl(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  wc.on('will-navigate', (event, url) => {
    if (isOwnUrl(url, APP_BASE)) return
    event.preventDefault()
    if (isExternalWebUrl(url)) void shell.openExternal(url)
  })
}

function createWindow(): void {
  win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: '#1B1230',
    title: 'Study Slime',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
      // The chime and later the whisper audio must play without a click, also while hidden.
      autoplayPolicy: 'no-user-gesture-required',
    },
  })
  win.removeMenu()

  lockDown(win.webContents)

  win.on('close', (event) => {
    // Also hide (not quit) while the slime is popped out, so it does not vanish.
    if (shouldHideOnClose(sessionRunning || (petCtl?.isOut() ?? false), quitting)) {
      event.preventDefault()
      win?.hide()
    }
  })
  win.on('closed', () => {
    win = null
  })

  if (DEV_URL) void win.loadURL(DEV_URL)
  else void win.loadFile(INDEX_FILE)
}

function createTray(): void {
  const icon = nativeImage.createFromPath(path.join(__dirname, '..', 'assets', 'tray.png'))
  tray = new Tray(process.platform === 'darwin' ? icon.resize({ width: 18, height: 18 }) : icon)
  tray.setToolTip(DEFAULT_TOOLTIP)
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Open Study Slime', click: showWindow },
      {
        label: 'Return slime to room',
        click: () => petCtl?.returnToRoom(),
      },
      { type: 'separator' },
      {
        label: 'Quit',
        click: () => {
          quitting = true
          app.quit()
        },
      },
    ]),
  )
  tray.on('click', showWindow)
}

function setupSecurity(): void {
  const ses = session.defaultSession

  // Camera only, only for our own content.
  ses.setPermissionRequestHandler((wc, permission, callback, details) => {
    const types = 'mediaTypes' in details ? details.mediaTypes : undefined
    callback(isAllowedPermission(permission, types, details.requestingUrl || wc.getURL(), APP_BASE))
  })
  ses.setPermissionCheckHandler((wc, permission, requestingOrigin, details) => {
    const types = 'mediaType' in details && details.mediaType ? [details.mediaType] : undefined
    return isAllowedPermission(permission, types, requestingOrigin || wc?.getURL() || '', APP_BASE)
  })

  // No remote content.
  ses.webRequest.onBeforeRequest((details, callback) => {
    callback({ cancel: !isAllowedRequest(details.url, DEV_HOST) })
  })

  ipcMain.on('tray:set-tooltip', (event: IpcMainEvent, text: unknown) => {
    if (!isOwnUrl(event.senderFrame?.url ?? '', APP_BASE)) return
    const tooltip = sanitizeTooltip(text)
    // An empty tooltip means "no session running".
    sessionRunning = isSessionRunning(tooltip)
    tray?.setToolTip(tooltip || DEFAULT_TOOLTIP)
  })
}

if (process.platform === 'win32') app.setAppUserModelId('dev.studyslime.desktop') // needed for notifications

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', showWindow)
  app.on('before-quit', () => {
    quitting = true
    petCtl?.destroy()
  })
  app.on('window-all-closed', () => app.quit())
  app.on('activate', showWindow)

  void app.whenReady().then(() => {
    if (!DEV_URL && !fs.existsSync(INDEX_FILE)) {
      dialog.showErrorBox('Study Slime', 'The web app is not built. Run "npm run desktop:build" (or "npm run desktop:web") first.')
      app.quit()
      return
    }
    Menu.setApplicationMenu(null)
    setupSecurity()
    createWindow()
    petCtl = initPet({
      devUrl: DEV_URL,
      webDir: WEB_DIR,
      getMain: () => win,
      showMain: showWindow,
      hideMain: () => win?.hide(),
      isQuitting: () => quitting,
      lockDown,
    })
    createTray()
  })
}
