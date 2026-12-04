import items from '../data/items.json'
import { findSpot, isPlaceable, moveItem, moveItemTo, removeItem, roomDef, rotateItem } from './room'
import { addGrave, removeOldestGrave } from './graveyard'
import { isConsistent, type SaveData } from './save'
import { accessoryDef, toggleWorn } from './slime'

/** Shop catalog entry (src/data/items.json, see .kiro/steering/data-model.md). */
export interface CatalogItem {
  id: string
  category: 'food' | 'furniture' | 'clothes'
  subcategory: string
  name: string
  price: number
  sprite: string
  requiredLevel?: number
}

export const CATALOG: readonly CatalogItem[] = items as CatalogItem[]

export function catalogItem(id: string): CatalogItem | undefined {
  return CATALOG.find((i) => i.id === id)
}

export type ShopState = 'default' | 'owned' | 'locked' | 'unaffordable'

export function shopState(game: SaveData, item: CatalogItem): ShopState {
  if (game.ownedItems.includes(item.id)) return 'owned'
  if (accessoryDef(item.id)) return 'locked' // accessories are earned, not bought
  if (item.requiredLevel !== undefined && game.level < item.requiredLevel) return 'locked'
  if (item.price > game.coins) return 'unaffordable'
  return 'default'
}

/** Accessories the player has not unlocked yet, in catalog order. */
export function lockedAccessories(game: SaveData): string[] {
  return CATALOG.filter((i) => accessoryDef(i.id) && !game.ownedItems.includes(i.id)).map((i) => i.id)
}

/**
 * The accessory a finished study session unlocks: a random locked one picked by `roll` in [0, 1),
 * or null when every accessory is unlocked.
 */
export function rewardFor(game: SaveData, roll: number): string | null {
  const locked = lockedAccessories(game)
  if (locked.length === 0) return null
  const r = Number.isFinite(roll) ? Math.min(Math.max(roll, 0), 0.999999) : 0
  return locked[Math.floor(r * locked.length)]
}

/** Coins a finished study session earns: one per whole minute studied. */
export const COINS_PER_MINUTE = 1

export function coinsForSession(minutes: number): number {
  return Number.isFinite(minutes) && minutes > 0 ? Math.floor(minutes) * COINS_PER_MINUTE : 0
}

export type GameAction =
  | { type: 'buy'; id: string }
  /** Puts an owned, unplaced item in the first free spot. */
  | { type: 'place'; id: string }
  | { type: 'move'; id: string; dx: number; dy: number }
  | { type: 'moveTo'; id: string; x: number; y: number }
  | { type: 'rotate'; id: string }
  | { type: 'remove'; id: string }
  /**
   * A study session ran to the end: earn one coin per minute of the session, and unlock the
   * accessory `rewardFor(state, roll)` picks and wear it. A session stopped early earns nothing,
   * so it never sends this action.
   */
  | { type: 'finishStudy'; minutes: number; roll: number }
  /** Puts an owned accessory on the slime, or takes it off. */
  | { type: 'toggleWear'; id: string }
  /** Uses an owned wall or floor style. */
  | { type: 'useStyle'; id: string }
  /** A session was quit early: add a tombstone (`at` is ms since the epoch). */
  | { type: 'addGrave'; minutes: number; at: number }
  /** A session finished: the oldest tombstone goes. */
  | { type: 'removeOldestGrave' }
  /** Developer tools only (`?dev`): add coins without studying. */
  | { type: 'grantCoins'; amount: number }
  /**
   * Swaps in a whole save (for example one read from the cloud). Ignored unless the save is
   * consistent and its numbers are valid, so the caller must still validate it with `readSave`.
   */
  | { type: 'replaceSave'; save: SaveData }

/** Pure reducer. Any action that is not allowed returns the same state object. */
export function gameReducer(state: SaveData, action: GameAction): SaveData {
  const withPlaced = (next: SaveData['placedItems'] | null) => (next ? { ...state, placedItems: next } : state)
  switch (action.type) {
    case 'buy': {
      const item = catalogItem(action.id)
      if (!item || shopState(state, item) !== 'default') return state
      const next = { ...state, coins: state.coins - item.price, ownedItems: [...state.ownedItems, item.id] }
      const kind = roomDef(item.id)?.kind
      if (kind === 'wall') next.wallStyle = item.id
      if (kind === 'floor') next.floorStyle = item.id
      return next
    }
    case 'place': {
      if (!state.ownedItems.includes(action.id) || !isPlaceable(action.id)) return state
      if (state.placedItems.some((p) => p.id === action.id)) return state
      const spot = findSpot(state.placedItems, action.id)
      return spot ? { ...state, placedItems: [...state.placedItems, spot] } : state
    }
    case 'move':
      return withPlaced(moveItem(state.placedItems, action.id, Math.trunc(action.dx), Math.trunc(action.dy)))
    case 'moveTo':
      return withPlaced(moveItemTo(state.placedItems, action.id, Math.trunc(action.x), Math.trunc(action.y)))
    case 'rotate':
      return withPlaced(rotateItem(state.placedItems, action.id))
    case 'remove':
      return state.placedItems.some((p) => p.id === action.id) ? { ...state, placedItems: removeItem(state.placedItems, action.id) } : state
    case 'finishStudy': {
      const earned = coinsForSession(action.minutes)
      const id = rewardFor(state, action.roll)
      if (!id && earned === 0) return state
      const next = { ...state, coins: state.coins + earned }
      if (!id) return next
      return { ...next, ownedItems: [...state.ownedItems, id], wornItems: toggleWorn(state.wornItems, id) }
    }
    case 'toggleWear':
      if (!state.ownedItems.includes(action.id) || !accessoryDef(action.id)) return state
      return { ...state, wornItems: toggleWorn(state.wornItems, action.id) }
    case 'useStyle': {
      const kind = roomDef(action.id)?.kind
      if (!state.ownedItems.includes(action.id)) return state
      if (kind === 'wall') return { ...state, wallStyle: action.id }
      if (kind === 'floor') return { ...state, floorStyle: action.id }
      return state
    }
    case 'addGrave':
      return Number.isFinite(action.minutes) && action.minutes > 0 && Number.isFinite(action.at)
        ? { ...state, graves: addGrave(state.graves ?? [], Math.floor(action.minutes), action.at) }
        : state
    case 'removeOldestGrave':
      return state.graves?.length ? { ...state, graves: removeOldestGrave(state.graves) } : state
    case 'grantCoins': {
      const amount = Math.trunc(action.amount)
      return amount > 0 ? { ...state, coins: state.coins + amount } : state
    }
    case 'replaceSave': {
      const s = action.save
      const count = (n: number) => Number.isInteger(n) && n >= 0
      // isConsistent checks the rules between fields; the numbers are checked here.
      const numbersOk = count(s.coins) && count(s.exp) && count(s.energy) && Number.isInteger(s.level) && s.level >= 1
      return numbersOk && isConsistent(s) ? s : state
    }
  }
}
