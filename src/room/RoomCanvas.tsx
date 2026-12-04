import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent, PointerEvent } from 'react'
import { Button } from '../components/Button'
import { ROOM_SIZE, cellsOf } from '../core/room'
import { ROOM_VIEW, roomDrawList, toGrid, toScreen } from '../core/roomLayout'
import type { DrawOp } from '../core/roomLayout'
import type { SaveData } from '../core/save'
import { roomDef } from '../core/room'
import type { Mood } from '../core/slime'
import { drawBackScenery, drawFrontWalls } from './roomScenery'
import { drawNightLight, lampCentres } from './nightLight'
import { CancelIcon, PlaceIcon, RotateIcon } from './EditIcons'
import { catalogItem } from '../core/game'
import { isOpaqueAt, spriteImage } from './roomSprites'
import { SLIME_ART, SLIME_PIVOT, SLIME_ROOM_SCALE, composeSlime, preloadSlime } from './slimeArt'
import { Graves } from './Graves'
import { useSlime } from './useSlime'
import type { SlimeView } from './useSlime'

// The load sequence plays once per page load, not on every return to Home.
let introPlayed = false

export type EditCommand = { move: [number, number] } | { rotate: true } | { remove: true }

interface Props {
  game: SaveData
  editing?: boolean
  selectedId?: string | null
  onSelect?: (id: string | null) => void
  /** Drag to a new first cell. The reducer refuses moves that do not fit. */
  onMoveTo?: (id: string, x: number, y: number) => void
  /** The selected item's toolbar (rotate, put away), and arrow keys, R and Delete in the room. */
  onKeyCommand?: (command: EditCommand) => void
  /** The slime's expression. */
  mood?: Mood
  /** The slime only walks while the timer runs. */
  walking?: boolean
  /** The slime is popped out on the desktop (desktop wrapper only). */
  slimeOut?: boolean
  onCallBack?: () => void
  /** Above 0 while the rift plays. A new value remounts it. */
  riftKey?: number
  onRiftEnd?: () => void
  /** How many lamps are off (the first ones from `lampCentres`). */
  lampsOff?: number
}

/**
 * The Cozy Interiors room: a fixed 8x8 tile floor, tall walls at the back, low walls at the front.
 * It is drawn at the art's own pixel size (ROOM_VIEW) and shown at the largest whole-number scale
 * that fits its box, so it follows window resizes while its size in tiles never changes.
 */
