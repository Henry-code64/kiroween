import '@fontsource/atkinson-hyperlegible/latin-400.css'
import '@fontsource/atkinson-hyperlegible/latin-700.css'
import './overlay.css'
import { INITIAL_CLICK_STATE, registerClick } from '../core/clickReaction'
import { hitTest, INITIAL_INTERACTIVE, interactiveStep, releaseDelay, SLIME_HIT_MARGIN } from '../core/hitTest'
import type { HitTarget } from '../core/hitTest'
import type { OverlayMessage } from '../core/overlayMessages'
import { snapshotRemainingSeconds } from '../core/desktopLink'
import type { SnapshotTimer } from '../core/desktopLink'
import { formatTrayTooltip } from '../core/trayTooltip'
import { logicalSize, PIXEL_SCALE, REST_FEET, ROOM_ART, ROOM_SCALE, roomBoxCss, SLIME_ROOM_SCALE, SLIME_SCALE } from '../core/overlayLayout'
import type { WorkSize } from '../core/overlayLayout'
import type { Rect, Vec } from '../core/roam'
import { roomDef } from '../core/room'
import { ROOM_VIEW, roomDrawList } from '../core/roomLayout'
import type { Snapshot } from '../core/desktopLink'
import { drawBackScenery, drawFrontWalls } from '../room/roomScenery'
import { spriteImage } from '../room/roomSprites'
import { drawNightLight, lampCentres } from '../room/nightLight'
import { drawArtSlime, drawBook, drawZ } from '../room/slimeCanvas'
import { preloadSlime } from '../room/slimeArt'
import { frameAt, initBlink, stepBlink } from '../core/overlayAnim'
import type { BlinkState } from '../core/overlayAnim'
import { overlayLook } from '../core/overlayLook'
import { frameDt, loopDelay, slimeDrawRect } from '../core/overlayLoop'
import { makeRng } from '../core/rng'
import { nextTalkDelayMs, pokeLine, talkLine } from '../core/petTalk'
import { SlimeActor } from './actor'

const NOT_CONNECTED_BUBBLE = 'Boo! Ready to study?'
const ROOM_BUBBLE = 'Edit room on the website'
const ROOM_BUBBLE_MS = 6000
const BUBBLE_MS = 3000
const DRAG_START_PX = 4
const HOP_PX = 2 // logical pixels
const BOOK_GAP = 28
const FIRST_TALK_MS = 15000
const TALK_BUBBLE_MS = 5000
/** Height of the small slime in the corner room (CSS px), so its bubble sits over its head. */
const ROOM_HEAD_PX = 40

interface Debug {
  actor: SlimeActor
  bubbleText(): string
  boxCss(): Rect | null
  work(): WorkSize
  pointer(): { sent: boolean; press: boolean; held: boolean; mouse: Vec | null; hit: string | null }
}
declare global {
  interface Window {
    __slimeDebug?: Debug
  }
}

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const stage = $<HTMLCanvasElement>('stage')
const roomCanvas = $<HTMLCanvasElement>('room')
const bubbleEl = $<HTMLButtonElement>('bubble')
const stageCtx = stage.getContext('2d')!
const roomCtx = roomCanvas.getContext('2d')!
const bridge = window.overlayBridge

let work: WorkSize = { w: window.innerWidth, h: window.innerHeight }
let actor = new SlimeActor(work, Date.now(), () => bridge?.homeReached())
let roomBase: HTMLCanvasElement | null = null
let clicks = INITIAL_CLICK_STATE
/** action 'website': clicking the bubble opens the website to edit the room. Otherwise it shows the timer. */
let bubble: { text: string; until: number; anchor: 'slime' | 'room'; action?: 'website' } | null = null
let lastKey = ''
let lastRoomKey = ''
let lastBubbleKey = ''
let press: { x: number; y: number; dragging: boolean } | null = null
let mouse: Vec | null = null
let interactive = INITIAL_INTERACTIVE
let sentInteractive = false
let lastTime: number | null = null
let running = false
let timer: number | undefined
let releaseTimer: number | undefined
let blinkingNow = false
const rng = makeRng(Date.now())
let blink: BlinkState = initBlink(performance.now(), rng)
let lastDraw: { feet: Vec; scale: number; hop: number } | null = null
let connected = false
let timerSnap: SnapshotTimer | null = null
let roomSnap: Snapshot['room'] | null = null

