// Pixel rows of the placeholder slime: [start x, width]. Real sprite replaces this later.
const ROWS: [number, number][] = [
  [7, 8], [4, 14], [3, 16], [2, 18], [1, 20], [1, 20], [0, 22], [0, 22], [1, 20],
]

/** DOM slime so CSS can animate it (drop, squash, lunge, ember eyes). Sized by --scale. */
export function SlimePlaceholder() {
  return (
    <div className="slime" role="img" aria-label="Slime pet">
      <svg className="slime__body" viewBox="0 0 22 9" aria-hidden="true">
        {ROWS.map(([x, w], y) => (
          <rect key={y} x={x} y={y} width={w} height={1} className={y < 2 ? 'slime__light' : 'slime__fill'} />
        ))}
        <rect className="slime__eye" x={6} y={4} width={1} height={2} />
        <rect className="slime__eye" x={15} y={4} width={1} height={2} />
      </svg>
    </div>
  )
}