export function RoomCanvas({ game, editing = false, selectedId = null, onSelect, onMoveTo, onKeyCommand, mood = 'idle', walking = false, slimeOut = false, onCallBack, riftKey = 0, onRiftEnd, lampsOff = 0 }: Props) {
  const fit = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [scale, setScale] = useState(1)
  const [loaded, setLoaded] = useState(0) // bumps as sprites finish loading
  const [intro] = useState(() => !introPlayed)
  const [dpr, setDpr] = useState(() => window.devicePixelRatio || 1)
  const [drop, setDrop] = useState(() => (intro && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? -16 : 0))
  const showSlime = !editing && !slimeOut
  const slime = useSlime(game.placedItems, mood, game.wornItems, showSlime, walking)
  const drag = useRef<{ id: string; pointer: number; start: [number, number]; item: [number, number] } | null>(null)

  useEffect(() => {
    introPlayed = true
  }, [])

  // Intro: after the 600 ms lamp glow the slime drops in, 6 hard steps over 360 ms.
  useEffect(() => {
    if (drop === 0) return
    const timers = Array.from({ length: 6 }, (_, i) => setTimeout(() => setDrop(-16 + ((i + 1) * 16) / 6), 600 + i * 60))
    return () => timers.forEach(clearTimeout)
  }, [])

  useEffect(() => {
    const el = fit.current
    if (!el) return
    const update = () => {
      setScale(Math.max(1, Math.floor(Math.min(el.clientWidth / ROOM_VIEW.w, el.clientHeight / ROOM_VIEW.h))))
      setDpr(window.devicePixelRatio || 1)
    }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const ops = useMemo(() => roomDrawList(game), [game])
  const onSpriteLoad = useCallback(() => setLoaded((n) => n + 1), [])
  useEffect(() => preloadSlime(onSpriteLoad), [onSpriteLoad])
  const wallStyle = roomDef(game.wallStyle)?.style ?? 'sage'
  const floorStyle = roomDef(game.floorStyle)?.style ?? 'oak'

  // The canvas backing is the room view times the display scale and pixel ratio, so room pixels
  // and the slime's half-size pixels both land on whole device pixels.
  const k = scale * dpr
  useEffect(() => {
    const el = canvas.current
    const ctx = el?.getContext('2d')
    if (!el || !ctx) return
    const w = Math.round(ROOM_VIEW.w * k)
    const h = Math.round(ROOM_VIEW.h * k)
    if (el.width !== w) el.width = w
    if (el.height !== h) el.height = h
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, w, h)
    ctx.setTransform(k, 0, 0, k, 0, 0)
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(scenery(wallStyle, floorStyle), 0, 0)
    // The slime goes in front of anything whose far corner is not past its own.
    const slimeDepth = Math.max(...slime.cells.map(([x, y]) => x + y + 2))
    let slimeDrawn = !showSlime
    let gridDrawn = false
    for (const o of ops) {
      if (editing && !gridDrawn && o.layer > 0) {
        drawGrid(ctx)
        gridDrawn = true
      }
      if (!slimeDrawn && o.layer === 2 && o.depth > slimeDepth) {
        drawSlime(ctx, slime, drop, onSpriteLoad)
        slimeDrawn = true
      }
      const img = spriteImage(o.sprite, onSpriteLoad)
      if (img) ctx.drawImage(img, o.x, o.y)
    }
    if (editing && !gridDrawn) drawGrid(ctx)
    if (!slimeDrawn) drawSlime(ctx, slime, drop, onSpriteLoad)
    drawFrontWalls(ctx, wallStyle)
    const css = getComputedStyle(el)
    const lamps = lampCentres(ops)
    const lit = lamps.slice(lampsOff)
    drawNightLight(ctx, lit, css.getPropertyValue('--night').trim() || '#1B1230', css.getPropertyValue('--lamp').trim() || '#F6B25A', lamps.length > 0 && lit.length === 0)
    if (editing && selectedId) drawSelection(ctx, game, selectedId, getComputedStyle(el).getPropertyValue('--lamp').trim() || '#f5b04a')
  }, [ops, loaded, editing, selectedId, game, onSpriteLoad, wallStyle, floorStyle, k, slime, showSlime, drop, lampsOff])

  /** Pointer position in room pixels. */
  const roomPoint = (e: PointerEvent<HTMLCanvasElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect()
    return [((e.clientX - r.left) / r.width) * ROOM_VIEW.w, ((e.clientY - r.top) / r.height) * ROOM_VIEW.h]
  }

  const onPointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!editing) return
    const pt = roomPoint(e)
    const hit = pick(ops, ...pt)
    onSelect?.(hit)
    const placed = hit ? game.placedItems.find((p) => p.id === hit) : undefined
    if (placed) {
      drag.current = { id: placed.id, pointer: e.pointerId, start: pt, item: [placed.x, placed.y] }
      e.currentTarget.setPointerCapture(e.pointerId)
    }
  }

  const onPointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    const d = drag.current
    if (!d || d.pointer !== e.pointerId) return
    const p = game.placedItems.find((q) => q.id === d.id)
    if (!p) return
    // Whole-tile steps of the pointer across the floor.
    const [gx0, gy0] = toGrid(...d.start)
    const [gx1, gy1] = toGrid(...roomPoint(e))
    const tx = d.item[0] + Math.round(gx1 - gx0)
    const ty = d.item[1] + Math.round(gy1 - gy0)
    if (tx !== p.x || ty !== p.y) onMoveTo?.(d.id, tx, ty)
  }

  const endDrag = (e: PointerEvent<HTMLCanvasElement>) => {
    if (drag.current?.pointer === e.pointerId) drag.current = null
  }

  const onKeyDown = (e: KeyboardEvent<HTMLCanvasElement>) => {
    if (!editing || !selectedId) return
    // Arrow keys move along the screen diagonals the floor runs on.
    const moves: Record<string, [number, number]> = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }
    if (moves[e.key]) onKeyCommand?.({ move: moves[e.key] })
    else if (e.key === 'r' || e.key === 'R') onKeyCommand?.({ rotate: true })
    else if (e.key === 'Delete' || e.key === 'Backspace') onKeyCommand?.({ remove: true })
    else if (e.key === 'Escape') onSelect?.(null)
    else return
    e.preventDefault()
  }

  const stageStyle = {
    '--scale': scale,
    width: `${ROOM_VIEW.w * scale}px`,
    height: `${ROOM_VIEW.h * scale}px`,
  } as CSSProperties

  return (
    <div ref={fit} className="room-fit">
      <div className={intro ? 'room-stage intro' : 'room-stage'} data-editing={editing || undefined} style={stageStyle}>
        <canvas
          ref={canvas}
          className="room-canvas"
          role="img"
          aria-label={editing ? 'Your room, editing. Select an item, then use the arrow keys to move it one tile, R to rotate it counterclockwise, Delete to put it away, Escape to place it.' : `Your room. Your slime looks ${MOOD_TEXT[mood]}.`}
          tabIndex={editing ? 0 : -1}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onKeyDown={onKeyDown}
        />
        {!editing && <Graves graves={game.graves} />}
        {riftKey > 0 && (
          <div className="rift" key={riftKey} aria-hidden="true">
            <span className="rift__rim" onAnimationEnd={onRiftEnd} />
            <span className="rift__core" />
          </div>
        )}
        {slimeOut ? (
          <div className="room-note" role="status">
            <p className="room-note__title">Slime is out</p>
            <p className="small muted">It is walking on your desktop.</p>
            <Button variant="primary" onClick={onCallBack}>
              Call slime back
            </Button>
          </div>
        ) : null}
        {editing && selectedId && (
          <ItemToolbar
            ops={ops}
            id={selectedId}
            scale={scale}
            onCommand={(c) => {
              onKeyCommand?.(c)
              canvas.current?.focus()
            }}
            onPlace={() => {
              onSelect?.(null)
              canvas.current?.focus()
            }}
          />
        )}
      </div>
    </div>
  )
}

