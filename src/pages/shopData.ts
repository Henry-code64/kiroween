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

/**
 * Tabs and sub-categories. The Room tab ("furniture" category) is backed by src/data/items.json;
 * Clothes still shows placeholder items.
 */
export const SHOP_TABS: ShopTab[] = [
  {
    id: 'furniture',
    label: 'Room',
    subs: [
      { id: 'walls', label: 'Walls' },
      { id: 'floors', label: 'Floors' },
      { id: 'rugs', label: 'Rugs' },
      { id: 'seating', label: 'Seating' },
      { id: 'tables', label: 'Tables' },
      { id: 'beds', label: 'Beds' },
      { id: 'storage', label: 'Storage' },
      { id: 'kitchen', label: 'Kitchen' },
      { id: 'bath', label: 'Bath' },
      { id: 'decor', label: 'Decor' },
      { id: 'addons', label: 'Table add-ons' },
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
