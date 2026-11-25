/**
 * Pixel icons for the room edit toolbar, drawn on a 12x12 grid and shown at 2x (24 px).
 * They use currentColor, so they follow the button's text colour.
 */
type Px = readonly [number, number]

function PixelIcon({ pixels }: { pixels: readonly Px[] }) {
  return (
    <svg className="room-tool__icon" viewBox="0 0 12 12" width={24} height={24} aria-hidden="true" shapeRendering="crispEdges" fill="currentColor">
      {pixels.map(([x, y]) => (
        <rect key={`${x},${y}`} x={x} y={y} width={1} height={1} />
      ))}
    </svg>
  )
}

/** Each point becomes a 2x2 block, so lines are 2 px thick. */
const thick = (pts: readonly Px[]): Px[] => {
  const out = new Map<string, Px>()
  for (const [x, y] of pts) for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) out.set(`${x + dx},${y + dy}`, [x + dx, y + dy])
  return [...out.values()]
}

// Cross: two diagonals.
const CANCEL = thick(Array.from({ length: 9 }, (_, i) => [[i + 1, i + 1], [i + 1, 9 - i]] as Px[]).flat())

// Tick: short leg down to the bottom, long leg up to the top right.
const PLACE = thick([[1, 5], [2, 6], [3, 7], [4, 8], [5, 7], [6, 6], [7, 5], [8, 4], [9, 3], [10, 2]])

// Counterclockwise arrow: a ring open at the top right, with the arrowhead at its right end
// pointing up (on screen, bottom -> right -> top is counterclockwise).
const ROTATE: Px[] = (() => {
  const px: Px[] = []
  for (let y = 0; y < 12; y++)
    for (let x = 0; x < 12; x++) {
      const dx = x + 0.5 - 6
      const dy = y + 0.5 - 6.5
      const d = Math.hypot(dx, dy)
      const angle = (Math.atan2(dy, dx) * 180) / Math.PI // 0 = right, -90 = top
      if (d >= 3.1 && d <= 5 && !(angle > -90 && angle < -5)) px.push([x, y])
    }
  for (const [x, y] of [[9, 2], [8, 3], [9, 3], [10, 3], [7, 4], [8, 4], [9, 4], [10, 4], [11, 4]] as Px[]) px.push([x, y])
  return px
})()

export const CancelIcon = () => <PixelIcon pixels={CANCEL} />
export const PlaceIcon = () => <PixelIcon pixels={PLACE} />
export const RotateIcon = () => <PixelIcon pixels={ROTATE} />