// ---------- layout and canvases ----------
function layout(): void {
  const l = logicalSize(work)
  stage.width = l.w
  stage.height = l.h
  stageCtx.clearRect(0, 0, stage.width, stage.height)
  lastDraw = null
  stage.style.left = '0'
  stage.style.top = '0'
  stage.style.width = `${l.w * PIXEL_SCALE}px`
  stage.style.height = `${l.h * PIXEL_SCALE}px`

  const b = roomBoxCss(work)
  roomCanvas.width = ROOM_ART.w * ROOM_SCALE
  roomCanvas.height = ROOM_ART.h * ROOM_SCALE
  roomCanvas.style.left = `${b.x}px`
  roomCanvas.style.top = `${b.y}px`
  roomCanvas.style.width = `${b.w}px`
  roomCanvas.style.height = `${b.h}px`

  roomBase = document.createElement('canvas')
  roomBase.width = roomCanvas.width
  roomBase.height = roomCanvas.height
  buildRoom()
  lastKey = ''
  lastRoomKey = ''
}

/** The website room (or the empty default) at scale 1 on one offscreen canvas, scaled once into roomBase. */
function buildRoom(): void {
  if (!roomBase) return
  const off = document.createElement('canvas')
  off.width = ROOM_VIEW.w
  off.height = ROOM_VIEW.h
  const ctx = off.getContext('2d')!
  ctx.imageSmoothingEnabled = false
  const wall = roomDef(roomSnap?.wallStyle ?? '')?.style ?? 'sage'
  const floor = roomDef(roomSnap?.floorStyle ?? '')?.style ?? 'oak'
  drawBackScenery(ctx, wall, floor)
  const placed = (roomSnap?.placed ?? []).map((p) => ({ id: p.id, x: p.x, y: p.y, rot: p.rot }))
  const ops = roomDrawList({ placedItems: placed })
  for (const op of ops) {
    const img = spriteImage(op.sprite, onRoomSprite)
    if (img) ctx.drawImage(img, op.x, op.y)
  }
  drawFrontWalls(ctx, wall)
  drawNightLight(ctx, lampCentres(ops), '#1B1230', '#F6B25A')
  const base = roomBase.getContext('2d')!
  base.setTransform(1, 0, 0, 1, 0, 0)
  base.imageSmoothingEnabled = false
  base.clearRect(0, 0, roomBase.width, roomBase.height)
  base.drawImage(off, ROOM_ART.x, ROOM_ART.y, ROOM_ART.w, ROOM_ART.h, 0, 0, roomCanvas.width, roomCanvas.height)
}

function onRoomSprite(): void {
  buildRoom()
  lastRoomKey = ''
  wake()
}

