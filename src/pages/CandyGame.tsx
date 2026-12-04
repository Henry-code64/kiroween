import { useEffect, useRef, useState } from 'react'
import { Button } from '../components/Button'
import { CANDY_FIELD, CANDY_SIZE, CATCHER_WIDTH, bonusCoins, initCandy, stepCandy } from '../core/candy'
import type { CandyInput, CandyState } from '../core/candy'

export interface CandyGameProps {
  /** True while the timer is paused: the game stands still. */
  paused: boolean
  reduced: boolean
  /** Bonus coins already given during this break. */
  awarded: number
  /** Called with the number of new bonus coins to add. */
  onCoins: (n: number) => void
  onClose: () => void
}

const CANDY_COLORS = ['--lamp', '--ember']

export function CandyGame({ paused, reduced, awarded, onCoins, onClose }: CandyGameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stateRef = useRef<CandyState | null>(null)
  const inputRef = useRef<CandyInput>({ left: false, right: false })
  const pausedRef = useRef(paused)
  pausedRef.current = paused
  const baseAwarded = useRef(awarded)
  const given = useRef(0)
  const onCoinsRef = useRef(onCoins)
  onCoinsRef.current = onCoins
  const [caught, setCaught] = useState(0)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    let alive = true
    let frame = 0
    let last: number | null = null
    // Seed is taken at the edge, once per game.
    stateRef.current = initCandy(Math.floor(Math.random() * 2 ** 31))
    const css = getComputedStyle(canvas)
    const color = (name: string) => css.getPropertyValue(name).trim() || 'currentColor'
    const draw = (s: CandyState) => {
      ctx.clearRect(0, 0, CANDY_FIELD.width, CANDY_FIELD.height)
      s.candies.forEach((c, i) => {
        ctx.fillStyle = color(CANDY_COLORS[i % CANDY_COLORS.length])
        ctx.fillRect(Math.floor(c.x), Math.floor(c.y), CANDY_SIZE, CANDY_SIZE)
      })
      ctx.fillStyle = color('--slime')
      ctx.fillRect(Math.floor(s.catcherX), CANDY_FIELD.height - 4, CATCHER_WIDTH, 4)
    }
    const tick = (now: number) => {
      if (!alive || !stateRef.current) return
      const dt = last === null || pausedRef.current ? 0 : Math.min(now - last, 100)
      last = now
      const prev = stateRef.current
      const next = stepCandy(prev, dt, inputRef.current, reduced)
      stateRef.current = next
      if (next.caught !== prev.caught) {
        setCaught(next.caught)
        const n = bonusCoins(next.caught - 5 * given.current, baseAwarded.current + given.current)
        if (n > 0) {
          given.current += n
          onCoinsRef.current(n)
        }
      }
      draw(next)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => {
      alive = false
      cancelAnimationFrame(frame)
    }
  }, [reduced])

  // Bring the game into view and take focus so the arrow keys work at once.
  useEffect(() => {
    const canvas = canvasRef.current
    canvas?.scrollIntoView?.({ block: 'center', behavior: reduced ? 'auto' : 'smooth' })
    canvas?.focus({ preventScroll: true })
  }, [reduced])

  // Arrow keys work anywhere on the page while the game is open, except in text fields.
  useEffect(() => {
    const setKey = (e: KeyboardEvent, down: boolean) => {
      const t = e.target as HTMLElement | null
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return
      if (e.key === 'ArrowLeft') inputRef.current = { ...inputRef.current, left: down, pointerX: undefined }
      else if (e.key === 'ArrowRight') inputRef.current = { ...inputRef.current, right: down, pointerX: undefined }
      else return
      e.preventDefault()
    }
    const onDown = (e: KeyboardEvent) => setKey(e, true)
    const onUp = (e: KeyboardEvent) => setKey(e, false)
    window.addEventListener('keydown', onDown)
    window.addEventListener('keyup', onUp)
    return () => {
      window.removeEventListener('keydown', onDown)
      window.removeEventListener('keyup', onUp)
    }
  }, [])
  const onMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    if (r.width > 0) inputRef.current = { ...inputRef.current, pointerX: ((e.clientX - r.left) / r.width) * CANDY_FIELD.width }
  }
  const onMouseLeave = () => {
    inputRef.current = { ...inputRef.current, pointerX: undefined }
  }

  return (
    <section className="candy" aria-label="Candy catch">
      <Button onClick={onClose}>Close</Button>
      <canvas
        ref={canvasRef}
        className="candy__canvas"
        width={CANDY_FIELD.width}
        height={CANDY_FIELD.height}
        style={{ imageRendering: 'pixelated', width: CANDY_FIELD.width * 2, height: CANDY_FIELD.height * 2 }}
        tabIndex={0}
        aria-label="Candy catch field. Use the left and right arrow keys to move."
        onMouseMove={onMouseMove}
        onMouseLeave={onMouseLeave}
      />
      <p className="candy__score">Caught: {caught}</p>
    </section>
  )
}
