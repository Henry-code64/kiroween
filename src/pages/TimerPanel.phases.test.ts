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

describe('TimerPanel break step', () => {
  it('shows one Break minutes wheel and the break buttons only', () => {
    const out = html(ctl({ breakPending: true, phase: 'idle' }))
    expect(count(out, 'role="listbox"')).toBe(1)
    expect(count(out, 'aria-label="Break minutes"')).toBe(1)
    expect(out).toContain('Start break')
    expect(out).toContain('Skip break')
    expect(out).not.toContain('Start session')
    expect(out).not.toContain('Presets')
  })

  it('still shows one wheel when Custom was open', () => {
    const out = html(ctl({ breakPending: true, phase: 'idle' }), true)
    expect(count(out, 'role="listbox"')).toBe(1)
    expect(count(out, 'aria-label="Break minutes"')).toBe(1)
  })
})

describe('TimerPanel running phases hide the wheels', () => {
  it('study', () => {
    expect(count(html(ctl({ phase: 'study' }), true), 'role="listbox"')).toBe(0)
  })

  it('break', () => {
    expect(count(html(ctl({ phase: 'break' }), true), 'role="listbox"')).toBe(0)
  })

  it('paused study', () => {
    expect(count(html(ctl({ phase: 'study', paused: true }), true), 'role="listbox"')).toBe(0)
  })
})
