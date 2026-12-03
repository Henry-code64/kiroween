import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const raw = readFileSync('src/styles/account.css', 'utf8')
const css = raw.replace(/\/\*[\s\S]*?\*\//g, '')
const index = readFileSync('src/styles/index.css', 'utf8')
const tokens = readFileSync('src/styles/tokens.css', 'utf8')

describe('account.css', () => {
  it('is imported in the components layer', () => {
    expect(index).toMatch(/@import '\.\/account\.css' layer\(components\);/)
  })

  it('defines the classes the design note lists', () => {
    const classes = [
      'account', 'account__title', 'account__note', 'account__user',
      'account__field', 'account__label', 'account__input', 'account__status',
      'account__status--synced', 'account__status--offline',
      'account__status--error', 'account__status--conflict',
      'account__actions', 'account__choices', 'account__choice',
      'account__choice-title', 'account__facts',
    ]
    for (const c of classes) {
      expect(css, c).toMatch(new RegExp(`\\.${c}(?![\\w-])`))
    }
  })

  it('uses no raw colours, radius, gradient, blur, !important, motion or opacity', () => {
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i)
    expect(css).not.toMatch(/\brgba?\(|\bhsla?\(/i)
    expect(css).not.toMatch(/border-radius/i)
    expect(css).not.toMatch(/gradient/i)
    expect(css).not.toMatch(/blur/i)
    expect(css).not.toMatch(/!important/i)
    expect(css).not.toMatch(/animation|transition|@keyframes/i)
    expect(css).not.toMatch(/opacity/i)
  })

  it('only references tokens that exist', () => {
    const used = new Set([...css.matchAll(/var\(--([\w-]+)\)/g)].map((m) => m[1]))
    expect(used.size).toBeGreaterThan(0)
    for (const name of used) {
      expect(tokens, name).toMatch(new RegExp(`--${name}:`))
    }
  })

  it('keeps text at 14px or more', () => {
    const sizes = [...css.matchAll(/font-size:\s*(\d+)px/g)].map((m) => Number(m[1]))
    for (const s of sizes) expect(s).toBeGreaterThanOrEqual(14)
  })

  it('keeps inputs at 48px and status and user lines at 44px or more', () => {
    expect(css).toMatch(/\.account__input\s*{[^}]*min-height:\s*48px/)
    expect(css).toMatch(/\.account__status\s*{[^}]*min-height:\s*44px/)
    expect(css).toMatch(/\.account__user\s*{[^}]*min-height:\s*44px/)
  })

  it('colours each status modifier with the right token', () => {
    expect(css).toMatch(/\.account__status--synced\s*{[^}]*var\(--slime\)/)
    expect(css).toMatch(/\.account__status--error\s*{[^}]*var\(--ember\)/)
    expect(css).toMatch(/\.account__status--offline\s*{[^}]*var\(--bone-dim\)/)
    expect(css).toMatch(/\.account__status--conflict\s*{[^}]*var\(--ember\)/)
  })

  it('stacks choices under 480px', () => {
    expect(css).toMatch(/@media \(max-width: 480px\)\s*{[^@]*\.account__choices\s*{[^}]*grid-template-columns:\s*1fr/)
  })
})
