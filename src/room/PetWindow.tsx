import { useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { INITIAL_CLICK_STATE, registerClick } from '../core/clickReaction'
import { DEFAULT_VIEW, petBridge } from '../core/petBridge'
import type { PetView } from '../core/petBridge'
import type { PetEvent, PetState } from '../core/petSnapshot'
import { paletteStyle } from './petPalette'
import { SlimePlaceholder } from './SlimePlaceholder'
import type { Face } from './SlimePlaceholder'

const DRAG_THRESHOLD_PX = 4

const FACES: Partial<Record<PetState, Face>> = {
  happy: 'happy',
  angry: 'angry',
  sad: 'sad',
  dizzy: 'dizzy',
  sleep: 'sleep',
}

function send(event: PetEvent): void {
  petBridge()?.sendEvent(event)
}

/**
 * The pet window page. It only displays the view it is sent and reports what the player does.
 * It never decides what the pet is doing (the main window does) and never touches rewards.
 */
export function PetWindow() {
  const [view, setView] = useState<PetView>(DEFAULT_VIEW)
  const clicks = useRef(INITIAL_CLICK_STATE)
  const press = useRef<{ x: number; y: number; dragging: boolean } | null>(null)

  useEffect(() => petBridge()?.onSnapshot(setView), [])

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return // right-click is handled by the main process (native menu)
    e.currentTarget.setPointerCapture(e.pointerId)
    press.current = { x: e.screenX, y: e.screenY, dragging: false }
  }

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const p = press.current
    if (!p) return
    if (!p.dragging) {
      if (Math.hypot(e.screenX - p.x, e.screenY - p.y) < DRAG_THRESHOLD_PX) return
      p.dragging = true
      send('pickedUp')
      petBridge()?.startDrag(p.x, p.y)
    }
    petBridge()?.dragMove(e.screenX, e.screenY)
  }

  const onPointerUp = () => {
    const p = press.current
    press.current = null
    if (!p) return
    if (p.dragging) {
      petBridge()?.endDrag()
      send('dropped')
      return
    }
    const r = registerClick(clicks.current, Date.now())
    clicks.current = r.state
    send('clicked')
    if (r.rapid) send('rapidClick')
  }

  const classes = [
    'pet-stage',
    view.fullscreen && 'pet-stage--full',
    view.lunge && 'lunge',
    view.moving && 'pet--moving',
    `pet--${view.state}`,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={classes} style={paletteStyle(view.colour)} data-mood={view.mood} data-outfit={view.outfit.join(' ')}>
      {view.bubble && (
        <button type="button" className="pet-bubble" onClick={() => send('openAppRequested')}>
          {view.bubble.text}
        </button>
      )}
      <SlimePlaceholder face={FACES[view.state] ?? 'default'} />
      <div
        className="pet-hit"
        role="button"
        aria-label="Slime. Click to see the time left, drag to move."
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      />
    </div>
  )
}
