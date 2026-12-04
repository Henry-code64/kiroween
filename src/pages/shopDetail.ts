import type { ItemState } from '../components/ItemCard'
import { PURSE_HAUNTED } from '../core/funnyText'

/** Where an item goes, by its room kind. */
const WHERE: Record<string, string> = {
  wall: 'covers your walls',
  floor: 'covers your floor',
  rug: 'goes on your floor',
  furniture: 'goes in your room',
  addon: 'goes on a table top',
}

/** Text after "Owned. " for each kind. */
const OWNED_WHERE: Record<string, string> = {
  wall: 'Covers your walls.',
  floor: 'Covers your floor.',
  rug: 'Goes on your floor.',
  furniture: 'Goes in your room.',
  addon: 'Goes on a table top.',
}

export interface ShopDetailInput {
  state: ItemState
  /** Room kind of the item (wall, floor, rug, furniture, addon), if it has one. */
  kind: string | undefined
  isAccessory: boolean
  price: number
}

/** The detail line under the selected item. Owned items show ownership, never a price. */
export function shopDetail({ state, kind, isAccessory, price }: ShopDetailInput): { text: string; showCoin: boolean } {
  if (state === 'owned') {
    if (isAccessory) return { text: 'Owned. Your slime wears it.', showCoin: false }
    const base = `Owned. ${(kind && OWNED_WHERE[kind]) ?? OWNED_WHERE.furniture}`
    const addable = kind !== undefined && kind !== 'wall' && kind !== 'floor'
    return { text: addable ? `${base} Add it with Edit room on Home.` : base, showCoin: false }
  }
  if (isAccessory) return { text: 'A reward for finishing a study session, your slime wears it', showCoin: false }
  return { text: `${price} coins, ${(kind && WHERE[kind]) ?? WHERE.furniture}`, showCoin: true }
}

/** Label of the buy button. */
export function buyLabel(state: ItemState, price: number, coins: number, isAccessory: boolean, level: number | undefined): string {
  switch (state) {
    case 'owned':
      return 'Owned'
    case 'locked':
      return isAccessory ? 'Study to unlock' : `Needs level ${level}`
    case 'unaffordable': {
      const missing = Math.max(price - coins, 0)
      return `${PURSE_HAUNTED} Earn ${missing} more ${missing === 1 ? 'coin' : 'coins'}`
    }
    default:
      return `Buy for ${price} coins`
  }
}

/** The item with this id, else the first item, else null. */
export function pickSelected<T extends { id: string }>(items: readonly T[], id: string): T | null {
  return items.find((i) => i.id === id) ?? items[0] ?? null
}

/** Tabs with more than 4 sub-categories use a select on small screens. */
export function sidebarKind(subCount: number): 'long' | 'short' {
  return subCount > 4 ? 'long' : 'short'
}
