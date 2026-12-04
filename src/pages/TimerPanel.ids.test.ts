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

describe('TimerPanel with Custom closed', () => {
  it('shows exactly one listbox, named Study minutes', () => {
    const out = html(ctl(), false)
    expect(out.split('role="listbox"').length - 1).toBe(1)
    expect(out.split('aria-label="Study minutes"').length - 1).toBe(1)
    expect(out).not.toContain('aria-label="Break minutes"')
  })
})
