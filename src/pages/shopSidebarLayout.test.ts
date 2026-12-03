import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { SHOP_TABS } from './shopData'

const css = readFileSync('src/styles/pages.css', 'utf8')
const source = readFileSync('src/pages/Shop.tsx', 'utf8')

/** Returns the body of the first `@media (min-width: <px>px) { ... }` block. */
function mediaBlock(minWidth: number): string {
  const start = css.indexOf(`@media (min-width: ${minWidth}px) {\n  .shop__body`)
  expect(start).toBeGreaterThan(-1)
  let depth = 0
  for (let i = css.indexOf('{', start); i < css.length; i++) {
    if (css[i] === '{') depth++
    if (css[i] === '}' && --depth === 0) return css.slice(start, i + 1)
  }
  throw new Error('unbalanced media block')
}

describe('Shop category list at desktop width', () => {
  const room = SHOP_TABS.find((t) => t.id === 'furniture')!

  it('the Room tab has an odd number of categories, ending in Table add-ons', () => {
    expect(room.subs.length).toBe(11)
    expect(room.subs.length % 2).toBe(1)
    expect(room.subs[room.subs.length - 1].label).toBe('Table add-ons')
  })

  it('uses two columns from 1024px up', () => {
    expect(mediaBlock(1024)).toMatch(/\.sidebar__list\s*\{[^}]*grid-template-columns:\s*1fr 1fr/)
  })

  it('lets an odd last item span both columns so its label stays on one line', () => {
    expect(mediaBlock(1024)).toMatch(
      /\.sidebar__list > :last-child:nth-child\(odd\)\s*\{[^}]*grid-column:\s*1\s*\/\s*-1/,
    )
  })

  it('renders each category button as a direct child of an li in .sidebar__list', () => {
    expect(source).toMatch(/<ul className="sidebar__list">[\s\S]*<li key=\{s\.id\}>\s*<button/)
  })

  it('keeps the tablet and phone rules unchanged', () => {
    expect(mediaBlock(768)).toContain('repeat(auto-fill, minmax(152px, 1fr))')
    expect(css).toMatch(/@media \(max-width: 767px\)[\s\S]*\.sidebar__list\s*\{\s*display:\s*flex;\s*overflow-x:\s*auto/)
    expect(css).not.toMatch(/!important/)
  })

  it('does not remove or hide any category', () => {
    expect(css).not.toMatch(/\.subtab[^{]*\{[^}]*display:\s*none/)
  })
})
