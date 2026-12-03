import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { initTimer } from '../core/timer'
import type { TimerState } from '../core/timer'
import { TimerPanel } from './TimerPanel'
import type { TimerController } from './useTimer'

function controller(patch: Partial<TimerState>): TimerController {
  const timer = { ...initTimer(), ...patch }
  return { timer, dispatch: () => {}, nowMs: 0, remainingSec: 1500, finishCount: 0 }
}

function render(patch: Partial<TimerState>, firstVisit?: boolean): string {
  return renderToStaticMarkup(createElement(TimerPanel, { timer: controller(patch), firstVisit }))
}

const study: Partial<TimerState> = { phase: 'study', endsAtMs: 1000 }
const paused: Partial<TimerState> = { phase: 'study', paused: true, pausedRemainingSec: 600 }
const onBreak: Partial<TimerState> = { phase: 'break', endsAtMs: 1000 }
const choice: Partial<TimerState> = { breakPending: true }

describe('TimerPanel', () => {
  it('idle shows presets, Custom, the study wheel and Start session', () => {
    const html = render({})
    expect(html).toContain('class="presets"')
    expect(html).toContain('Custom')
    expect(html).toContain('role="listbox"')
    expect(html).toContain('Study minutes')
    expect(html).toContain('Start session')
    expect(html).toContain('data-phase="idle"')
    expect(html).not.toContain('timer__status')
  })

  it('a running study session has no presets and no wheel', () => {
    const html = render(study)
    expect(html).not.toContain('class="presets"')
    expect(html).not.toContain('Custom')
    expect(html).not.toContain('role="listbox"')
    expect(html).toContain('data-phase="study"')
    expect(html).not.toContain('data-paused')
    expect(html).toContain('Studying')
    expect(html).toContain('Pause session')
    expect(html).toContain('Stop session')
  })

  it('paused study sets data-paused and shows Paused and Resume', () => {
    const html = render(paused)
    expect(html).toContain('data-paused')
    expect(html).toContain('Paused')
    expect(html).toContain('Resume session')
    expect(html).not.toContain('role="listbox"')
  })

  it('break shows the Break word and break buttons', () => {
    const html = render(onBreak)
    expect(html).toContain('data-phase="break"')
    expect(html).toContain('>Break<')
    expect(html).toContain('Pause break')
    expect(html).toContain('Stop break')
    expect(html).not.toContain('class="presets"')
    expect(html).not.toContain('role="listbox"')
  })

  it('break choice shows only the break wheel and its buttons', () => {
    const html = render(choice)
    expect(html).not.toContain('class="presets"')
    expect(html).not.toContain('Custom')
    expect(html).toContain('role="listbox"')
    expect(html).toContain('Break minutes')
    expect(html).not.toContain('Study minutes')
    expect(html).toContain('Start break')
    expect(html).toContain('Skip break')
    expect(html).toContain('Session done. Choose your break time.')
  })

  it('idle hint depends on firstVisit', () => {
    expect(render({})).toContain('Pick a preset or scroll the minutes.')
    expect(render({}, false)).not.toContain('Study for a set time')
    const first = render({}, true)
    expect(first).toContain('Study for a set time to earn coins. Spend them in the Shop on things for your slime.')
    expect(first).not.toContain('Pick a preset or scroll')
  })

  it('paused break shows Paused, Resume break and Stop break', () => {
    const html = render({ phase: 'break', paused: true, pausedRemainingSec: 100 })
    expect(html).toContain('data-phase="break"')
    expect(html).toContain('data-paused')
    expect(html).toContain('Resume break')
    expect(html).toContain('Stop break')
    expect(html).not.toContain('role="listbox"')
  })

  it('idle and break choice do not set data-paused', () => {
    expect(render({})).not.toContain('data-paused')
    expect(render(choice)).not.toContain('data-paused')
    expect(render(onBreak)).not.toContain('data-paused')
  })

  it('status word is a role=status element between the title and the readout', () => {
    const html = render(study)
    const title = html.indexOf('id="timer-title"')
    const status = html.indexOf('class="timer__status"')
    const readout = html.indexOf('class="timer__readout"')
    expect(title).toBeGreaterThan(-1)
    expect(status).toBeGreaterThan(title)
    expect(readout).toBeGreaterThan(status)
    expect(html).toMatch(/<p class="timer__status" role="status">Studying<\/p>/)
  })

  it('shows exactly one status word per state', () => {
    const words = ['Studying', 'Paused', 'Break']
    const cases: [Partial<TimerState>, string][] = [
      [study, 'Studying'],
      [paused, 'Paused'],
      [onBreak, 'Break'],
    ]
    for (const [patch, word] of cases) {
      const html = render(patch)
      const m = html.match(/<p class="timer__status" role="status">([^<]*)<\/p>/)
      expect(m?.[1]).toBe(word)
      expect(words).toContain(word)
    }
  })

  it('pause button comes before stop button', () => {
    const html = render(study)
    expect(html.indexOf('Pause session')).toBeGreaterThan(-1)
    expect(html.indexOf('Pause session')).toBeLessThan(html.indexOf('Stop session<'))
  })

  it('the hint paragraph sits inside timer__side', () => {
    const html = render({})
    const side = html.indexOf('class="timer__side"')
    const hint = html.indexOf('Pick a preset or scroll the minutes.')
    const dialog = html.indexOf('<dialog')
    expect(side).toBeGreaterThan(-1)
    expect(hint).toBeGreaterThan(side)
    expect(hint).toBeLessThan(dialog)
    expect(html.indexOf('class="timer__main"')).toBeLessThan(side)
    expect(html.indexOf('class="timer__main"')).toBeLessThan(html.indexOf('class="presets"'))
    expect(html.indexOf('class="presets"')).toBeLessThan(side)
  })

  it('firstVisit does not change the hint once a session is running', () => {
    const html = render(study, true)
    expect(html).not.toContain('Study for a set time')
    expect(html).not.toContain('Pick a preset')
  })

  it('idle shows both presets and no Resume/Stop buttons', () => {
    const html = render({})
    expect(html).toContain('study / break')
    expect(html).toContain('aria-pressed')
    expect(html).not.toContain('Stop session<')
    expect(html).not.toContain('Skip break')
  })

  it('keeps the stop dialog copy', () => {
    const html = render(study)
    expect(html).toContain('Stop session?')
    expect(html).toContain('Keep studying')
    expect(html).toContain('Stop without coins')
  })
})
