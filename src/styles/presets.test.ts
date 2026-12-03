import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync('src/styles/pages.css', 'utf8')
const panel = readFileSync('src/pages/TimerPanel.tsx', 'utf8')

/** Body of the first block `@media (max-width: 480px)` that mentions `.presets`. */
function phoneBlock(): string {
  const starts = [...css.matchAll(/@media \(max-width: 480px\) \{/g)].map((m) => m.index ?? 0)
  for (const s of starts) {
    let depth = 0
    for (let i = css.indexOf('{', s); i < css.length; i++) {
      if (css[i] === '{') depth++
      if (css[i] === '}' && --depth === 0) {
        const body = css.slice(s, i + 1)
        if (body.includes('.presets')) return body
        break
      }
    }
  }
  return ''
}

/** Declarations of the rule with this exact selector inside the phone block. */
function rule(block: string, selector: string): string {
  const esc = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return block.match(new RegExp(`(?:^|\\s)${esc}\\s*\\{([^}]*)\\}`))?.[1] ?? ''
}

describe('timer presets at phone width (375px)', () => {
  const block = phoneBlock()

  it('has a phone rule set that covers 375px', () => {
    expect(block).not.toBe('')
  })

  it('lays presets out as two equal columns', () => {
    const r = rule(block, '.presets')
    expect(r).toMatch(/display:\s*grid/)
    expect(r).toMatch(/grid-template-columns:\s*1fr 1fr/)
  })

  it('keeps labels on one line and lets columns shrink', () => {
    const r = rule(block, '.presets .btn')
    expect(r).toMatch(/white-space:\s*nowrap/)
    expect(r).toMatch(/min-width:\s*0/)
  })

  it('puts Custom on its own full row below the presets', () => {
    const r = rule(block, '.presets .btn:last-child')
    expect(r).toMatch(/grid-column:\s*1\s*\/\s*-1/)
    expect(r).toMatch(/grid-row:\s*2/)
  })

  it('does not stop grid items stretching, so preset buttons have equal height', () => {
    expect(rule(block, '.presets')).not.toMatch(/align-items:\s*(start|center|flex-start|end)/)
    expect(rule(block, '.presets .btn')).not.toMatch(/(^|;|\s)height:/)
  })

  it('does not use !important', () => {
    expect(block).not.toMatch(/!important/)
  })

  it('base rule is declared before the phone override so the override wins', () => {
    const base = css.indexOf('.presets {')
    expect(base).toBeGreaterThan(-1)
    expect(base).toBeLessThan(css.indexOf(block))
  })
})

describe('timer presets markup', () => {
  it('renders the 25/5 and 55/15 presets with "study / break" and Custom last', () => {
    expect(panel).toMatch(/\{ study: 25, rest: 5 \}/)
    expect(panel).toMatch(/\{ study: 55, rest: 15 \}/)
    expect(panel).toContain('study / break')
    const group = panel.slice(panel.indexOf('className="presets"'))
    expect(group.indexOf('PRESETS.map')).toBeLessThan(group.indexOf('Custom'))
  })

  it('"study / break" is one text node, so it only wraps on spaces and nowrap stops that', () => {
    expect(panel).toMatch(/<span className="preset__sub">study \/ break<\/span>/)
  })
})
