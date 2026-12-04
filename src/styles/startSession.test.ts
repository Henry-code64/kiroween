import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// CSS is read from disk: a '?raw' import of CSS is empty in this setup.
const pages = readFileSync('src/styles/pages.css', 'utf8')
const components = readFileSync('src/styles/components.css', 'utf8')
const panel = readFileSync('src/pages/TimerPanel.tsx', 'utf8')

/** Declarations of every top-level rule whose selector list is exactly `selector`. */
function rules(css: string, selector: string): string[] {
  const out: string[] = []
  const re = /([^{}]+)\{([^{}]*)\}/g
  for (const m of css.matchAll(re)) {
    const sels = m[1].replace(/\/\*[\s\S]*?\*\//g, '').split(',').map((s) => s.trim())
    if (sels.includes(selector)) out.push(m[2])
  }
  return out
}
const decl = (css: string, selector: string, prop: string): string[] =>
  rules(css, selector).flatMap((body) => [...body.matchAll(new RegExp(`(?:^|[;\\s])${prop}\\s*:\\s*([^;]+)`, 'g'))].map((m) => m[1].trim()))

describe('Start session button (Home timer)', () => {
  it('label and button stay in the timer start block', () => {
    expect(panel).toContain('Start session')
    expect(panel).toContain('className="timer__start"')
  })

  it('the start block is content-width, never a block that fills the row', () => {
    expect(decl(pages, '.timer__start', 'width')).toContain('fit-content')
    expect(decl(pages, '.timer__start', 'max-width')).toContain('100%')
  })

  it('rows are 48px tall, so the button is not as tall as the wheel', () => {
    expect(decl(pages, '.timer__start', 'grid-auto-rows')).toContain('48px')
    expect(decl(pages, '.timer__start', 'align-content')).toContain('start')
  })

  it('base button is 48px tall minimum', () => {
    expect(decl(components, '.btn', 'min-height')).toContain('48px')
  })

  it('no rule makes the idle start button taller or stretched', () => {
    for (const sel of ['.timer__start .btn', '.timer__start']) {
      expect(decl(pages, sel, 'height')).toEqual([])
      expect(decl(pages, sel, 'min-height')).toEqual([])
      expect(decl(pages, sel, 'flex')).toEqual([])
      expect(decl(pages, sel, 'justify-self')).toEqual([])
    }
  })

  it('label stays on one line when idle', () => {
    expect(decl(pages, '.timer__start .btn', 'white-space')).toContain('nowrap')
  })

  it('padding is small enough for "Start session" to fit at 375px', () => {
    const pad = decl(pages, '.timer__start .btn', 'padding-inline')[0]
    expect(pad).toBe('var(--space)')
  })

  it('sits on its own row below the wheel', () => {
    expect(decl(pages, '.timer__start', 'grid-column')[0]).toMatch(/^1\s*\/\s*-1$/)
  })

  it('the timer readout stays the largest text at 64px', () => {
    expect(decl(pages, '.timer__readout', 'font')[0]).toMatch(/^400 64px/)
  })

  it('button text is smaller than the readout and uses no border radius', () => {
    expect(decl(components, '.btn', 'font')[0]).toMatch(/^700 16px/)
    expect(components).not.toMatch(/border-radius\s*:\s*[1-9]/)
  })

  it('running phases keep Pause/Stop buttons (feature not removed)', () => {
    expect(panel).toContain('Pause ${noun}')
    expect(panel).toContain('Stop ${noun}')
    expect(pages).toContain(".timer[data-phase='study'] .timer__start")
  })

  it('does not use !important or hide the button', () => {
    expect(pages).not.toMatch(/!important/)
    const startRules = [...rules(pages, '.timer__start'), ...rules(pages, '.timer__start .btn')].join(' ')
    expect(startRules).not.toMatch(/display\s*:\s*none|visibility\s*:\s*hidden/)
  })
})
