/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// CSS and TSX are read from disk: a '?raw' import of CSS is empty in this setup.
const root = process.cwd()
const read = (p: string) => readFileSync(resolve(root, p), 'utf8')
const pagesCss = read('src/styles/pages.css')
const baseCss = read('src/styles/base.css')
const shopSrc = read('src/pages/Shop.tsx')

/** The declaration body of the first rule whose selector is exactly `selector`. */
function rule(css: string, selector: string): string {
  const esc = selector.replace(/[.*+?^${}()|[\]\\>]/g, '\\$&')
  const m = new RegExp(`(?:^|\\})\\s*${esc}\\s*\\{([^}]*)\\}`, 'm').exec(css)
  return m ? m[1] : ''
}

describe('Shop zero-coin notice: markup keeps text and button', () => {
  it('shows the zero-coin text only when coins are 0', () => {
    expect(shopSrc).toContain('game.coins === 0')
    expect(shopSrc).toContain('You have 0 coins. Finish a study session to earn some.')
  })
  it('keeps the "Start studying" button that goes home', () => {
    expect(shopSrc).toMatch(/onNavigate\('home'\)[\s\S]{0,40}Start studying/)
  })
  it('keeps the coin pill in the page head', () => {
    expect(shopSrc).toContain('<CoinPill amount={game.coins} />')
  })
})

describe('Shop zero-coin notice: compact single row (P1)', () => {
  const notice = rule(pagesCss, '.page--shop > .notice')
  const text = rule(pagesCss, '.page--shop > .notice > p')
  const btn = rule(pagesCss, '.page--shop > .notice .btn')

  it('has a page-layer rule for the notice', () => {
    expect(notice).not.toBe('')
  })
  it('is one non-wrapping flex row', () => {
    expect(notice).toMatch(/display:\s*flex/)
    expect(notice).toMatch(/flex-wrap:\s*nowrap/)
    expect(notice).toMatch(/align-items:\s*center/)
  })
  it('drops the box padding and background of the base .notice', () => {
    expect(baseCss).toMatch(/\.notice\s*\{[^}]*padding:\s*calc\(var\(--space\) \* 2\)/)
    expect(notice).toMatch(/padding:\s*0 0 0 var\(--space\)/)
    expect(notice).toMatch(/background:\s*none/)
  })
  it('lets the text shrink and the button keep its own width', () => {
    expect(text).toMatch(/flex:\s*1 1 0/)
    expect(text).toMatch(/min-width:\s*0/)
    expect(btn).toMatch(/flex:\s*none/)
    expect(btn).toMatch(/white-space:\s*nowrap/)
  })
  it('does not stretch the button to full width', () => {
    expect(btn).not.toMatch(/width:\s*100%/)
    expect(notice).not.toMatch(/grid/)
  })
  it('keeps the text at 14px or more and the button at least 44px tall', () => {
    const size = /font-size:\s*(\d+)px/.exec(text)
    expect(size).not.toBeNull()
    expect(Number(size![1])).toBeGreaterThanOrEqual(14)
    const btnBase = rule(read('src/styles/components.css'), '.btn')
    expect(btnBase).toMatch(/min-height:\s*48px/)
  })
  it('uses no !important, no raw hex, no rounded corners', () => {
    for (const block of [notice, text, btn]) {
      expect(block).not.toContain('!important')
      expect(block).not.toMatch(/#[0-9a-fA-F]{3,8}\b/)
      expect(block).not.toMatch(/border-radius:\s*[1-9]/)
    }
  })
  it('keeps the border state colour (a left border stays)', () => {
    expect(notice).toMatch(/border-width:\s*0 0 0 3px/)
  })
  it('sits in the pages layer, which wins over the base .notice', () => {
    const order = /@layer\s+base,\s*components,\s*pages/.exec(read('src/styles/index.css'))
    expect(order).not.toBeNull()
    expect(pagesCss).not.toMatch(/@layer/)
  })
  it('pulls the row up under the head so cards start higher', () => {
    expect(notice).toMatch(/margin-top:\s*calc\(var\(--space\) \* -2\)/)
  })
})
