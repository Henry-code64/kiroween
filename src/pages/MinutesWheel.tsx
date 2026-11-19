import { useEffect } from 'react'
import type { RefObject } from 'react'
import { clamp } from '../core/math'

const MIN = 1
const MAX = 120
const ROW = 48 // px, matches .wheel__item height
const VALUES = Array.from({ length: MAX - MIN + 1 }, (_, i) => MIN + i)

interface Props {
  value: number
  onChange: (minutes: number) => void
  listRef: RefObject<HTMLDivElement | null>
}

/** CSS scroll-snap wheel: 3 rows visible, the centred row is the selected value. */
export function MinutesWheel({ value, onChange, listRef }: Props) {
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
    <div className="wheel">
      <div
        ref={listRef}
        className="wheel__list"
        role="listbox"
        tabIndex={0}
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
