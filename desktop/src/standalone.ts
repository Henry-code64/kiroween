import { app, BrowserWindow, dialog, ipcMain, Menu, nativeImage, shell, Tray } from 'electron'
import type { IpcMainEvent } from 'electron'
import * as fs from 'node:fs'
import * as path from 'node:path'
import type { AppContext } from './companion'
import { isSessionRunning, sanitizeTooltip, shouldHideOnClose, DEFAULT_TOOLTIP } from './helpers'
import { fromOwnContent, lockDown, setupSecurity } from './security'

/**
 * Standalone mode (--standalone): the old Electron window that loads the web app itself.
 * Kept for development and for platforms the companion does not support (Linux).
 */
export function startStandalone(ctx: AppContext): void {
  let win: BrowserWindow | null = null
  let tray: Tray | null = null
  let sessionRunning = false
  let quitting = false

  function showWindow(): void {
    if (!win) return
    if (win.isMinimized()) win.restore()
    win.show()
    win.focus()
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
        autoplayPolicy: 'no-user-gesture-required',
      },
    })
    win.removeMenu()
    lockDown(win.webContents, ctx.appBase)
    win.on('close', (event) => {
      if (shouldHideOnClose(sessionRunning, quitting)) {
        event.preventDefault()
        win?.hide()
      }
    })
    win.on('closed', () => {
      win = null
    })
    if (ctx.devUrl) void win.loadURL(ctx.devUrl)
    else void win.loadFile(ctx.indexFile)
  }

  function createTray(): void {
    const icon = nativeImage.createFromPath(path.join(__dirname, '..', 'assets', 'tray.png'))
    tray = new Tray(process.platform === 'darwin' ? icon.resize({ width: 18, height: 18 }) : icon)
    tray.setToolTip(DEFAULT_TOOLTIP)
    tray.setContextMenu(
      Menu.buildFromTemplate([
        { label: 'Open Study Slime', click: showWindow },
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

  app.on('second-instance', showWindow)
  app.on('before-quit', () => {
    quitting = true
  })
  app.on('window-all-closed', () => app.quit())
  app.on('activate', showWindow)

  void app.whenReady().then(() => {
    if (!ctx.devUrl && !fs.existsSync(ctx.indexFile)) {
      dialog.showErrorBox('Study Slime', 'The web app is not built. Run "npm run desktop:web" first.')
      app.quit()
      return
    }
    Menu.setApplicationMenu(null)
    setupSecurity({ appBase: ctx.appBase, devHost: ctx.devHost }, true)
    ipcMain.on('tray:set-tooltip', (event: IpcMainEvent, text: unknown) => {
      if (!fromOwnContent(event, ctx.appBase)) return
      const tooltip = sanitizeTooltip(text)
      sessionRunning = isSessionRunning(tooltip) // an empty tooltip means "no session running"
      tray?.setToolTip(tooltip || DEFAULT_TOOLTIP)
    })
    createWindow()
    createTray()
  })
}

export { shell }
