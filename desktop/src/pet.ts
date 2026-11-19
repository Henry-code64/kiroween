import { BrowserWindow, ipcMain, Menu, Notification, screen, systemPreferences } from 'electron'
import type { IpcMainEvent, WebContents } from 'electron'
import * as path from 'node:path'
import { pathToFileURL } from 'node:url'
import { clampToWorkArea, fallStep } from '../../src/core/petDrag'
import { DEFAULT_SNAPSHOT, isPetEvent, parsePetSnapshot } from '../../src/core/petSnapshot'
import type { PetSnapshot } from '../../src/core/petSnapshot'
import { groundY, maxX, minX, PET_SIZE, stepWalk } from '../../src/core/petWalk'
import type { Direction, WorkArea } from '../../src/core/petWalk'

const TICK_MS = 33 // about 30 updates per second
const SPEED_PX = 2 // pixels per tick, about 60 px per second
const JUMPSCARE_MS = 450 // 400ms lunge plus a short hold

export interface PetHost {
  /** Dev server URL, when running from `desktop:dev`. */
  devUrl: string | undefined
  /** Folder with the built web app (index.html, pet.html). */
  webDir: string
  getMain(): BrowserWindow | null
  showMain(): void
  hideMain(): void
  isQuitting(): boolean
  /** Applies the navigation and window-open rules to a window's contents. */
  lockDown(wc: WebContents): void
}

export interface PetController {
  isOut(): boolean
  popOut(): void
  /** Closes the pet window if it is open, shows the main window and tells the web app. */
  returnToRoom(): void
  destroy(): void
}

/**
 * The pet window. The main window is the source of truth for what the pet is doing (snapshots).
 * This module only handles window mechanics: creating, walking, falling, dragging, jumpscare.
 */