// ---------- drawing ----------
function render(now: number): void {
  const pose = actor.pose(now)
  const reduced = actor.reducedMotion
  const frameNo = frameAt(now, reduced)
  const front = pose.look === 'downLeft' || pose.look === 'downRight'
  const canBlink = pose.faceKind === 'idle' || pose.faceKind === 'happy'
  const b = stepBlink(blink, now, rng, !reduced && canBlink && front)
  blink = b.state
  blinkingNow = b.blinking
  const look = overlayLook(pose.faceKind, pose.look, frameNo, { held: pose.held, blinking: b.blinking })
  const hop = !reduced && pose.hop && Math.floor(now / 180) % 2 === 1 ? HOP_PX : 0
  const zFrame = Math.floor(now / 700) % 3
  const state = actor.effectiveState(now)
  const book = state === 'study' && pose.sitting

  const key = [
    pose.inside ? 'in' : Math.round(pose.feet.x),
    pose.inside ? '' : Math.round(pose.feet.y),
    pose.scale.toFixed(2),
    look.layers.join(),
    look.mirror ? 'm' : '',
    hop,
    book ? 'book' : '',
  ].join('|')
  if (key !== lastKey) {
    lastKey = key
    if (lastDraw) {
      const r = slimeDrawRect(lastDraw.feet, lastDraw.scale, lastDraw.hop)
      stageCtx.clearRect(r.x, r.y, r.w, r.h)
      lastDraw = null
    }
    if (!pose.inside) {
      const scale = pose.scale * SLIME_SCALE
      const feet = { x: pose.feet.x, y: pose.feet.y }
      drawArtSlime(stageCtx, look, feet.x, feet.y - hop, scale, redraw)
      if (book) drawBook(stageCtx, feet.x, feet.y, look.mirror ? 1 : -1, SLIME_SCALE, BOOK_GAP)
      lastDraw = { feet, scale, hop }
    }
  }

  const roomFeet = { x: pose.feet.x * PIXEL_SCALE - roomBoxCss(work).x, y: pose.feet.y * PIXEL_SCALE - roomBoxCss(work).y }
  const roomLook = pose.sleeping ? null : overlayLook(pose.faceKind, pose.look, frameNo, { held: false, blinking: b.blinking })
  const roomKey = pose.inside
    ? `in|${zFrame}|${frameNo}|${pose.sleeping ? 'z' : `${Math.round(roomFeet.x)},${Math.round(roomFeet.y)},${roomLook?.layers.join()},${roomLook?.mirror ? 'm' : ''}`}`
    : 'out'
  if (roomKey !== lastRoomKey && roomBase) {
    lastRoomKey = roomKey
    roomCtx.imageSmoothingEnabled = false
    roomCtx.clearRect(0, 0, roomCanvas.width, roomCanvas.height)
    roomCtx.drawImage(roomBase, 0, 0)
    if (pose.inside && roomLook) {
      drawArtSlime(roomCtx, roomLook, Math.round(roomFeet.x), Math.round(roomFeet.y), SLIME_ROOM_SCALE * ROOM_SCALE, redraw)
    } else if (pose.inside) {
      const rest = roomFeetInCanvas()
      const sleepLook = overlayLook('closed', 'downLeft', frameNo, { held: false, blinking: false })
      drawArtSlime(roomCtx, sleepLook, rest.x, rest.y, SLIME_ROOM_SCALE * ROOM_SCALE, redraw)
      drawZ(roomCtx, rest.x + 8 * ROOM_SCALE, rest.y - 30, zFrame)
    }
  }
}

function redraw(): void {
  lastKey = ''
  lastRoomKey = ''
}

function roomFeetInCanvas(): Vec {
  // REST_FEET in room pixels, relative to the cropped canvas.
  return { x: (REST_FEET.x - ROOM_ART.x) * ROOM_SCALE, y: (REST_FEET.y - ROOM_ART.y) * ROOM_SCALE }
}

// ---------- bubble ----------
function showBubble(text: string, ms: number, anchor: 'slime' | 'room' = 'slime', action?: 'website'): void {
  bubble = { text, until: performance.now() + ms, anchor, action }
  lastBubbleKey = ''
}

function updateBubble(now: number): boolean {
  if (bubble && now >= bubble.until) bubble = null
  if (!bubble) {
    if (!bubbleEl.hidden) bubbleEl.hidden = true
    lastBubbleKey = ''
    return false
  }
  if (bubbleEl.hidden) bubbleEl.hidden = false
  if (bubbleEl.textContent !== bubble.text) bubbleEl.textContent = bubble.text
  bubbleEl.classList.toggle('bubble--action', bubble.action === 'website')
  const b = actor.box()
  let ax: number
  let ay: number
  const pose = actor.pose(now)
  if (bubble.anchor === 'slime' && pose.inside) {
    // Inside the corner room: over the slime's head there, not over the room.
    ax = pose.feet.x * PIXEL_SCALE
    ay = pose.feet.y * PIXEL_SCALE - ROOM_HEAD_PX
  } else if (bubble.anchor === 'room' || !b) {
    const r = roomBoxCss(work)
    ax = r.x + r.w / 2
    ay = r.y
  } else {
    ax = (b.x + b.w / 2) * PIXEL_SCALE
    ay = b.y * PIXEL_SCALE
  }
  const w = bubbleEl.offsetWidth
  const h = bubbleEl.offsetHeight
  const left = Math.round(Math.min(work.w - w - 4, Math.max(4, ax - w / 2)))
  const top = Math.round(Math.max(4, ay - h - 8))
  const k = `${left},${top}`
  if (k !== lastBubbleKey) {
    lastBubbleKey = k
    bubbleEl.style.transform = `translate(${left}px, ${top}px)`
  }
  return true
}

