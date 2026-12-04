import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8')
const pages = read('../styles/pages.css')
const base = read('../styles/base.css')
const source = read('./TimerPanel.tsx')

/** Every `selector { ... }` block whose selector list contains `selector` exactly. */
function blocks(css: string, selector: string): string[] {
  const out: string[] = []
  for (const m of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (m[1].split(',').some((s) => s.trim() === selector)) out.push(m[2])
  }
  return out
}

const px = (body: string) => Number(/font-size:\s*(\d+)px/.exec(body)?.[1] ?? NaN)

describe('minutes wheel label and hint (phone 375, tablet 768, desktop 1280)', () => {
  it('has a label and a hint in the idle wheel branch, label before hint before wheel', () => {
    const label = source.indexOf('timer__wheel-label" aria-hidden="true">Minutes<')
    const hint = source.indexOf('Scroll the wheel to set minutes')
    const wheel = source.indexOf('key="study"')
    expect(label).toBeGreaterThan(-1)
    expect(hint).toBeGreaterThan(label)
    expect(wheel).toBeGreaterThan(hint)
  })

  it('label text is at least 14px', () => {
    const sizes = blocks(pages, '.timer__wheel-label').map(px).filter((n) => !Number.isNaN(n))
    expect(sizes.length).toBeGreaterThan(0)
    for (const s of sizes) expect(s).toBeGreaterThanOrEqual(14)
  })

  it('hint uses .small (14px or more), spans the row and is not dimmed with opacity', () => {
    expect(source).toMatch(/<p className="small muted">Scroll the wheel to set minutes<\/p>/)
    const small = blocks(base, '.small').map(px)
    expect(small[0]).toBeGreaterThanOrEqual(14)
    const hintRule = blocks(pages, '.timer__side > p').join('')
    expect(hintRule).toContain('grid-column: 1 / -1')
    expect(hintRule + blocks(base, '.muted').join('')).not.toMatch(/opacity/)
  })

  it('nothing hides the label or hint at any width', () => {
    for (const sel of ['.timer__wheel-label', '.timer__side > p', '.timer__side', '.timer']) {
      for (const b of blocks(pages, sel)) {
        expect(b).not.toMatch(/display:\s*none/)
        expect(b).not.toMatch(/visibility:\s*hidden/)
      }
    }
  })

  it('keeps both the wheel and the Custom button', () => {
    expect(source).toContain('<MinutesWheel')
    expect(source).toContain('<span>Custom</span>')
    expect(source).toContain('set study and break')
  })

  it('Custom sub-label is at least 14px', () => {
    for (const b of blocks(pages, '.preset__sub')) expect(px(b)).toBeGreaterThanOrEqual(14)
  })
})
