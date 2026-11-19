import { useEffect } from 'react'
import type { RefObject } from 'react'
import { clamp } from '../core/math'
import { MAX_MINUTES as MAX, MIN_MINUTES as MIN } from '../core/timer'

const ROW = 48 // px, matches .wheel__item height
const VALUES = Array.from({ length: MAX - MIN + 1 }, (_, i) => MIN + i)

interface Props {
  value: number
  onChange: (minutes: number) => void
  disabled?: boolean
  listRef: RefObject<HTMLDivElement | null>
}

/** CSS scroll-snap wheel: 3 rows visible, the centred row is the selected value. */
export function MinutesWheel({ value, onChange, listRef, disabled = false }: Props) {
  // Sync scroll position when the value is set from outside (presets, first render).
  useEffect(() => {
    const el = listRef.current
    if (el && Math.round(el.scrollTop / ROW) !== value - MIN) el.scrollTop = (value - MIN) * ROW
  }, [value, listRef])

  const onScroll = () => {
    const el = listRef.current
    if (!el) return
    onChange(MIN + clamp(Math.round(el.scrollTop / ROW), 0, MAX - MIN))
  }

  return (
    <div className={disabled ? 'wheel wheel--disabled' : 'wheel'}>
      <div
        ref={listRef}
        className="wheel__list"
        role="listbox"
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled}
        aria-label="Study minutes"
        aria-activedescendant={`wheel-${value}`}
        onScroll={onScroll}
      >
        {VALUES.map((n) => (
          <div key={n} id={`wheel-${n}`} role="option" aria-selected={n === value} className="wheel__item">
            {n}
          </div>
        ))}
      </div>
      <div className="wheel__band" aria-hidden="true" />
    </div>
  )
}
