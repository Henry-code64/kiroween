import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { drawRoom, ROOM_W, ROOM_H } from './drawRoom'
import { Button } from '../components/Button'
import { SlimePlaceholder } from './SlimePlaceholder'

// The load sequence plays once per page load, not on every return to Home.
let introPlayed = false

/**
 * Draws the room on a 320x180 logical canvas and scales it by the largest whole
 * number that fits the hero (width and height). Classes "dim" and "lunge" can be added to .room-stage later.
 */
interface Props {
  /** The slime is popped out on the desktop (desktop wrapper only). */
  slimeOut?: boolean
  onCallBack?: () => void
}

export function RoomCanvas({ slimeOut = false, onCallBack }: Props) {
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
    const update = () =>
      setScale(Math.max(1, Math.floor(Math.min(el.clientWidth / ROOM_W, el.clientHeight / ROOM_H))))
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
        {slimeOut ? (
          <div className="room-note" role="status">
            <p className="room-note__title">Slime is out</p>
            <p className="small muted">It is walking on your desktop.</p>
            <Button variant="primary" onClick={onCallBack}>
              Call slime back
            </Button>
          </div>
        ) : (
          <SlimePlaceholder />
        )}
      </div>
    </div>
  )
}
