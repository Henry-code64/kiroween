import { useEffect, useMemo } from 'react'
import type { RefObject } from 'react'
import { clamp } from '../core/math'

const ROW = 48 // px, matches .wheel__item height

interface Props {
  value: number
  min: number
  max: number
  /** Accessible name, for example "Study minutes". */
  label: string
  onChange: (minutes: number) => void
  disabled?: boolean
  listRef: RefObject<HTMLDivElement | null>
  /** Prefix for option ids, so two wheels on one page do not clash. */
  idPrefix?: string
  /** Narrow layout, used when two wheels sit side by side. */
  compact?: boolean
}

/** CSS scroll-snap wheel: 3 rows visible, the centred row is the selected value. */
export function MinutesWheel({ value, min, max, label, onChange, listRef, disabled = false, idPrefix = 'wheel', compact = false }: Props) {
  const values = useMemo(() => Array.from({ length: max - min + 1 }, (_, i) => min + i), [min, max])

  // Sync scroll position when the value is set from outside (presets, first render).
  useEffect(() => {
    const el = listRef.current
    if (el && Math.round(el.scrollTop / ROW) !== value - min) el.scrollTop = (value - min) * ROW
  }, [value, min, listRef])

  const onScroll = () => {
    const el = listRef.current
    if (!el) return
    onChange(min + clamp(Math.round(el.scrollTop / ROW), 0, max - min))
  }

  return (
    <div className={['wheel', disabled && 'wheel--disabled', compact && 'wheel--compact'].filter(Boolean).join(' ')}>
      <div
        ref={listRef}
        className="wheel__list"
        role="listbox"
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled}
        aria-label={label}
        aria-activedescendant={`${idPrefix}-${value}`}
        onScroll={onScroll}
      >
        {values.map((n) => (
          <div key={n} id={`${idPrefix}-${n}`} role="option" aria-selected={n === value} className="wheel__item">
            {n}
          </div>
        ))}
      </div>
      <div className="wheel__band" aria-hidden="true" />
    </div>
  )
}