// ---------- talk lines ----------
function minutesLeft(): number | undefined {
  const t = timerSnap
  if (!connected || !t || (t.phase !== 'study' && t.phase !== 'break')) return undefined
  return Math.max(0, Math.ceil(snapshotRemainingSeconds(t, Date.now()) / 60))
}

/** One setTimeout chain: say a line unless a bubble is up or the slime is held, then schedule the next. */
function talk(): void {
  const now = performance.now()
  const busy = (bubble !== null && now < bubble.until) || actor.held
  if (!busy) {
    const line = talkLine(new Date(), { state: actor.effectiveState(now), minutesLeft: minutesLeft() }, rng)
    showBubble(line, TALK_BUBBLE_MS, 'slime')
    wake()
  }
  window.setTimeout(talk, nextTalkDelayMs(rng))
}

// ---------- timer label above the slime ----------
const petTimerEl = document.createElement('div')
petTimerEl.id = 'pet-timer'
petTimerEl.hidden = true
document.body.appendChild(petTimerEl)
let lastPetTimerText = ''
let lastPetTimerPos = ''

function petTimerText(): string {
  const t = timerSnap
  if (!connected || !t || (t.phase !== 'study' && t.phase !== 'break')) return ''
  const s = Math.max(0, Math.ceil(snapshotRemainingSeconds(t, Date.now())))
  const mm = String(Math.floor(s / 60)).padStart(2, '0')
  const ss = String(s % 60).padStart(2, '0')
  return `${mm}:${ss}${t.paused ? ' paused' : ''}`
}

function updatePetTimer(): void {
  const text = petTimerText()
  const b = text ? actor.box() : null
  if (!text || !b) {
    if (!petTimerEl.hidden) petTimerEl.hidden = true
    lastPetTimerText = ''
    lastPetTimerPos = ''
    return
  }
  if (petTimerEl.hidden) petTimerEl.hidden = false
  if (text !== lastPetTimerText) {
    lastPetTimerText = text
    petTimerEl.textContent = text
  }
  const w = petTimerEl.offsetWidth
  const h = petTimerEl.offsetHeight
  const left = Math.round(Math.min(work.w - w - 4, Math.max(4, (b.x + b.w / 2) * PIXEL_SCALE - w / 2)))
  const top = Math.round(Math.max(4, b.y * PIXEL_SCALE - h - 4))
  const k = `${left},${top}`
  if (k !== lastPetTimerPos) {
    lastPetTimerPos = k
    petTimerEl.style.transform = `translate(${left}px, ${top}px)`
  }
}

// ---------- hit testing and click-through ----------
function targets(): HitTarget[] {
  const list: HitTarget[] = []
  if (!bubbleEl.hidden) {
    const r = bubbleEl.getBoundingClientRect()
    list.push({ id: 'bubble', rect: { x: r.x, y: r.y, w: r.width, h: r.height } })
  }
  const b = actor.box()
  if (b) {
    list.push({
      id: 'slime',
      rect: { x: b.x * PIXEL_SCALE, y: b.y * PIXEL_SCALE, w: b.w * PIXEL_SCALE, h: b.h * PIXEL_SCALE },
      margin: SLIME_HIT_MARGIN,
    })
  }
  list.push({ id: 'room', rect: roomBoxCss(work) })
  return list
}

