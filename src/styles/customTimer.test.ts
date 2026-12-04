import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// Comments are removed first: they mention `order` and `!important` in prose.
const css = readFileSync('src/styles/pages.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

interface Rule {
  selector: string
  body: string
  index: number
}

/** Every flat rule (no nested braces), including rules inside @media blocks. */
const rules: Rule[] = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
  selector: m[1].trim(),
  body: m[2],
  index: m.index ?? 0,
}))

function find(selector: string): Rule[] {
  return rules.filter((r) => r.selector.split(',').map((s) => s.trim()).includes(selector))
}

function only(selector: string): Rule {
  const found = find(selector)
  expect(found, `rule ${selector}`).toHaveLength(1)
  return found[0]
}

const NEW_SELECTORS = [
  '.timer__side[data-custom]',
  '.timer__wheels',
  '.timer__wheel',
  '.timer__wheel-label',
  '.wheel--compact',
]

describe('custom timer layout: sizes', () => {
  it('.wheel--compact is 104px wide', () => {
    expect(only('.wheel--compact').body).toMatch(/(^|[\s;])width:\s*104px/)
  })

  it('.timer__wheels is a flex row with a 16px gap (--space x 2)', () => {
    const r = only('.timer__wheels').body
    expect(r).toMatch(/display:\s*flex/)
    expect(r).toMatch(/gap:\s*calc\(var\(--space\)\s*\*\s*2\)/)
  })

  it('--space is 8px, so the gap is 16px', () => {
    const tokens = readFileSync('src/styles/tokens.css', 'utf8')
    expect(tokens).toMatch(/--space:\s*8px/)
  })

  it('two compact wheels plus the gap are 224px, at most the phone panel inner width', () => {
    const wheel = Number(only('.wheel--compact').body.match(/width:\s*(\d+)px/)?.[1])
    const gap = 8 * 2
    const total = wheel * 2 + gap
    expect(total).toBe(224)
    // 375px viewport: page padding 2 x 16, panel padding 2 x 16 (phone rule).
    const phoneInner = 375 - 2 * 16 - 2 * 16
    expect(total).toBeLessThanOrEqual(phoneInner)
  })

  it('.wheel--compact comes after the base .wheel rule so it wins', () => {
    const base = only('.wheel')
    expect(only('.wheel--compact').index).toBeGreaterThan(base.index)
  })
})

describe('custom timer layout: one column', () => {
  it('.timer__side[data-custom] is a single column', () => {
    expect(only('.timer__side[data-custom]').body).toMatch(/grid-template-columns:\s*1fr\s*(;|$)/)
  })

  it('the one-column rule comes after the base .timer__side rule', () => {
    const base = find('.timer__side')[0]
    expect(only('.timer__side[data-custom]').index).toBeGreaterThan(base.index)
  })

  it('the base two-column rule is unchanged (144px wheel, 1fr buttons)', () => {
    expect(find('.timer__side')[0].body).toMatch(/grid-template-columns:\s*144px 1fr/)
  })
})

describe('custom timer layout: no reordering', () => {
  const ORDER = /(^|[\s;{])order\s*:/
  const classes = ['.timer__side', '.timer__start', '.timer__wheels', '.timer__wheel']

  for (const cls of classes) {
    it(`no rule that targets ${cls} uses order`, () => {
      const hit = rules.filter((r) => new RegExp(`${cls.replace('.', '\\.')}(?![\\w-])`).test(r.selector))
      expect(hit.length).toBeGreaterThan(0)
      for (const r of hit) expect(r.body, r.selector).not.toMatch(ORDER)
    })
  }

  it('no rule in the file uses order at all', () => {
    for (const r of rules) expect(r.body, r.selector).not.toMatch(ORDER)
  })
})

describe('custom timer layout: rule hygiene', () => {
  it('all five new selectors exist', () => {
    for (const s of NEW_SELECTORS) expect(find(s).length, s).toBeGreaterThan(0)
  })

  it('new rules contain no !important', () => {
    for (const s of NEW_SELECTORS) for (const r of find(s)) expect(r.body, s).not.toMatch(/!important/)
  })

  it('the whole file has no !important', () => {
    expect(css).not.toMatch(/!important/)
  })

  it('new selectors name at most one class', () => {
    for (const s of NEW_SELECTORS) {
      expect((s.match(/\.[a-zA-Z_]/g) ?? []).length, s).toBe(1)
    }
  })

  it('new rules use no raw hex colours and no raw px spacing for gaps', () => {
    for (const s of NEW_SELECTORS) {
      for (const r of find(s)) {
        expect(r.body, s).not.toMatch(/#[0-9a-fA-F]{3,8}\b/)
        expect(r.body, s).not.toMatch(/gap:\s*\d+px/)
      }
    }
  })

  it('.timer__wheel-label is 16px in --bone', () => {
    const r = only('.timer__wheel-label').body
    expect(r).toMatch(/font-size:\s*16px/)
    expect(r).toMatch(/color:\s*var\(--bone\)/)
  })

  it('new rules keep border-radius at zero (none set)', () => {
    for (const s of NEW_SELECTORS) for (const r of find(s)) expect(r.body, s).not.toMatch(/border-radius:\s*[1-9]/)
  })
})
