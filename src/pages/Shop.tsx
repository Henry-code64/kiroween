import { useState } from 'react'
import { Button } from '../components/Button'
import { ItemCard } from '../components/ItemCard'
import { Panel } from '../components/Panel'
import { StitchIcon, StitchPill } from '../components/StitchPill'
import { Tabs } from '../components/Tabs'
import { SHOP_TABS, placeholderItems } from './shopData'

const BALANCE = 48 // placeholder

export function Shop() {
  const [tabId, setTabId] = useState('furniture')
  const tab = SHOP_TABS.find((t) => t.id === tabId) ?? SHOP_TABS[0]
  const [subId, setSubId] = useState(tab.subs[0].id)
  const [selectedId, setSelectedId] = useState('')

  const sub = tab.subs.find((s) => s.id === subId) ?? tab.subs[0]
  const items = placeholderItems(sub.id)
  const selected = items.find((i) => i.id === selectedId) ?? items[0]

  const changeTab = (id: string) => {
    setTabId(id)
    setSubId((SHOP_TABS.find((t) => t.id === id) ?? SHOP_TABS[0]).subs[0].id)
    setSelectedId('')
  }

  const buyLabel =
    selected.state === 'owned'
      ? 'Owned'
      : selected.state === 'locked'
        ? `Needs level ${selected.requiredLevel}`
        : selected.state === 'unaffordable'
          ? 'Not enough stitches'
          : `Buy for ${selected.price} stitches`

  return (
    <main className="page page--shop">
      <h1>Shop</h1>
      <div className="shop__head">
        <Tabs label="Shop categories" tabs={SHOP_TABS} active={tab.id} onChange={changeTab} />
        <StitchPill amount={BALANCE} />
      </div>
      <div className="shop__body">
        <aside className="sidebar" aria-label={`${tab.label} types`}>
          <p className="sidebar__title">{tab.label} types</p>
          <ul className="sidebar__list">
            {tab.subs.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  className="subtab"
                  aria-pressed={s.id === sub.id}
                  onClick={() => {
                    setSubId(s.id)
                    setSelectedId('')
                  }}
                >
                  {s.label}
                </button>
              </li>
            ))}
          </ul>
        </aside>
        <div className="shop__main">
          <ul className="grid" aria-label={sub.label}>
            {items.map((item) => (
              <li key={item.id}>
                <ItemCard
                  name={item.name}
                  price={item.price}
                  state={item.state}
                  requiredLevel={item.requiredLevel}
                  selected={item.id === selected.id}
                  onSelect={() => setSelectedId(item.id)}
                />
              </li>
            ))}
          </ul>
          <Panel className="buybar" aria-label="Selected item">
            <div>
              <p className="buybar__name">{selected.name}</p>
              <p className="small muted">
                <StitchIcon /> {selected.price} stitches, goes in your room
              </p>
            </div>
            <Button variant="primary" disabled={selected.state !== 'default'}>
              {buyLabel}
            </Button>
          </Panel>
        </div>
      </div>
    </main>
  )
}
