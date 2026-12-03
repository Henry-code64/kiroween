import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { DemoLabel } from './DemoLabel'

const read = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8')

describe('DemoLabel (R4)', () => {
  const html = renderToStaticMarkup(createElement(DemoLabel))
  it('shows the words Demo Mode in a plain paragraph', () => {
    expect(html).toBe('<p class="demo-label">Demo Mode</p>')
  })
  it('is not interactive', () => {
    expect(html).not.toContain('<button')
    expect(html).not.toContain('<a')
  })
})

describe('App.tsx wiring of DemoLabel (R4, R9)', () => {
  const app = read('../App.tsx')
  it('renders the label only behind DEMO, once', () => {
    expect(app.match(/<DemoLabel \/>/g)?.length).toBe(1)
    expect(app).toContain('{DEMO && <DemoLabel />}')
  })
  it('puts the label after the NavBar and before the page', () => {
    const nav = app.indexOf('<NavBar')
    const label = app.indexOf('<DemoLabel />')
    expect(nav).toBeGreaterThan(-1)
    expect(label).toBeGreaterThan(nav)
    expect(label).toBeLessThan(app.indexOf('<Home'))
  })
  it('imports DEMO from demoMode', () => {
    expect(app).toContain("import { DEMO } from './pages/demoMode'")
  })
  it('keeps the label out of Home and Shop', () => {
    expect(read('../pages/Home.tsx')).not.toContain('DemoLabel')
    expect(read('../pages/Shop.tsx')).not.toContain('DemoLabel')
  })
})

describe('.demo-label style (R4)', () => {
  const css = read('../styles/components.css')
  const match = css.match(/\.demo-label\s*\{([^}]*)\}/)
  it('exists', () => {
    expect(match).not.toBeNull()
  })
  const rule = match?.[1] ?? ''
  it('has no raw colour, opacity, !important, shadow or animation', () => {
    expect(rule).not.toContain('#')
    expect(rule).not.toContain('opacity')
    expect(rule).not.toContain('!important')
    expect(rule).not.toContain('shadow')
    expect(rule).not.toContain('animation')
    expect(rule).not.toContain('transition')
  })
  it('does not use lamp, slime or ember (it is not an action)', () => {
    expect(rule).not.toMatch(/--(lamp|slime|ember)/)
  })
  it('has square corners and readable text', () => {
    expect(rule).toMatch(/border-radius:\s*0\s*;/)
    expect(rule).toContain('var(--font-body)')
    const size = rule.match(/font:[^;]*?(\d+)px/)
    expect(Number(size?.[1])).toBeGreaterThanOrEqual(14)
    expect(rule).toContain('color: var(--bone)')
    expect(rule).toContain('background: var(--wall)')
  })
})
