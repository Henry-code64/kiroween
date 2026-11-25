
export interface SubCategory {
  id: string
  label: string
}

export interface ShopTab {
  id: string
  label: string
  subs: SubCategory[]
}

/** Tabs and sub-categories, backed by src/data/items.json (Room = "furniture", Clothes = "clothes"). */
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
      { id: 'head', label: 'Hats and bows' },
      { id: 'extras', label: 'Extras' },
    ],
  },
]
