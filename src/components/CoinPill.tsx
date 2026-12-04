/**
 * Coin currency icon: a 10x10 pixel coin drawn in code, in `currentColor` (the pill sets it to
 * --slime, the reward colour). The centre mark is cut out so the background shows through.
 */
const RIM: readonly (readonly [number, number])[] = [
  [3, 0], [4, 0], [5, 0], [6, 0],
  [1, 1], [2, 1], [7, 1], [8, 1],
  [1, 2], [8, 2],
  [0, 3], [9, 3], [0, 4], [9, 4], [0, 5], [9, 5], [0, 6], [9, 6],
  [1, 7], [8, 7],
  [1, 8], [2, 8], [7, 8], [8, 8],
  [3, 9], [4, 9], [5, 9], [6, 9],
]
// Inside the rim, a vertical bar is left empty as the coin's mark.
const FACE: readonly (readonly [number, number])[] = [
  [3, 1], [4, 1], [5, 1], [6, 1],
  [2, 2], [3, 2], [6, 2], [7, 2],
  [1, 3], [2, 3], [3, 3], [6, 3], [7, 3], [8, 3],
  [1, 4], [2, 4], [3, 4], [6, 4], [7, 4], [8, 4],
  [1, 5], [2, 5], [3, 5], [6, 5], [7, 5], [8, 5],
  [1, 6], [2, 6], [3, 6], [6, 6], [7, 6], [8, 6],
  [2, 7], [3, 7], [6, 7], [7, 7],
  [3, 8], [4, 8], [5, 8], [6, 8],
]

export function CoinIcon() {
  return (
    <svg className="coin-icon" viewBox="0 0 10 10" aria-hidden="true" shapeRendering="crispEdges" fill="currentColor">
      {RIM.map(([x, y]) => (
        <rect key={`r${x},${y}`} x={x} y={y} width={1} height={1} />
      ))}
      {FACE.map(([x, y]) => (
        <rect key={`f${x},${y}`} x={x} y={y} width={1} height={1} opacity={0.55} />
      ))}
    </svg>
  )
}

export function CoinPill({ amount }: { amount: number }) {
  return (
    <span className="coin-pill">
      <CoinIcon />
      <span>{amount === 1 ? '1 coin' : `${amount} coins`}</span>
    </span>
  )
}
