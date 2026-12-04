import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const dir = join(process.cwd(), 'src/styles')
const components = readFileSync(join(dir, 'components.css'), 'utf8')

function rule(css: string, selector: string): string {
  const esc = selector.replace(/[.[\]'=()]/g, '\\$&')
  const m = new RegExp(`(?:^|\\n)${esc}\\s*\\{([^}]*)\\}`).exec(css)
  return m ? m[1] : ''
}

describe('selected tab style', () => {
  const sel = rule(components, ".tab[aria-pressed='true']")

  it('has a rule for the selected tab', () => {
    expect(sel).not.toBe('')
  })

  it('sits on a --wall-light panel, not an amber fill', () => {
    expect(sel).toMatch(/background:\s*var\(--wall-light\)/)
    expect(sel).not.toMatch(/background(-color)?:\s*var\(--lamp\)/)
  })

  it('has an amber border and an amber underline', () => {
    expect(sel).toMatch(/border-color:\s*var\(--lamp\)/)
    expect(sel).toMatch(/box-shadow:\s*inset 0 -\d+px 0 var\(--lamp\)/)
  })

  it('keeps readable bone text', () => {
    expect(sel).toMatch(/color:\s*var\(--bone\)/)
  })

  it('unselected tab is not amber filled', () => {
    expect(rule(components, '.tab')).not.toMatch(/var\(--lamp\)/)
  })
})

describe('amber fill is for actions only', () => {
  it('only .btn--primary fills with lamp in the component CSS', () => {
    const blocks = components.split('}')
    const filled = blocks
      .filter((b) => /background(-color)?:\s*var\(--lamp\)/.test(b))
      .map((b) => b.split('{')[0].trim())
    expect(filled).toEqual(['.btn--primary'])
  })

  it('no other stylesheet fills tabs or cards with lamp', () => {
    for (const f of readdirSync(dir).filter((n) => n.endsWith('.css'))) {
      const css = readFileSync(join(dir, f), 'utf8')
      for (const b of css.split('}')) {
        if (/background(-color)?:\s*var\(--lamp\)/.test(b)) {
          expect(b.split('{')[0]).not.toMatch(/tab|card|chip|nav/)
        }
      }
    }
  })
})

describe('Tabs component marks the selection', () => {
  it('exposes the selected tab with aria-pressed', () => {
    const src = readFileSync(join(process.cwd(), 'src/components/Tabs.tsx'), 'utf8')
    expect(src).toMatch(/aria-pressed=\{t\.id === active\}/)
    expect(src).toMatch(/className="tab"/)
  })
})