const TOOLBAR_W = 3 * 48 + 2 * 8
const TOOLBAR_H = 48

/** Rotate, place and put-away buttons floating just above the selected item. */
function ItemToolbar({ ops, id, scale, onCommand, onPlace }: { ops: readonly DrawOp[]; id: string; scale: number; onCommand: (c: EditCommand) => void; onPlace: () => void }) {
  const mine = ops.filter((o) => o.itemId === id)
  if (mine.length === 0) return null
  const left = Math.min(...mine.map((o) => o.x))
  const right = Math.max(...mine.map((o) => o.x + o.w))
  const top = Math.min(...mine.map((o) => o.y))
  const viewW = ROOM_VIEW.w * scale
  // Centre over the item, kept inside the room view, 8 px above its top.
  const x = Math.min(Math.max(((left + right) / 2) * scale, TOOLBAR_W / 2), viewW - TOOLBAR_W / 2)
  const y = Math.max(top * scale - 8, TOOLBAR_H)
  const name = catalogItem(id)?.name.toLowerCase() ?? 'item'
  return (
    <div className="room-tools" role="toolbar" aria-label={`Edit ${name}`} style={{ left: `${x}px`, top: `${y}px` }}>
      <Button className="room-tool" aria-label={`Put away ${name}`} title="Put away" onClick={() => onCommand({ remove: true })}>
        <CancelIcon />
      </Button>
      <Button className="room-tool" variant="primary" aria-label={`Place ${name} here`} title="Place" onClick={onPlace}>
        <PlaceIcon />
      </Button>
      <Button className="room-tool" aria-label={`Rotate ${name} counterclockwise`} title="Rotate counterclockwise" onClick={() => onCommand({ rotate: true })}>
        <RotateIcon />
      </Button>
    </div>
  )
}

