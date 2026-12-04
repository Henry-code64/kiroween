export const EYE_MARGIN = 40

export type Point = { x: number; y: number }
export type Rect = { x: number; y: number; w: number; h: number }

const MAX_TRIES = 50

/** Random eye spots at least EYE_MARGIN from the edges and outside every avoid rect. May return fewer than `count` if no free spot is found. */
export function placeEyes(count: number, w: number, h: number, avoid: Rect[], rand: () => number): Point[] {
  const spanX = w - 2 * EYE_MARGIN
  const spanY = h - 2 * EYE_MARGIN
  const out: Point[] = []
  if (spanX < 0 || spanY < 0) return out
  for (let i = 0; i < count; i++) {
    for (let t = 0; t < MAX_TRIES; t++) {
      const x = EYE_MARGIN + Math.floor(rand() * (spanX + 1))
      const y = EYE_MARGIN + Math.floor(rand() * (spanY + 1))
      const hit = avoid.some((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h)
      if (!hit) {
        out.push({ x, y })
        break
      }
    }
  }
  return out
}

/** Indexes of eyes inside the light circle (boundary included). */
export function litEyes(eyes: Point[], mouse: Point, radius: number): number[] {
  const r2 = radius * radius
  const lit: number[] = []
  eyes.forEach((e, i) => {
    const dx = e.x - mouse.x
    const dy = e.y - mouse.y
    if (dx * dx + dy * dy <= r2) lit.push(i)
  })
  return lit
}
