import { StitchIcon } from './StitchPill'

export type ItemState = 'default' | 'owned' | 'locked' | 'unaffordable'

interface Props {
  name: string
  price: number
  state?: ItemState
  requiredLevel?: number
  /** Shown instead of the price on a locked card (defaults to the level it needs). */
  lockedText?: string
  selected?: boolean
  /** 128x128 shop icon. Without one a placeholder shape shows. */
  icon?: string
  /** Add when the item was just bought so the stamp lands in 3 steps. */
  stampLands?: boolean
  onSelect?: () => void
}

/** 32x32 placeholder sprite, shown at 4x (128px). Replace with real art later. */
function PlaceholderArt() {
  return (
    <svg className="card__art" viewBox="0 0 32 32" aria-hidden="true" fill="currentColor">
      <rect x={8} y={12} width={16} height={12} />
      <rect x={12} y={8} width={8} height={4} />
    </svg>
  )
}

export function ItemCard({
  name,
  price,
  state = 'default',
  requiredLevel,
  lockedText,
  selected = false,
  icon,
  stampLands = false,
  onSelect,
}: Props) {
  return (
    <button
      type="button"
      className={`card card--${state}`}
      aria-pressed={selected}
      onClick={onSelect}
    >
      <span className={icon ? 'card__sprite card__sprite--icon' : 'card__sprite'}>
        {icon ? <img className="card__icon" src={icon} alt="" width={128} height={128} /> : <PlaceholderArt />}
        {state === 'owned' && (
          <span className="stamp-wrap">
            <span className={stampLands ? 'stamp stamp--land' : 'stamp'}>Owned</span>
          </span>
        )}
      </span>
      <span className="card__row">
        <span className="card__name">{name}</span>
        <span className="card__price">
          {state === 'locked' ? (
            (lockedText ?? `Needs level ${requiredLevel}`)
          ) : (
            <>
              <StitchIcon />
              {price}
              <span className="visually-hidden"> stitches</span>
            </>
          )}
        </span>
      </span>
    </button>
  )
}
