// Pixel rows of the placeholder slime: [start x, width]. Real sprite replaces this later.
const ROWS: [number, number][] = [
  [7, 8], [4, 14], [3, 16], [2, 18], [1, 20], [1, 20], [0, 22], [0, 22], [1, 20],
]

export type Face = 'default' | 'happy' | 'angry' | 'sad' | 'dizzy' | 'sleep'

type Px = [number, number]
const px = (list: Px[], className: string) =>
  list.map(([x, y]) => <rect key={`${x},${y}`} className={className} x={x} y={y} width={1} height={1} />)

/** Face layer, drawn on the same 22x9 grid as the body. Eyes keep the .slime__eye class. */
function FaceLayer({ face }: { face: Face }) {
  switch (face) {
    case 'happy':
      return (
        <>
          {px([[5, 5], [6, 4], [7, 5], [14, 5], [15, 4], [16, 5]], 'slime__eye')}
          {px([[9, 6], [10, 7], [11, 7], [12, 6]], 'slime__mouth')}
        </>
      )
    case 'angry':
      return (
        <>
          {px([[5, 4], [6, 4], [5, 5], [6, 5], [15, 4], [16, 4], [15, 5], [16, 5]], 'slime__eye')}
          {px([[9, 7], [10, 6], [11, 6], [12, 7]], 'slime__mouth')}
        </>
      )
    case 'sad':
      return (
        <>
          <rect className="slime__eye" x={6} y={5} width={1} height={2} />
          <rect className="slime__eye" x={15} y={5} width={1} height={2} />
          {px([[10, 7], [11, 7]], 'slime__mouth')}
          {px([[7, 7], [7, 8]], 'slime__tear')}
        </>
      )
    case 'dizzy':
      return (
        <>
          {px([[5, 4], [7, 4], [6, 5], [5, 6], [7, 6], [14, 4], [16, 4], [15, 5], [14, 6], [16, 6]], 'slime__eye')}
          {px([[10, 7], [11, 7]], 'slime__mouth')}
        </>
      )
    case 'sleep':
      return <>{px([[5, 5], [6, 5], [7, 5], [14, 5], [15, 5], [16, 5]], 'slime__eye')}</>
    default:
      return (
        <>
          <rect className="slime__eye" x={6} y={4} width={1} height={2} />
          <rect className="slime__eye" x={15} y={4} width={1} height={2} />
        </>
      )
  }
}

/** DOM slime so CSS can animate it (drop, squash, lunge, ember eyes). Sized by --scale. */
export function SlimePlaceholder({ face = 'default' }: { face?: Face }) {
  return (
    <div className="slime" role="img" aria-label="Slime pet">
      <svg className="slime__body" viewBox="0 0 22 9" aria-hidden="true">
        {ROWS.map(([x, w], y) => (
          <rect key={y} x={x} y={y} width={w} height={1} className={y < 2 ? 'slime__light' : 'slime__fill'} />
        ))}
        <FaceLayer face={face} />
      </svg>
    </div>
  )
}
