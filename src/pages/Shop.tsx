import { useState } from 'react'
import { Button } from '../components/Button'
import { ItemCard } from '../components/ItemCard'
import type { ItemState } from '../components/ItemCard'
import { Panel } from '../components/Panel'
import { CoinIcon, CoinPill } from '../components/CoinPill'
import { Tabs } from '../components/Tabs'
import { CATALOG, shopState } from '../core/game'
import type { CatalogItem } from '../core/game'
import { roomDef } from '../core/room'
import { accessoryDef } from '../core/slime'
import { useShopIcon } from '../room/shopIcons'
import { SHOP_TABS, sidebarHeading } from './shopData'
import { buyLabel, pickSelected, shopDetail, sidebarKind } from './shopDetail'
import type { GameStore } from './useGame'

/** Developer tools show under `npm run dev`, or on any build opened with `?dev` in the address. */
const DEV_TOOLS = import.meta.env.DEV || (typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('dev'))

interface ShopItem {
  id: string
  name: string
  price: number
  state: ItemState
  requiredLevel?: number
  /** False for placeholder items that cannot be bought yet. */
  real: boolean
}

interface ShopProps {
  store: GameStore
  /** Home calls this with a page name; the App passes it. Without it the "Start studying" button is not shown. */
  onNavigate?: (page: 'home') => void
  /** Test hooks: the tab and sub-category to open with, and the catalog to list. */
  initialTab?: string
  initialSub?: string
  catalog?: readonly CatalogItem[]
}

export function Shop({ store, onNavigate, initialTab = 'furniture', initialSub, catalog: source = CATALOG }: ShopProps) {
  const { game, dispatch } = store
  const [tabId, setTabId] = useState(initialTab)
  const tab = SHOP_TABS.find((t) => t.id === tabId) ?? SHOP_TABS[0]
  const [subId, setSubId] = useState(initialSub ?? tab.subs[0].id)
  const [selectedId, setSelectedId] = useState('')
  const [justBought, setJustBought] = useState('')
  const sub = tab.subs.find((s) => s.id === subId) ?? tab.subs[0]
  const catalog = source.filter((i) => i.category === tab.id && i.subcategory === sub.id)
  const items: ShopItem[] = catalog.map((i) => ({ id: i.id, name: i.name, price: i.price, requiredLevel: i.requiredLevel, state: shopState(game, i), real: true }))
  const selected = pickSelected(items, selectedId)
  const changeTab = (id: string) => {
    setTabId(id)
    setSubId((SHOP_TABS.find((t) => t.id === id) ?? SHOP_TABS[0]).subs[0].id)
    setSelectedId('')
  }
  const changeSub = (id: string) => {
    setSubId(id)
    setSelectedId('')
  }
  const buy = () => {
    if (!selected) return
    dispatch({ type: 'buy', id: selected.id })
    setJustBought(selected.id)
  }
  const isAccessory = selected ? accessoryDef(selected.id) !== undefined : false
  const kind = selected ? roomDef(selected.id)?.kind : undefined
  const wearable = selected !== null && selected.real && selected.state === 'owned' && isAccessory
  const wearing = selected !== null && game.wornItems.includes(selected.id)
  const detail = selected ? shopDetail({ state: selected.state, kind, isAccessory, price: selected.price }) : null
  const longSidebar = sidebarKind(tab.subs.length) === 'long'
  return (
    <main id="main" className="page page--shop">
      <div className="shop__head">
        <h1>Shop</h1>
        <CoinPill amount={game.coins} />
        <Tabs label="Shop categories" tabs={SHOP_TABS} active={tab.id} onChange={changeTab} />
        {DEV_TOOLS && <Button onClick={() => dispatch({ type: 'grantCoins', amount: 100 })}>Add 100 coins (dev only)</Button>}
      </div>
      {game.coins === 0 && (
        <div className="notice" role="status">
          <p>You have 0 coins. Finish a study session to earn some.</p>
          {onNavigate && <Button onClick={() => onNavigate('home')}>Start studying</Button>}
        </div>
      )}
      <div className="shop__body">
        <aside className={longSidebar ? 'sidebar sidebar--long' : 'sidebar sidebar--short'} aria-label={sidebarHeading(tab)}>
          <p className="sidebar__title">{sidebarHeading(tab)}</p>
          {longSidebar && (
            <select className="sidebar__select" aria-label={sidebarHeading(tab)} value={sub.id} onChange={(e) => changeSub(e.target.value)}>
              {tab.subs.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          )}
          <ul className="sidebar__list">
            {tab.subs.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  className="subtab"
                  aria-pressed={s.id === sub.id}
                  onClick={() => changeSub(s.id)}
                >
                  {s.label}
                </button>
              </li>
            ))}
          </ul>
        </aside>
        <div className="shop__main">
          {items.length === 0 && (
            <p className="notice" role="status">
              Nothing here yet. Try another category.
            </p>
          )}
          <ul className="grid" aria-label={sub.label}>
            {items.map((item) => (
              <li key={item.id}>
                <ShopCard item={item} selected={item.id === selected?.id} stampLands={item.id === justBought} onSelect={() => setSelectedId(item.id)} />
              </li>
            ))}
          </ul>
          {selected && detail && (
            <Panel className="buybar" aria-label="Selected item">
              <div>
                <p className="buybar__name">{selected.name}</p>
                <p className="small muted">
                  {detail.showCoin && <CoinIcon />} {detail.text}
                </p>
              </div>
              {wearable ? (
                <Button variant="primary" onClick={() => dispatch({ type: 'toggleWear', id: selected.id })}>
                  {wearing ? `Take off ${selected.name.toLowerCase()}` : `Wear ${selected.name.toLowerCase()}`}
                </Button>
              ) : (
                <Button variant="primary" disabled={!selected.real || selected.state !== 'default'} onClick={buy}>
                  {buyLabel(selected.state, selected.price, game.coins, isAccessory, selected.requiredLevel)}
                </Button>
              )}
            </Panel>
          )}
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
