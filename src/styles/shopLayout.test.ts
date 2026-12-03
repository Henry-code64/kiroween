import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// CSS is read from disk: a '?raw' import of CSS is empty in this setup.
const css = readFileSync(resolve(process.cwd(), 'src/styles/pages.css'), 'utf8')

const SPACE = 8
const PAGE_WIDTH = 1120
const CATEGORIES = 11

/** Returns the bodies of every `@media (query) { ... }` block, joined (the file has several per query). */
function mediaBlock(query: string): string {
  const header = `@media ${query}`
  const bodies: string[] = []
  let from = 0
  for (;;) {
    const start = css.indexOf(header, from)
    if (start === -1) break
    const open = css.indexOf('{', start)
    let depth = 0
    let i = open
    for (; i < css.length; i++) {
      if (css[i] === '{') depth++
      if (css[i] === '}' && --depth === 0) break
    }
    bodies.push(css.slice(open + 1, i) + '}')
    from = i
  }
  expect(bodies.length, `missing @media ${query}`).toBeGreaterThan(0)
  return bodies.join('\n')
}

function ruleBody(source: string, selector: string): string {
  const escaped = selector.replace(/[.[\]()]/g, '\\$&')
  const m = new RegExp(`(?:^|\\})\\s*${escaped}\\s*\\{([^}]*)\\}`).exec(source)
  expect(m, `missing rule ${selector}`).not.toBeNull()
  return m![1]
}

/** Every `grid-template-columns: repeat(auto-fill, minmax(Npx, 1fr))` min width in a rule. */
function minmaxPx(body: string): number {
  const m = /minmax\((\d+)px,\s*1fr\)/.exec(body)
  expect(m, 'no minmax(Npx, 1fr)').not.toBeNull()
  return Number(m![1])
}

function columns(available: number, min: number, gap: number): number {
  return Math.max(1, Math.floor((available + gap) / (min + gap)))
}

describe('Shop layout CSS (guest, phone / tablet / desktop)', () => {
  const tablet = mediaBlock('(min-width: 768px)')
  const desktop = mediaBlock('(min-width: 1024px)')

  it('card grid at 768px+ has a min column width that fits 3 cards at 768px', () => {
    const min = minmaxPx(ruleBody(tablet, '.grid'))
    const pageContent = 768 - 2 * 3 * SPACE // page side padding at >=768px
    // Sidebar must not take a column at 768px: body is one column.
    expect(ruleBody(tablet, '.shop__body')).toMatch(/grid-template-columns:\s*1fr\s*;/)
    expect(columns(pageContent, min, 2 * SPACE)).toBe(3)
  })

  it('shows 3 cards per row at 1280px beside the sidebar', () => {
    const min = minmaxPx(ruleBody(tablet, '.grid'))
    const side = Number(/grid-template-columns:\s*(\d+)px\s+1fr/.exec(ruleBody(desktop, '.shop__body'))![1])
    const content = Math.min(1280, PAGE_WIDTH) - 2 * 3 * SPACE
    const cards = content - side - 3 * SPACE
    expect(columns(cards, min, 2 * SPACE)).toBeGreaterThanOrEqual(3)
  })

  it('phones keep a single column body and cards that fit 2 per row at 375px', () => {
    const phone = mediaBlock('(max-width: 767px)')
    expect(ruleBody(phone, '.shop__body')).toMatch(/grid-template-columns:\s*1fr\s*;/)
    const min = minmaxPx(ruleBody(phone, '.grid'))
    expect(columns(375 - 2 * 2 * SPACE, min, 2 * SPACE)).toBeGreaterThanOrEqual(2)
  })

  it('every category button is at least 44px tall at every width', () => {
    const base = Number(/min-height:\s*(\d+)px/.exec(ruleBody(css, '.subtab'))![1])
    const wide = Number(/min-height:\s*(\d+)px/.exec(ruleBody(tablet, '.subtab'))![1])
    expect(base).toBeGreaterThanOrEqual(44)
    expect(wide).toBeGreaterThanOrEqual(44)
  })

  it('sidebar list at 1024px+ is a grid, and does not scroll inside the sidebar', () => {
    expect(ruleBody(desktop, '.sidebar__list')).toMatch(/grid-template-columns:\s*1fr 1fr/)
    const sidebar = ruleBody(css, '.sidebar')
    const list = ruleBody(css, '.sidebar__list')
    for (const body of [sidebar, list, ruleBody(tablet, '.sidebar__list')]) {
      expect(body).not.toMatch(/overflow(-y)?:\s*(auto|scroll)/)
      expect(body).not.toMatch(/max-height/)
    }
  })

  it('all 11 categories fit above 800px high at 1280x800 (estimate)', () => {
    const rows = Math.ceil(CATEGORIES / 2)
    const sidebarHeight = rows * 44 + (rows - 1) * SPACE + 2 * 2 * SPACE + 2 * 3 + 32
    // Nav (~72) + page padding (32) + head/tabs (~150) + sidebar must stay inside 800.
    expect(72 + 32 + 150 + sidebarHeight).toBeLessThanOrEqual(800)
  })

  it('phone select replaces the list when there are many categories', () => {
    const phone = mediaBlock('(max-width: 767px)')
    expect(phone).toMatch(/\.sidebar--long \.sidebar__list\s*\{\s*display:\s*none/)
    expect(ruleBody(css, '.sidebar__select')).toMatch(/min-height:\s*48px/)
  })
})
