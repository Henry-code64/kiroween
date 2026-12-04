import { describe, expect, it } from 'vitest'
import { SHOP_TABS, sidebarHeading } from './shopData'

describe('sidebarHeading', () => {
  it('names the room group as items, not "Room types"', () => {
    const room = SHOP_TABS.find((t) => t.id === 'furniture')!
    expect(sidebarHeading(room)).toBe('Room items')
  })

  it('keeps the clothes heading', () => {
    const clothes = SHOP_TABS.find((t) => t.id === 'clothes')!
    expect(sidebarHeading(clothes)).toBe('Clothes types')
  })
})
