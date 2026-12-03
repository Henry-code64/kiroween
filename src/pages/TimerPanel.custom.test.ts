import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { initTimer } from '../core/timer'
import type { TimerController } from './useTimer'
import { TimerPanel } from './TimerPanel'

const ctl = (over = {}): TimerController => ({
  timer: { ...initTimer(), studyMinutes: 25, breakMinutes: 5, ...over },
  dispatch: () => {},
  nowMs: 0,
  remainingSec: 1500,
  finishCount: 0,
})
const html = (c: TimerController, initialCustom?: boolean) =>
  renderToStaticMarkup(createElement(TimerPanel, { timer: c, initialCustom }))

const count = (s: string, part: string) => s.split(part).length - 1

describe('TimerPanel Custom wheels', () => {
  const markup = html(ctl(), true)

  it('shows a labelled study wheel and break wheel once each', () => {
    expect(count(markup, 'aria-label="Study minutes"')).toBe(1)
    expect(count(markup, 'aria-label="Break minutes"')).toBe(1)
    expect(markup).toMatch(/role="listbox"[^>]*aria-label="Study minutes"|aria-label="Study minutes"[^>]*role="listbox"/)
    expect(markup).toMatch(/role="listbox"[^>]*aria-label="Break minutes"|aria-label="Break minutes"[^>]*role="listbox"/)
    expect(count(markup, 'role="listbox"')).toBe(2)
  })

  it('shows both visible label texts', () => {
    expect(markup).toContain('>Study minutes</span>')
    expect(markup).toContain('>Break minutes</span>')
  })

  it('makes both wheels focusable', () => {
    expect(count(markup, 'tabindex="0"')).toBe(2)
  })

  it('puts Start session before both wheels, study wheel before break wheel', () => {
    const start = markup.indexOf('Start session')
    const study = markup.indexOf('aria-label="Study minutes"')
    const brk = markup.indexOf('aria-label="Break minutes"')
    expect(start).toBeGreaterThanOrEqual(0)
    expect(start).toBeLessThan(study)
    expect(start).toBeLessThan(brk)
    expect(study).toBeLessThan(brk)
  })
})
