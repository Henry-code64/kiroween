import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync('src/styles/pages.css', 'utf8')

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Top-level rule (not inside @media) with exactly this selector. */
function rule(selector: string): string {
  return css.match(new RegExp(`(?:^|\\n)${esc(selector)}\\s*\\{([^}]*)\\}`))?.[1] ?? ''
}

/** Position of the rule with exactly this selector, or -1. */
function at(selector: string): number {
  const m = new RegExp(`(?:^|\\n)${esc(selector)}\\s*\\{`).exec(css)
  return m ? m.index : -1
}

const NEW_SELECTORS = [
  '.timer__side[data-custom]',
  '.timer__wheels',
  '.timer__wheel',
  '.timer__wheel-label',
  '.wheel--compact',
]

describe('custom timer styles (T2 / R1, R5, R6)', () => {
  it('contains all five new selectors', () => {
    for (const s of NEW_SELECTORS) expect(at(s), s).toBeGreaterThan(-1)
  })

  it('places the new rules after the existing .timer__start rules', () => {
    const lastStart = css.lastIndexOf('.timer__start')
    for (const s of NEW_SELECTORS) expect(at(s), s).toBeGreaterThan(lastStart)
  })

  it('.wheel--compact comes after the base .wheel rule and is 104px wide', () => {
    expect(at('.wheel--compact')).toBeGreaterThan(at('.wheel'))
    expect(rule('.wheel')).toMatch(/width:\s*144px/)
    expect(rule('.wheel--compact')).toMatch(/(^|[;\s])width:\s*104px/)
  })

  it('.timer__wheels is flex with a 16px (2 x --space) gap', () => {
    const r = rule('.timer__wheels')
    expect(r).toMatch(/display:\s*flex/)
    expect(r).toMatch(/gap:\s*calc\(var\(--space\) \* 2\)/)
  })

  it('two wheels and the gap are 224px, within the phone panel inner width', () => {
    const w = Number(rule('.wheel--compact').match(/width:\s*(\d+)px/)?.[1])
    expect(w * 2 + 16).toBe(224)
    // 375px viewport minus page padding (2 x 32) and panel padding and borders ~ 247px
    expect(w * 2 + 16).toBeLessThanOrEqual(247)
  })

  it('.timer__side[data-custom] is one column', () => {
    expect(rule('.timer__side[data-custom]')).toMatch(/grid-template-columns:\s*1fr\s*;/)
  })

  it('.timer__wheel is a grid with a --space gap', () => {
    const r = rule('.timer__wheel')
    expect(r).toMatch(/display:\s*grid/)
    expect(r).toMatch(/gap:\s*var\(--space\)/)
  })

  it('.timer__wheel-label is 16px in --bone', () => {
    const r = rule('.timer__wheel-label')
    expect(r).toMatch(/font-size:\s*16px/)
    expect(r).toMatch(/color:\s*var\(--bone\)/)
  })

  it('timer layout rules never use the order property', () => {
    for (const s of ['.timer__side', '.timer__start', '.timer__wheels', '.timer__wheel']) {
      expect(rule(s), s).not.toMatch(/(^|[;\s])order:/)
    }
    expect(css).not.toMatch(/(^|[;\s{])order:/)
  })

  it('new rules use no !important, no raw hex and no selector with two classes', () => {
    for (const s of NEW_SELECTORS) {
      const r = rule(s)
      expect(r, s).not.toMatch(/!important/)
      expect(r, s).not.toMatch(/#[0-9a-fA-F]{3,8}\b/)
      expect(s.match(/\./g)?.length, s).toBe(1)
    }
  })

  it('new rules add no rounded corners, gradients, blur or animation', () => {
    for (const s of NEW_SELECTORS) {
      expect(rule(s), s).not.toMatch(/border-radius|gradient|blur|animation|transition/)
    }
  })

  it('whole stylesheet has no !important', () => {
    expect(css).not.toMatch(/!important/)
  })

  it('existing rules are kept: base .timer__side is still two columns', () => {
    expect(rule('.timer__side')).toMatch(/grid-template-columns:\s*144px 1fr/)
  })
})
