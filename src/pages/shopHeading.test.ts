import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { SHOP_TABS, sidebarHeading } from './shopData'

const shop = readFileSync('src/pages/Shop.tsx', 'utf8')
const data = readFileSync('src/pages/shopData.ts', 'utf8')

describe('Shop sidebar heading source', () => {
  it('has no "Room types" wording in the Shop page or its data', () => {
    expect(shop).not.toContain('Room types')
    expect(data).not.toContain('Room types')
  })

  it('uses one heading for title, aside label and phone dropdown label', () => {
    expect(shop).toContain('<p className="sidebar__title">{sidebarHeading(tab)}</p>')
    expect(shop).toContain('<aside className={longSidebar ? \'sidebar sidebar--long\' : \'sidebar sidebar--short\'} aria-label={sidebarHeading(tab)}>')
    expect(shop).toContain('<select className="sidebar__select" aria-label={sidebarHeading(tab)}')
  })

  it('keeps every room group entry listed under the heading', () => {
    const room = SHOP_TABS.find((t) => t.id === 'furniture')!
    expect(sidebarHeading(room)).toBe('Room items')
    const labels = room.subs.map((s) => s.label)
    for (const l of ['Walls', 'Floors', 'Beds', 'Decor']) expect(labels).toContain(l)
    expect(room.subs).toHaveLength(11)
  })

  it('heading is never empty and never ends in a bare "types" for room items', () => {
    for (const t of SHOP_TABS) expect(sidebarHeading(t).trim().length).toBeGreaterThan(0)
    expect(sidebarHeading(SHOP_TABS[0])).not.toMatch(/types$/)
  })
})