const MOOD_TEXT: Record<Mood, string> = { idle: 'calm', happy: 'happy', angry: 'cross', sad: 'sad', gifting: 'proud, holding out a gift' }

/** Back walls and floor at the room's own size, cached per style. */
const sceneryCache = new Map<string, HTMLCanvasElement>()
function scenery(wallStyle: string, floorStyle: string): HTMLCanvasElement {
  const key = `${wallStyle}|${floorStyle}`
  let c = sceneryCache.get(key)
  if (!c) {
    c = document.createElement('canvas')
    c.width = ROOM_VIEW.w
    c.height = ROOM_VIEW.h
    drawBackScenery(c.getContext('2d')!, wallStyle, floorStyle)
    sceneryCache.set(key, c)
  }
  return c
}

/** A flat pixel shadow under the slime, then the slime itself (64 px art at half a room pixel). */
function drawSlime(ctx: CanvasRenderingContext2D, s: SlimeView, drop: number, onLoad: () => void) {
  const [fx, fy] = toScreen(s.gx, s.gy)
  const x = Math.round(fx * 2) / 2
  const y = Math.round(fy * 2) / 2
  ctx.fillStyle = 'rgba(60, 40, 28, 0.25)' // art colour, matches the pack's contact shadows
  ctx.fillRect(x - 8, y - 1.5, 16, 3)
  ctx.fillRect(x - 6, y - 2.5, 12, 5)
  const pivotX = s.look.mirror ? SLIME_ART - SLIME_PIVOT.x : SLIME_PIVOT.x
  const size = SLIME_ART * SLIME_ROOM_SCALE
  ctx.drawImage(composeSlime(s.look, onLoad), x - pivotX * SLIME_ROOM_SCALE, y - SLIME_PIVOT.y * SLIME_ROOM_SCALE + drop, size, size)
}

/** The top-most placed item whose visible pixels are under (x, y). */
function pick(ops: readonly DrawOp[], x: number, y: number): string | null {
  for (let i = ops.length - 1; i >= 0; i--) {
    const o = ops[i]
    if (!o.itemId || x < o.x || y < o.y || x >= o.x + o.w || y >= o.y + o.h) continue
    if (isOpaqueAt(o.sprite, x - o.x, y - o.y)) return o.itemId
  }
  return null
}

/** Tile lines on the floor while editing, so the grid things snap to is visible. */
function drawGrid(ctx: CanvasRenderingContext2D) {
  ctx.save()
  ctx.strokeStyle = 'rgba(40, 28, 20, 0.22)'
  ctx.lineWidth = 1
  ctx.beginPath()
  for (let i = 0; i <= ROOM_SIZE; i++) {
    ctx.moveTo(...toScreen(i, 0))
    ctx.lineTo(...toScreen(i, ROOM_SIZE))
    ctx.moveTo(...toScreen(0, i))
    ctx.lineTo(...toScreen(ROOM_SIZE, i))
  }
  ctx.stroke()
  ctx.restore()
}

/** Lamp outline around the tiles the selected item covers. */
function drawSelection(ctx: CanvasRenderingContext2D, game: SaveData, id: string, lamp: string) {
  const p = game.placedItems.find((q) => q.id === id)
  if (!p) return
  const cells = cellsOf(p)
  const xs = cells.map((c) => c[0])
  const ys = cells.map((c) => c[1])
  const x0 = Math.min(...xs)
  const y0 = Math.min(...ys)
  const x1 = Math.max(...xs) + 1
  const y1 = Math.max(...ys) + 1
  const pts = [toScreen(x0, y0), toScreen(x1, y0), toScreen(x1, y1), toScreen(x0, y1)]
  ctx.save()
  ctx.strokeStyle = lamp
  ctx.lineWidth = 2
  ctx.lineJoin = 'miter'
  ctx.beginPath()
  ctx.moveTo(...pts[0])
  for (const q of pts.slice(1)) ctx.lineTo(...q)
  ctx.closePath()
  ctx.stroke()
  ctx.restore()
}
