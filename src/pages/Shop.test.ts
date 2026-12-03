import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { defaultSave } from '../core/save'
import { SHOP_TABS } from './shopData'
import { sidebarKind } from './shopDetail'
import { Shop } from './Shop'
import type { GameStore } from './useGame'

// The real icon maker draws on a canvas, which node does not have.
vi.mock('../room/shopIcons', () => ({ useShopIcon: () => undefined }))

function render(coins: number, extra: Record<string, unknown> = {}): string {
  const game = { ...defaultSave(), coins }
  const store: GameStore = { game, dispatch: () => {}, getLatest: () => game }
  return renderToStaticMarkup(createElement(Shop, { store, ...extra }))
}

describe('Shop', () => {
  it('has the main id and the head with title and coins before the tabs', () => {
    const html = render(130)
    expect(html).toContain('id="main"')
    expect(html).toContain('page page--shop')
    expect(html.indexOf('<h1')).toBeLessThan(html.indexOf('shop__head') + 200)
    expect(html.indexOf('coins')).toBeLessThan(html.indexOf('Shop categories'))
  })

  it('shows the zero-coin notice with Start studying only when onNavigate is given', () => {
    const none = render(0, { onNavigate: () => {} })
    expect(none).toContain('You have 0 coins. Finish a study session to earn some.')
    expect(none).toContain('Start studying')
    expect(render(0)).not.toContain('Start studying')
    expect(render(130, { onNavigate: () => {} })).not.toContain('Finish a study session to earn some.')
  })

  it('renders an empty sub-category with a notice and without throwing', () => {
    const html = render(130, { catalog: [] })
    expect(html).toContain('Nothing here yet. Try another category.')
  })

  it('Room tab has a select, Clothes tab does not', () => {
    expect(render(130)).toContain('<select')
    expect(render(130)).toContain('sidebar--long')
    const clothes = render(130, { initialTab: 'clothes' })
    expect(clothes).not.toContain('<select')
    expect(clothes).toContain('sidebar--short')
    expect(sidebarKind(SHOP_TABS[0].subs.length)).toBe('long')
    expect(sidebarKind(SHOP_TABS[1].subs.length)).toBe('short')
  })

  it('shows no price for an owned selected item', () => {
    const html = render(130, { initialTab: 'furniture', initialSub: 'seating' })
    expect(html).toContain('Owned. Goes in your room. Add it with Edit room on Home.')
  })
})