function evalInteractive(now: number): void {
  const hit = mouse ? hitTest(mouse, targets()) : null
  // Stay clickable for the whole press: the slime may walk out from under the cursor, and if the
  // window went click-through mid-press the release would never arrive and the press would stick.
  const over = actor.held || press !== null || hit !== null
  interactive = interactiveStep(interactive, over, now)
  // One-shot timer for the end of the 100 ms hold, instead of polling.
  window.clearTimeout(releaseTimer)
  releaseTimer = undefined
  if (interactive.interactive && !over) {
    releaseTimer = window.setTimeout(() => evalInteractive(performance.now()), releaseDelay(interactive, now) ?? 0)
  }
  if (interactive.interactive !== sentInteractive) {
    sentInteractive = interactive.interactive
    bridge?.setInteractive(sentInteractive)
  }
  document.body.classList.toggle('over-slime', hit === 'slime' && !actor.held)
  document.body.classList.toggle('dragging', actor.held)
}

const toLogical = (e: { clientX: number; clientY: number }): Vec => ({ x: e.clientX / PIXEL_SCALE, y: e.clientY / PIXEL_SCALE })
const toCss = (e: { clientX: number; clientY: number }): Vec => ({ x: e.clientX, y: e.clientY })

window.addEventListener('mousemove', (e) => {
  wake()
  mouse = toCss(e)
  evalInteractive(performance.now())
})
document.addEventListener('mouseleave', () => {
  mouse = null
  evalInteractive(performance.now())
})

// ---------- input ----------
/** "24:10 left", or a note when nothing is running. The time comes from the website's end time. */
function timeLeftText(): string {
  const t = timerSnap
  if (!t || t.phase === 'idle') return t?.breakPending ? 'Session done. Take a break?' : 'No session running'
  const left = formatTrayTooltip(snapshotRemainingSeconds(t, Date.now()))
  return t.paused ? `${left} (paused)` : left
}

function slimeClicked(now: number): void {
  const r = registerClick(clicks, Date.now())
  clicks = r.state
  if (r.rapid) {
    actor.react('dizzy', now)
    return
  }
  if (!actor.isReacting(now, 'dizzy')) actor.react('happy', now)
  // A session running: show its timer some of the time; otherwise a giggle or the clock.
  const running = timerSnap !== null && timerSnap.phase !== 'idle'
  showBubble(running && rng() < 0.4 ? timeLeftText() : pokeLine(new Date(), { state: actor.effectiveState(now), minutesLeft: minutesLeft() }, rng), BUBBLE_MS, 'slime')
}

window.addEventListener('pointerdown', (e) => {
  wake()
  if (e.button !== 0) return
  mouse = toCss(e)
  const hit = hitTest(mouse, targets())
  if (hit === 'slime') {
    press = { x: e.clientX, y: e.clientY, dragging: false }
    $('root').setPointerCapture(e.pointerId)
  } else if (hit === 'room') {
    showBubble(ROOM_BUBBLE, ROOM_BUBBLE_MS, 'room', 'website')
  }
})

window.addEventListener('pointermove', (e) => {
  if (!press) return
  if ((e.buttons & 1) === 0) {
    // The button is up but the release never reached us (for example it happened in another
    // window). End the press here so it can never hang.
    const wasDrag = press.dragging
    press = null
    if (wasDrag) actor.drop()
    return
  }
  if (!press.dragging) {
    if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < DRAG_START_PX) return
    if (!actor.grab(toLogical({ clientX: press.x, clientY: press.y }))) {
      press = null
      return
    }
    press.dragging = true
    bubble = null
  }
  actor.dragTo(toLogical(e))
})

function endPress(e: PointerEvent): void {
  if (!press) return
  const wasDrag = press.dragging
  press = null
  if ($('root').hasPointerCapture(e.pointerId)) $('root').releasePointerCapture(e.pointerId)
  if (wasDrag) actor.drop()
  else slimeClicked(performance.now())
}
window.addEventListener('pointerup', endPress)
window.addEventListener('pointercancel', endPress)


