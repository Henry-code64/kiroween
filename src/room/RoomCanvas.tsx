import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent, PointerEvent } from 'react'
import { Button } from '../components/Button'
import { ROOM_SIZE, cellsOf, slimeCell } from '../core/room'
import { ROOM_VIEW, roomDrawList, toGrid, toScreen } from '../core/roomLayout'
import type { DrawOp } from '../core/roomLayout'
import type { SaveData } from '../core/save'
import { roomDef } from '../core/room'
import { SlimePlaceholder } from './SlimePlaceholder'
import { drawBackScenery, drawFrontWalls } from './roomScenery'
import { isOpaqueAt, spriteImage } from './roomSprites'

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
  /** Arrow keys, R and Delete while the room has keyboard focus. */
  onKeyCommand?: (command: EditCommand) => void
  /** The slime is popped out on the desktop (desktop wrapper only). */
  slimeOut?: boolean
  onCallBack?: () => void
}

/**
 * The Cozy Interiors room: a fixed 8x8 tile floor, tall walls at the back, low walls at the front.
 * It is drawn at the art's own pixel size (ROOM_VIEW) and shown at the largest whole-number scale
 * that fits its box, so it follows window resizes while its size in tiles never changes.
 */
export function RoomCanvas({ game, editing = false, selectedId = null, onSelect, onMoveTo, onKeyCommand, slimeOut = false, onCallBack }: Props) {
  const fit = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [scale, setScale] = useState(1)
  const [loaded, setLoaded] = useState(0) // bumps as sprites finish loading
  const [intro] = useState(() => !introPlayed)
  const drag = useRef<{ id: string; pointer: number; start: [number, number]; item: [number, number] } | null>(null)

  useEffect(() => {
    introPlayed = true
  }, [])

  useEffect(() => {
    const el = fit.current
    if (!el) return
    const update = () => setScale(Math.max(1, Math.floor(Math.min(el.clientWidth / ROOM_VIEW.w, el.clientHeight / ROOM_VIEW.h))))
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const ops = useMemo(() => roomDrawList(game), [game])
  const onSpriteLoad = useCallback(() => setLoaded((n) => n + 1), [])
  const wallStyle = roomDef(game.wallStyle)?.style ?? 'sage'
  const floorStyle = roomDef(game.floorStyle)?.style ?? 'oak'

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d')
    if (!ctx) return
    ctx.imageSmoothingEnabled = false
    drawBackScenery(ctx, wallStyle, floorStyle)
    let gridDrawn = false
    for (const o of ops) {
      if (editing && !gridDrawn && o.layer > 0) {
        drawGrid(ctx)
        gridDrawn = true
      }
      const img = spriteImage(o.sprite, onSpriteLoad)
      if (img) ctx.drawImage(img, o.x, o.y)
    }
    if (editing && !gridDrawn) drawGrid(ctx)
    drawFrontWalls(ctx, wallStyle)
    if (editing && selectedId) drawSelection(ctx, game, selectedId, getComputedStyle(canvas.current!).getPropertyValue('--lamp').trim() || '#f5b04a')
  }, [ops, loaded, editing, selectedId, game, onSpriteLoad, wallStyle, floorStyle])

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

  const [cx, cy] = slimeCell(game.placedItems)
  const [sx, sy] = toScreen(cx + 0.5, cy + 0.5)
  const stageStyle = {
    '--scale': scale,
    width: `${ROOM_VIEW.w * scale}px`,
    height: `${ROOM_VIEW.h * scale}px`,
    '--slime-x': `${sx * scale}px`,
    '--slime-y': `${sy * scale}px`,
    '--slime-w': `${22 * scale}px`, // the 22 px placeholder slime, one slime pixel per room pixel
  } as CSSProperties

  return (
    <div ref={fit} className="room-fit">
      <div className={intro ? 'room-stage intro' : 'room-stage'} data-editing={editing || undefined} style={stageStyle}>
        <canvas
          ref={canvas}
          width={ROOM_VIEW.w}
          height={ROOM_VIEW.h}
          className="room-canvas"
          role="img"
          aria-label={editing ? 'Your room, editing. Select an item, then use the arrow keys to move it one tile, R to turn it, Delete to put it away.' : 'Your room'}
          tabIndex={editing ? 0 : -1}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onKeyDown={onKeyDown}
        />
        {slimeOut ? (
          <div className="room-note" role="status">
            <p className="room-note__title">Slime is out</p>
            <p className="small muted">It is walking on your desktop.</p>
            <Button variant="primary" onClick={onCallBack}>
              Call slime back
            </Button>
          </div>
        ) : (
          !editing && <SlimePlaceholder />
        )}
      </div>
    </div>
  )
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
