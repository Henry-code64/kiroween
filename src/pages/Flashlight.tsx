import { useEffect, useRef } from 'react'

export const LIGHT_RADIUS = 150
export const LIGHT_RING = 40
const BLOCK = 4
const DIM_ALPHA = 0.3
const NIGHT_FALLBACK = '#1B1230'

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
    let frame = 0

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
