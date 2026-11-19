import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { drawRoom, ROOM_W, ROOM_H } from './drawRoom'
import { SlimePlaceholder } from './SlimePlaceholder'

// The load sequence plays once per page load, not on every return to Home.
let introPlayed = false

/**
 * Draws the room on a 320x180 logical canvas and scales it by the largest whole
 * number that fits. Classes "dim" and "lunge" can be added to .room-stage later.
 */
export function RoomCanvas() {
  const fit = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [scale, setScale] = useState(1)
  const [intro] = useState(() => !introPlayed)

  useEffect(() => {
    introPlayed = true
  }, [])

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d')
    if (ctx) drawRoom(ctx)
  }, [])

  useEffect(() => {
    const el = fit.current
    if (!el) return
    const update = () => setScale(Math.max(1, Math.floor(el.clientWidth / ROOM_W)))
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  return (
    <div ref={fit} className="room-fit">
      <div
        className={intro ? 'room-stage intro' : 'room-stage'}
        style={{ '--scale': scale } as CSSProperties}
      >
        <canvas
          ref={canvas}
          width={ROOM_W}
          height={ROOM_H}
          className="room-canvas"
          role="img"
          aria-label="Isometric room"
        />
        <div className="room-glow" aria-hidden="true" />
        <SlimePlaceholder />
      </div>
    </div>
  )
}
