import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { DemoLabel } from './DemoLabel'

const read = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8')

// R4: the label is plain text, not interactive
describe('DemoLabel markup (R4)', () => {
  const html = renderToStaticMarkup(createElement(DemoLabel))
  it('shows the words Demo Mode with the demo-label class', () => {
    expect(html).toContain('Demo Mode')
    expect(html).toContain('class="demo-label"')
  })
  it('has no button or link', () => {
    expect(html).not.toContain('<button')
    expect(html).not.toContain('<a')
  })
})

// R4, R9: only App shows the label, and only in Demo Mode
describe('DemoLabel placement (R4, R9)', () => {
  const app = read('../App.tsx')
  it('is rendered once, behind DEMO &&', () => {
    expect(app.match(/<DemoLabel \/>/g)?.length).toBe(1)
    expect(app).toContain('{DEMO && <DemoLabel />}')
  })
  it('comes after the NavBar', () => {
    expect(app.indexOf('<DemoLabel />')).toBeGreaterThan(app.indexOf('<NavBar'))
  })
  it('is not used in Home or Shop', () => {
    expect(read('../pages/Home.tsx')).not.toContain('DemoLabel')
    expect(read('../pages/Shop.tsx')).not.toContain('DemoLabel')
  })
})

// R4: style rules
describe('.demo-label CSS (R4)', () => {
  const css = read('../styles/components.css')
  const rules = [...css.matchAll(/\.demo-label[^{]*\{([^}]*)\}/g)].map((m) => m[1])
  it('has a rule', () => {
    expect(rules.length).toBeGreaterThan(0)
  })
  for (const [i, body] of rules.entries()) {
    it(`rule ${i + 1} has no raw colour, opacity or !important`, () => {
      expect(body).not.toMatch(/#[0-9a-fA-F]{3,8}\b/)
      expect(body).not.toContain('opacity')
      expect(body).not.toContain('!important')
    })
    it(`rule ${i + 1} uses no warm or reward colour`, () => {
      expect(body).not.toContain('--lamp')
      expect(body).not.toContain('--slime')
      expect(body).not.toContain('--ember')
    })
    it(`rule ${i + 1} has square corners and no motion or shadow`, () => {
      for (const m of body.matchAll(/border-radius:\s*([^;]+);/g)) expect(m[1].trim()).toMatch(/^0(px)?$/)
      expect(body).not.toContain('animation')
      expect(body).not.toContain('transition')
      expect(body).not.toContain('box-shadow')
    })
  }
})
