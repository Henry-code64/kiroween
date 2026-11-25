import { useState } from 'react'
import { Button } from '../components/Button'
import { ItemCard } from '../components/ItemCard'
import type { ItemState } from '../components/ItemCard'
import { Panel } from '../components/Panel'
import { StitchIcon, StitchPill } from '../components/StitchPill'
import { Tabs } from '../components/Tabs'
import { CATALOG, shopState } from '../core/game'
import { roomDef } from '../core/room'
import { accessoryDef } from '../core/slime'
import { useShopIcon } from '../room/shopIcons'
import { SHOP_TABS } from './shopData'
import type { GameStore } from './useGame'

/** Developer tools show under `npm run dev`, or on any build opened with `?dev` in the address. */
const DEV_TOOLS = import.meta.env.DEV || new URLSearchParams(window.location.search).has('dev')

interface ShopItem {
  id: string
  name: string
  price: number
  state: ItemState
  requiredLevel?: number
  /** False for placeholder items that cannot be bought yet. */
  real: boolean
}

const WHERE: Record<string, string> = {
  wall: 'covers your walls',
  floor: 'covers your floor',
  rug: 'goes on your floor',
  furniture: 'goes in your room',
  addon: 'goes on a table top',
}

export function Shop({ store }: { store: GameStore }) {
  const { game, dispatch } = store
  const [tabId, setTabId] = useState('furniture')
  const tab = SHOP_TABS.find((t) => t.id === tabId) ?? SHOP_TABS[0]
  const [subId, setSubId] = useState(tab.subs[0].id)
  const [selectedId, setSelectedId] = useState('')
  const [justBought, setJustBought] = useState('')
  const sub = tab.subs.find((s) => s.id === subId) ?? tab.subs[0]
  const catalog = CATALOG.filter((i) => i.category === tab.id && i.subcategory === sub.id)
  const items: ShopItem[] =
    catalog.length > 0
      ? catalog.map((i) => ({ id: i.id, name: i.name, price: i.price, requiredLevel: i.requiredLevel, state: shopState(game, i), real: true }))
      : []
  const selected = items.find((i) => i.id === selectedId) ?? items[0]
  const changeTab = (id: string) => {
    setTabId(id)
    setSubId((SHOP_TABS.find((t) => t.id === id) ?? SHOP_TABS[0]).subs[0].id)
    setSelectedId('')
  }
  const buy = () => {
    dispatch({ type: 'buy', id: selected.id })
    setJustBought(selected.id)
  }
  const buyLabel =
    selected.state === 'owned'
      ? 'Owned'
      : selected.state === 'locked'
        ? accessoryDef(selected.id)
          ? 'Unlocks when you finish a study session'
          : `Needs level ${selected.requiredLevel}`
        : selected.state === 'unaffordable'
          ? 'Not enough stitches'
          : `Buy for ${selected.price} stitches`
  const kind = roomDef(selected.id)?.kind
  const wearable = selected.real && selected.state === 'owned' && accessoryDef(selected.id) !== undefined
  const wearing = game.wornItems.includes(selected.id)
  const where = accessoryDef(selected.id) ? 'your slime wears it' : ((kind && WHERE[kind]) ?? 'goes in your room')
  const priceText = accessoryDef(selected.id) ? 'A reward for finishing a study session' : `${selected.price} stitches`
  return (
    <main className="page page--shop">
      <h1>Shop</h1>
      <div className="shop__head">
        <Tabs label="Shop categories" tabs={SHOP_TABS} active={tab.id} onChange={changeTab} />
        <StitchPill amount={game.stitches} />
        {DEV_TOOLS && <Button onClick={() => dispatch({ type: 'grantStitches', amount: 100 })}>Add 100 stitches (dev only)</Button>}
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
                <ShopCard item={item} selected={item.id === selected.id} stampLands={item.id === justBought} onSelect={() => setSelectedId(item.id)} />
              </li>
            ))}
          </ul>
          <Panel className="buybar" aria-label="Selected item">
            <div>
              <p className="buybar__name">{selected.name}</p>
              <p className="small muted">
                {!accessoryDef(selected.id) && <StitchIcon />} {priceText}, {where}
                {selected.state === 'owned' && kind !== undefined && kind !== 'wall' && kind !== 'floor' ? '. Add it with Edit room on Home.' : ''}
              </p>
            </div>
            {wearable ? (
              <Button variant="primary" onClick={() => dispatch({ type: 'toggleWear', id: selected.id })}>
                {wearing ? `Take off ${selected.name.toLowerCase()}` : `Wear ${selected.name.toLowerCase()}`}
              </Button>
            ) : (
              <Button variant="primary" disabled={!selected.real || selected.state !== 'default'} onClick={buy}>
                {buyLabel}
              </Button>
            )}
          </Panel>
        </div>
      </div>
    </main>
  )
}

/** A shop card; real catalog items get their 128px icon. */
function ShopCard({ item, selected, stampLands, onSelect }: { item: ShopItem; selected: boolean; stampLands: boolean; onSelect: () => void }) {
  const icon = useShopIcon(item.id)
  return (
    <ItemCard
      name={item.name}
      price={item.price}
      state={item.state}
      requiredLevel={item.requiredLevel}
      lockedText={accessoryDef(item.id) ? 'Study reward' : undefined}
      icon={item.real ? icon : undefined}
      selected={selected}
      stampLands={stampLands}
      onSelect={onSelect}
    />
  )
}
