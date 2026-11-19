import type { ItemState } from '../components/ItemCard'

export interface SubCategory {
  id: string
  label: string
}

export interface ShopTab {
  id: string
  label: string
  subs: SubCategory[]
}

/** Tabs and sub-categories. Replace with data derived from src/data/catalog.json later. */
export const SHOP_TABS: ShopTab[] = [
  {
    id: 'food',
    label: 'Food',
    subs: [
      { id: 'snacks', label: 'Snacks' },
      { id: 'drinks', label: 'Drinks' },
    ],
  },
  {
    id: 'furniture',
    label: 'Furniture',
    subs: [
      { id: 'chairs', label: 'Chairs' },
      { id: 'tables', label: 'Tables' },
      { id: 'beds', label: 'Beds' },
      { id: 'plants', label: 'Plants' },
      { id: 'lamps', label: 'Lamps' },
    ],
  },
  {
    id: 'clothes',
    label: 'Clothes',
    subs: [
      { id: 'hats', label: 'Hats' },
      { id: 'scarves', label: 'Scarves' },
      { id: 'costumes', label: 'Costumes' },
    ],
  },
]

export interface PlaceholderItem {
  id: string
  name: string
  price: number
  state: ItemState
  requiredLevel?: number
}

// One item in every card state, then plain ones.
const SAMPLE: Omit<PlaceholderItem, 'id' | 'name'>[] = [
  { price: 10, state: 'default' },
  { price: 15, state: 'default' },
  { price: 20, state: 'owned' },
  { price: 60, state: 'unaffordable' },
  { price: 50, state: 'locked', requiredLevel: 5 },
  { price: 18, state: 'default' },
  { price: 14, state: 'default' },
  { price: 8, state: 'default' },
]

export function placeholderItems(subId: string): PlaceholderItem[] {
  return SAMPLE.map((s, i) => ({ ...s, id: `${subId}-${i + 1}`, name: `Sample item ${i + 1}` }))
}
