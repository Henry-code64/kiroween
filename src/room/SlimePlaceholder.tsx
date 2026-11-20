import { FACES, HIGHLIGHT_ROWS, SLIME_H, SLIME_ROWS, SLIME_W } from './slimeSprite'
import type { Face } from './slimeSprite'

export type { Face }

/** DOM slime so CSS can animate it (drop, squash, lunge, ember eyes). Sized by --scale. */
export function SlimePlaceholder({ face = 'default' }: { face?: Face }) {
  const f = FACES[face]
  const px = (list: readonly (readonly [number, number])[], className: string) =>
    list.map(([x, y]) => <rect key={`${x},${y}`} className={className} x={x} y={y} width={1} height={1} />)
  return (
    <div className="slime" role="img" aria-label="Slime pet">
      <svg className="slime__body" viewBox={`0 0 ${SLIME_W} ${SLIME_H}`} aria-hidden="true">
        {SLIME_ROWS.map(([x, w], y) => (
          <rect key={y} x={x} y={y} width={w} height={1} className={y < HIGHLIGHT_ROWS ? 'slime__light' : 'slime__fill'} />
        ))}
        {px(f.eye, 'slime__eye')}
        {px(f.mouth, 'slime__mouth')}
        {px(f.tear, 'slime__tear')}
      </svg>
    </div>
  )
}
