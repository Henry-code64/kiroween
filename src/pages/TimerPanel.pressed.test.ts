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

/** aria-pressed value of the button whose inner markup contains `text`, or null if none. */
function pressedOf(markup: string, text: string): string | null {
  const buttons = markup.match(/<button\b[^>]*>[\s\S]*?<\/button>/g) ?? []
  const found = buttons.find((b) => b.includes(text))
  if (!found) return null
  return /aria-pressed="(true|false)"/.exec(found)?.[1] ?? null
}

const CUSTOM = 'Custom'
const P1 = '<span>25 / 5</span>'
const P2 = '<span>55 / 15</span>'

describe('TimerPanel pressed states', () => {
  it('Custom open at 25/5: Custom true, 25/5 false', () => {
    const m = html(ctl(), true)
    expect(pressedOf(m, CUSTOM)).toBe('true')
    expect(pressedOf(m, P1)).toBe('false')
    expect(pressedOf(m, P2)).toBe('false')
  })

  it('Custom closed at 25/5: Custom false, 25/5 true', () => {
    const m = html(ctl(), false)
    expect(pressedOf(m, CUSTOM)).toBe('false')
    expect(pressedOf(m, P1)).toBe('true')
    expect(pressedOf(m, P2)).toBe('false')
  })

  it('default (no initialCustom) at 25/5 is the 25/5 preset', () => {
    const m = html(ctl())
    expect(pressedOf(m, CUSTOM)).toBe('false')
    expect(pressedOf(m, P1)).toBe('true')
  })

  it('Custom closed at 55/15: 55/15 true, 25/5 false, Custom false', () => {
    const m = html(ctl({ studyMinutes: 55, breakMinutes: 15 }), false)
    expect(pressedOf(m, P2)).toBe('true')
    expect(pressedOf(m, P1)).toBe('false')
    expect(pressedOf(m, CUSTOM)).toBe('false')
  })

  it('30/5 (no preset match): Custom true, both presets false', () => {
    for (const initial of [undefined, false, true]) {
      const m = html(ctl({ studyMinutes: 30, breakMinutes: 5 }), initial)
      expect(pressedOf(m, CUSTOM)).toBe('true')
      expect(pressedOf(m, P1)).toBe('false')
      expect(pressedOf(m, P2)).toBe('false')
    }
  })

  it('25/10 (study matches, break does not): no preset pressed, Custom true', () => {
    const m = html(ctl({ studyMinutes: 25, breakMinutes: 10 }))
    expect(pressedOf(m, P1)).toBe('false')
    expect(pressedOf(m, CUSTOM)).toBe('true')
  })

  it('hides the preset buttons while running', () => {
    const m = html(ctl({ phase: 'study' }), true)
    expect(pressedOf(m, CUSTOM)).toBeNull()
    expect(pressedOf(m, P1)).toBeNull()
  })
})
