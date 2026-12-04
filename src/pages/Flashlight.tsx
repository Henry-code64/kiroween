import { useEffect, useRef } from 'react'
import { litEyes, placeEyes, type Point, type Rect } from '../core/darkEyes'

export const LIGHT_RADIUS = 150
export const LIGHT_RING = 40
const BLOCK = 4
const DIM_ALPHA = 0.3
const NIGHT_FALLBACK = '#1B1230'
const LAMP_FALLBACK = '#FFB000'
const EYE_PAIRS = 3
const EYE_SIZE = 4
const EYE_GAP = 8
const BLINK_MS = 150

type Eye = Point & { blinking: boolean }

/** How much of the dim layer to clear at an offset from the cursor: 1 inside, 0.5 in the ring, 0 beyond. */
export function lightStrength(dx: number, dy: number): number {
  const d2 = dx * dx + dy * dy
  if (d2 <= LIGHT_RADIUS * LIGHT_RADIUS) return 1
  const outer = LIGHT_RADIUS + LIGHT_RING
  return d2 <= outer * outer ? 0.5 : 0
}

/** One fixed canvas over the page: dims it a little and clears a pixel circle around the mouse. */
export function Flashlight() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const fine = window.matchMedia('(pointer: fine)')
    let pos: { x: number; y: number } | null = null
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    let eyes: Eye[] = []
    let frame = 0
    let timers: number[] = []

    const avoidRects = (): Rect[] =>
      ['.room-fit', 'nav'].flatMap((sel) => {
        const el = document.querySelector(sel)
        if (!el) return []
        const r = el.getBoundingClientRect()
        // Widen to the left so the right eye of a pair (EYE_GAP + EYE_SIZE away) also clears the rect.
        const pad = EYE_GAP + EYE_SIZE
        return [{ x: r.left - pad, y: r.top, w: r.width + pad, h: r.height }]
      })
    const spawn = (n: number): Eye[] =>
      placeEyes(n, window.innerWidth, window.innerHeight, avoidRects(), Math.random).map((p) => ({ ...p, blinking: false }))

    const size = () => {
      const dpr = window.devicePixelRatio || 1
      canvas.width = Math.round(window.innerWidth * dpr)
      canvas.height = Math.round(window.innerHeight * dpr)
    }

    const draw = () => {
      frame = 0
      const dpr = window.devicePixelRatio || 1
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      if (!pos) return
      const night = getComputedStyle(document.documentElement).getPropertyValue('--night').trim() || NIGHT_FALLBACK
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = DIM_ALPHA
      ctx.fillStyle = night
      ctx.fillRect(0, 0, window.innerWidth, window.innerHeight)
      ctx.globalCompositeOperation = 'destination-out'
      ctx.fillStyle = '#000'
      const reach = LIGHT_RADIUS + LIGHT_RING
      const x0 = Math.floor((pos.x - reach) / BLOCK) * BLOCK
      const y0 = Math.floor((pos.y - reach) / BLOCK) * BLOCK
      for (let y = y0; y <= pos.y + reach; y += BLOCK) {
        for (let x = x0; x <= pos.x + reach; x += BLOCK) {
          const s = lightStrength(x + BLOCK / 2 - pos.x, y + BLOCK / 2 - pos.y)
          if (s === 0) continue
          ctx.globalAlpha = s
          ctx.fillRect(x, y, BLOCK, BLOCK)
        }
      }
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
      drawEyes()
    }

    const drawEyes = () => {
      if (!pos || reduced.matches) return
      if (eyes.length === 0) eyes = spawn(EYE_PAIRS)
      const lit = litEyes(eyes, pos, LIGHT_RADIUS)
      for (const i of lit) {
        const eye = eyes[i]
        if (eye.blinking) continue
        eye.blinking = true
        timers.push(
          window.setTimeout(() => {
            const next = spawn(1)[0]
            eyes[i] = next ?? { ...eye, blinking: false }
            schedule()
          }, BLINK_MS),
        )
      }
      ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--lamp').trim() || LAMP_FALLBACK
      eyes.forEach((eye, i) => {
        if (!eye.blinking && lit.includes(i)) return
        const h = eye.blinking ? 1 : EYE_SIZE
        ctx.fillRect(eye.x, eye.y, EYE_SIZE, h)
        ctx.fillRect(eye.x + EYE_GAP, eye.y, EYE_SIZE, h)
      })
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(draw)
    }

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || !fine.matches) return
      pos = { x: e.clientX, y: e.clientY }
      schedule()
    }
    const onLeave = () => {
      pos = null
      schedule()
    }
    const onResize = () => {
      size()
      // Stale blink timers would write into the new array and leave fewer than 3 pairs.
      timers.forEach(clearTimeout)
      timers = []
      eyes = []
      schedule()
    }

    size()
    window.addEventListener('pointermove', onMove)
    window.addEventListener('resize', onResize)
    document.documentElement.addEventListener('mouseleave', onLeave)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('resize', onResize)
      document.documentElement.removeEventListener('mouseleave', onLeave)
      if (frame) cancelAnimationFrame(frame)
      timers.forEach(clearTimeout)
      timers = []
    }
  }, [])

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 5 }}
    />
  )
}
