import { useEffect, useRef } from 'react'
import { clamp } from '../core/math'

const ROW = 48 // px, matches .wheel__item height

interface Props {
  options: { value: string; label: string }[]
  value: string
  /** Accessible name, for example "Focus music". */
  label: string
  onChange: (value: string) => void
  /** Prefix for option ids, so two wheels on one page do not clash. */
  idPrefix?: string
}

/** CSS scroll-snap wheel for text choices: 3 rows visible, the centred row is selected. */
export function ChoiceWheel({ options, value, label, onChange, idPrefix = 'choice' }: Props) {
  const listRef = useRef<HTMLDivElement>(null)
  const index = Math.max(0, options.findIndex((o) => o.value === value))

  // Sync scroll position when the value is set from outside (first render).
  useEffect(() => {
    const el = listRef.current
    if (el && Math.round(el.scrollTop / ROW) !== index) el.scrollTop = index * ROW
  }, [index])

  const onScroll = () => {
    const el = listRef.current
    if (!el) return
    const next = options[clamp(Math.round(el.scrollTop / ROW), 0, options.length - 1)]
    if (next && next.value !== value) onChange(next.value)
  }

  return (
    <div className="wheel wheel--compact">
      <div
        ref={listRef}
        className="wheel__list"
        role="listbox"
        tabIndex={0}
        aria-label={label}
        aria-activedescendant={`${idPrefix}-${options[index]?.value}`}
        onScroll={onScroll}
      >
        {options.map((o) => (
          <div key={o.value} id={`${idPrefix}-${o.value}`} role="option" aria-selected={o.value === value} className="wheel__item">
            {o.label}
          </div>
        ))}
      </div>
      <div className="wheel__band" aria-hidden="true" />
    </div>
  )
}
