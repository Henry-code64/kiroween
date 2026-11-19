export interface TabItem {
  id: string
  label: string
}

interface Props {
  label: string
  tabs: TabItem[]
  active: string
  onChange: (id: string) => void
}

/** Top tab row. Switching is instant: no transition. */
export function Tabs({ label, tabs, active, onChange }: Props) {
  return (
    <div className="tabs" role="group" aria-label={label}>
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          className="tab"
          aria-pressed={t.id === active}
          onClick={() => onChange(t.id)}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}