export function initPet(host: PetHost): PetController {
  let pet: BrowserWindow | null = null
  let snapshot: PetSnapshot = DEFAULT_SNAPSHOT
  let moving = false
  let lunge = false
  let fullscreen = false
  let lastViewKey = ''

  let workArea: WorkArea = { x: 0, y: 0, width: 0, height: 0 }
  let x = 0
  let y = 0
  let direction: Direction = 1
  let paused = false
  let dragging = false
  let dragOffset = { x: 0, y: 0 }
  let falling = false
  let fallSpeed = 0
  let lastBounds = ''
  let tickTimer: NodeJS.Timeout | undefined

  let jumpscaring = false
  let jumpscareTimer: NodeJS.Timeout | undefined
  let savedBounds: Electron.Rectangle | null = null
  let lastSeq = -1 // -1: no snapshot seen yet, the first one is only a baseline
  let lastDoneBubbleId = -1

  const alive = () => pet !== null && !pet.isDestroyed()
  const fromMain = (e: IpcMainEvent) => e.sender === host.getMain()?.webContents
  const fromPet = (e: IpcMainEvent) => alive() && e.sender === pet!.webContents
  const num = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) ? n : null)

  // ---------- view ----------
  function pushView(force = false): void {
    if (!alive()) return
    const view = { ...snapshot, moving, lunge, fullscreen }
    const key = JSON.stringify(view)
    if (!force && key === lastViewKey) return
    lastViewKey = key
    pet!.webContents.send('pet:snapshot', view)
  }

  function setMoving(value: boolean): void {
    if (moving === value) return
    moving = value
    pushView()
  }

  // ---------- position ----------
  function applyBounds(): void {
    if (!alive()) return
    // Always setBounds with integers and the fixed size. setPosition alone can change the
    // size on scaled Windows displays.
    const b = { x: Math.round(x), y: Math.round(y), width: PET_SIZE, height: PET_SIZE }
    const key = `${b.x},${b.y}`
    if (key === lastBounds) return
    lastBounds = key
    pet!.setBounds(b)
  }

  function refreshWorkArea(): void {
    workArea = screen.getPrimaryDisplay().workArea
    const c = clampToWorkArea(workArea, x, y)
    x = c.x
    y = falling || dragging ? c.y : groundY(workArea)
    applyBounds()
  }

  function tick(): void {
    if (!alive() || jumpscaring || dragging) return
    let isMoving = false
    const ground = groundY(workArea)
    if (falling) {
      const r = fallStep(y, ground, fallSpeed)
      y = r.y
      fallSpeed = r.velocity
      if (y >= ground) falling = false
    } else {
      y = ground
      const r = stepWalk({ workArea, x, direction, speed: SPEED_PX, state: snapshot.state, paused, seed: Math.random() })
      isMoving = snapshot.state === 'walk' && !r.pause && r.x !== x
      x = r.x
      direction = r.direction
      paused = r.pause
    }
    applyBounds()
    setMoving(isMoving)
  }

  // ---------- drag ----------
  function startDrag(sx: number, sy: number): void {
    if (!alive() || jumpscaring) return
    const b = pet!.getBounds()
    dragging = true
    falling = false
    dragOffset = { x: sx - b.x, y: sy - b.y }
    setMoving(false)
  }

  function dragMove(sx: number, sy: number): void {
    if (!dragging || !alive()) return
    const c = clampToWorkArea(workArea, sx - dragOffset.x, sy - dragOffset.y)
    x = c.x
    y = c.y
    applyBounds()
  }

  function endDrag(): void {
    if (!dragging) return
    dragging = false
    falling = y < groundY(workArea)
    fallSpeed = 0
  }

  // ---------- jumpscare ----------
  function endJumpscare(): void {
    if (jumpscareTimer) clearTimeout(jumpscareTimer)
    jumpscareTimer = undefined
    if (!jumpscaring) return
    lunge = false
    fullscreen = false
    if (alive()) {
      pushView()
      if (savedBounds) pet!.setBounds(savedBounds)
      pet!.setIgnoreMouseEvents(false)
    }
    savedBounds = null
    lastBounds = ''
    jumpscaring = false
  }

  function jumpscare(): void {
    if (!alive() || jumpscaring) return
    // Respect the system setting: no sudden full-screen motion for people who turned it off.
    if (systemPreferences.getAnimationSettings().prefersReducedMotion) return
    jumpscaring = true
    dragging = false
    moving = false
    savedBounds = pet!.getBounds()
    const display = screen.getDisplayMatching(savedBounds)
    pet!.setBounds(display.bounds)
    pet!.setIgnoreMouseEvents(true)
    fullscreen = true
    lunge = true
    pushView()
    jumpscareTimer = setTimeout(endJumpscare, JUMPSCARE_MS)
  }

  // ---------- notifications ----------
  function notifyIfDone(s: PetSnapshot): void {
    const b = s.bubble
    if (!b || b.kind !== 'done' || b.id === lastDoneBubbleId) return
    lastDoneBubbleId = b.id
    const main = host.getMain()
    const seen = main && main.isVisible() && main.isFocused()
    if (seen || !Notification.isSupported()) return
    // The chime plays from the main window, so the notification stays silent.
    const n = new Notification({ title: 'Study Slime', body: b.text, silent: true })
    n.on('click', () => host.showMain())
    n.show()
  }

  // ---------- window ----------
  function petUrl(): string {
    return host.devUrl ? new URL('/pet.html', host.devUrl).href : pathToFileURL(path.join(host.webDir, 'pet.html')).href
  }

  function onClosed(): void {
    if (tickTimer) clearInterval(tickTimer)
    tickTimer = undefined
    if (jumpscareTimer) clearTimeout(jumpscareTimer)
    jumpscareTimer = undefined
    pet = null
    moving = false
    lunge = false
    fullscreen = false
    jumpscaring = false
    dragging = false
    falling = false
    savedBounds = null
    lastViewKey = ''
    lastBounds = ''
    if (host.isQuitting()) return
    // The pet window went away (menu, button or error): bring the slime back to the room.
    host.showMain()
    host.getMain()?.webContents.send('tray:command', 'return-slime')
  }

  function popOut(): void {
    if (alive()) return
    workArea = screen.getPrimaryDisplay().workArea
    x = Math.round((minX(workArea) + maxX(workArea)) / 2)
    y = groundY(workArea)
    direction = Math.random() < 0.5 ? 1 : -1
    paused = false
    falling = false
    lastBounds = ''

    pet = new BrowserWindow({
      x,
      y,
      width: PET_SIZE,
      height: PET_SIZE,
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      hasShadow: false,
      resizable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      alwaysOnTop: true,
      skipTaskbar: true,
      focusable: false, // never steal keyboard focus from what the user is studying in
      enableLargerThanScreen: true, // lets the jumpscare window cover the macOS menu bar
      show: false,
      title: 'Study Slime pet',
      webPreferences: {
        preload: path.join(__dirname, 'pet-preload.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        backgroundThrottling: false,
      },
    })
    const win = pet
    win.setAlwaysOnTop(true, 'screen-saver')
    if (process.platform === 'darwin') win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
    host.lockDown(win.webContents)

    win.webContents.on('context-menu', () => {
      Menu.buildFromTemplate([
        { label: 'Return to room', click: () => returnToRoom() },
        { label: 'Open Study Slime', click: () => host.showMain() },
      ]).popup({ window: win })
    })
    win.webContents.on('did-finish-load', () => pushView(true))
    win.webContents.on('did-fail-load', () => {
      if (!win.isDestroyed()) win.close()
    })
    win.once('ready-to-show', () => {
      win.showInactive() // does not take focus
      host.hideMain()
    })
    win.on('closed', onClosed)

    tickTimer = setInterval(tick, TICK_MS)
    void win.loadURL(petUrl())
  }

  function returnToRoom(): void {
    if (alive()) {
      pet!.close() // onClosed shows the main window and tells the web app
      return
    }
    host.showMain()
    host.getMain()?.webContents.send('tray:command', 'return-slime')
  }

  // ---------- IPC ----------
  ipcMain.on('pet:pop-out', (e) => {
    if (fromMain(e)) popOut()
  })
  ipcMain.on('pet:return', (e) => {
    if (fromMain(e)) returnToRoom()
  })
  ipcMain.on('pet:update', (e, raw: unknown) => {
    if (!fromMain(e)) return
    const s = parsePetSnapshot(raw)
    if (!s) return
    notifyIfDone(s)
    // The first snapshot is a baseline. The jumpscare needs a later increase, and never in Gentle mode.
    if (lastSeq >= 0 && s.jumpscareSeq > lastSeq && !s.gentle) jumpscare()
    lastSeq = s.jumpscareSeq
    snapshot = s
    pushView()
  })
  ipcMain.on('pet:event', (e, name: unknown) => {
    if (!fromPet(e) || !isPetEvent(name)) return
    if (name === 'returnRequested') returnToRoom()
    else if (name === 'openAppRequested') host.showMain()
    host.getMain()?.webContents.send('pet:event', name)
  })
  ipcMain.on('pet:drag-start', (e, sx: unknown, sy: unknown) => {
    const a = num(sx)
    const b = num(sy)
    if (fromPet(e) && a !== null && b !== null) startDrag(a, b)
  })
  ipcMain.on('pet:drag-move', (e, sx: unknown, sy: unknown) => {
    const a = num(sx)
    const b = num(sy)
    if (fromPet(e) && a !== null && b !== null) dragMove(a, b)
  })
  ipcMain.on('pet:drag-end', (e) => {
    if (fromPet(e)) endDrag()
  })

  const onDisplayChange = () => {
    if (alive()) refreshWorkArea()
  }
  screen.on('display-metrics-changed', onDisplayChange)
  screen.on('display-added', onDisplayChange)
  screen.on('display-removed', onDisplayChange)

  return {
    isOut: alive,
    popOut,
    returnToRoom,
    destroy() {
      if (!alive()) return
      endJumpscare()
      pet!.destroy()
    },
  }
}