window.addEventListener('contextmenu', (e) => {
  e.preventDefault()
  const hit = hitTest(toCss(e), targets())
  if (hit === 'slime') bridge?.showContextMenu('slime')
  else if (hit === 'room') bridge?.showContextMenu('room')
})

bubbleEl.addEventListener('click', () => {
  const action = bubble?.action
  bubble = null
  if (action === 'website') bridge?.openWebsite()
  else bridge?.showTimer()
})

// ---------- loop ----------
function frame(): void {
  const now = performance.now()
  const dt = frameDt(lastTime, now)
  lastTime = now
  actor.update(dt, now)
  evalInteractive(now)
  render(now)
  const bubbleOn = updateBubble(now)
  updatePetTimer()
  const delay = loopDelay({
    animating: actor.animating(now),
    bubbleOn,
    blinking: blinkingNow,
    atHome: actor.atHome,
    hidden: document.visibilityState === 'hidden',
  })
  if (delay === null) {
    running = false
    lastTime = null
    return
  }
  timer = window.setTimeout(frame, delay)
}

/** Restart the loop after it stopped (at home and hidden). Does nothing while it runs. */
function wake(): void {
  if (running) return
  running = true
  lastTime = null
  window.clearTimeout(timer)
  frame()
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') wake()
})

// ---------- reduced motion ----------
const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
actor.reducedMotion = reduceQuery.matches
reduceQuery.addEventListener('change', () => {
  actor.reducedMotion = reduceQuery.matches
  lastKey = ''
  lastRoomKey = ''
  wake()
})

// ---------- messages from the main process ----------
function handle(m: OverlayMessage): void {
  switch (m.type) {
    case 'init':
      work = m.work
      actor = new SlimeActor(work, Date.now(), () => bridge?.homeReached())
      actor.view.roamWhileStudying = m.roamWhileStudying
      actor.reducedMotion = reduceQuery.matches
      actor.setPlacements((roomSnap?.placed ?? []).map((p) => ({ id: p.id, x: p.x, y: p.y, rot: p.rot })))
      layout()
      showBubble(NOT_CONNECTED_BUBBLE, 6000)
      if (m.debug) installDebug()
      break
    case 'work':
      work = m.work
      actor.setWork(work)
      layout()
      break
    case 'view':
      actor.setView(m.state)
      break
    case 'settings':
      actor.view.roamWhileStudying = m.roamWhileStudying
      break
    case 'sendHome':
      actor.sendHome()
      break
    case 'comeOut':
      actor.comeOut()
      if (!connected) showBubble(NOT_CONNECTED_BUBBLE, 6000)
      break
    case 'link':
      connected = m.connected
      if (m.closed) showBubble('Website closed', 6000)
      break
    case 'timer':
      timerSnap = m.timer
      break
    case 'room':
      roomSnap = m.room
      actor.setPlacements((m.room?.placed ?? []).map((p) => ({ id: p.id, x: p.x, y: p.y, rot: p.rot })))
      buildRoom()
      lastRoomKey = ''
      break
    case 'bubble':
      showBubble(m.text, m.ms)
      break
  }
  wake()
}

function installDebug(): void {
  window.__slimeDebug = {
    actor,
    bubbleText: () => (bubble ? bubble.text : ''),
    boxCss: () => {
      const b = actor.box()
      return b && { x: b.x * PIXEL_SCALE, y: b.y * PIXEL_SCALE, w: b.w * PIXEL_SCALE, h: b.h * PIXEL_SCALE }
    },
    work: () => work,
    pointer: () => ({ sent: sentInteractive, press: press !== null, held: actor.held, mouse, hit: mouse ? hitTest(mouse, targets()) : null }),
  }
}

if (bridge) {
  bridge.onMessage(handle)
} else {
  // Plain browser (development preview): run on the window size.
  handle({ type: 'init', work, debug: new URLSearchParams(location.search).has('debug'), demo: true, roamWhileStudying: false })
}
preloadSlime(redraw)
wake()
window.setTimeout(talk, FIRST_TALK_MS)
