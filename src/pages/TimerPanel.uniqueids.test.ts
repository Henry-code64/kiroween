import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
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

const count = (text: string, part: string) => text.split(part).length - 1

describe('TimerPanel ids with Custom open', () => {
  const out = html(ctl(), true)

  it('has no duplicate id values', () => {
    const ids = [...out.matchAll(/\bid="([^"]*)"/g)].map((m) => m[1])
    expect(ids.length).toBeGreaterThan(0)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('points each wheel at its own active option', () => {
    expect(count(out, 'aria-activedescendant="study-wheel-25"')).toBe(1)
    expect(count(out, 'aria-activedescendant="break-wheel-5"')).toBe(1)
  })

  it('renders the selected option id once per wheel', () => {
    expect(count(out, 'id="study-wheel-25"')).toBe(1)
    expect(count(out, 'id="break-wheel-5"')).toBe(1)
  })

  it('does not use the default wheel prefix', () => {
    expect(out).not.toContain('id="wheel-')
  })
})
