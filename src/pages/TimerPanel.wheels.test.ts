import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { initTimer } from '../core/timer'
import type { TimerState } from '../core/timer'
import { TimerPanel } from './TimerPanel'
import type { TimerController } from './useTimer'

interface Seen {
  label: string
  idPrefix?: string
  compact?: boolean
  onChange: (m: number) => void
}
const seen = vi.hoisted(() => [] as Seen[])

vi.mock('./MinutesWheel', () => ({
  MinutesWheel: (props: Seen) => {
    seen.push(props)
    return null
  },
}))

const dispatched: unknown[] = []

function render(over: Partial<TimerState> = {}, initialCustom?: boolean) {
  const timer = { ...initTimer(), ...over }
  const controller = {
    timer,
    dispatch: (a: unknown) => dispatched.push(a),
    nowMs: 0,
    remainingSec: 1500,
    finishCount: 0,
  } as unknown as TimerController
  renderToStaticMarkup(createElement(TimerPanel, { timer: controller, initialCustom }))
}
const wheel = (label: string) => seen.find((w) => w.label === label)

beforeEach(() => {
  seen.length = 0
  dispatched.length = 0
})

describe('TimerPanel wheel dispatch (R2, R4)', () => {
  it('Custom: study wheel dispatches only setStudyMinutes', () => {
    render({}, true)
    wheel('Study minutes')?.onChange(40)
    expect(dispatched).toEqual([{ type: 'setStudyMinutes', minutes: 40 }])
  })

  it('Custom: break wheel dispatches only setBreakMinutes', () => {
    render({}, true)
    wheel('Break minutes')?.onChange(10)
    expect(dispatched).toEqual([{ type: 'setBreakMinutes', minutes: 10 }])
  })

  it('Custom renders two compact wheels with their own id prefixes', () => {
    render({}, true)
    expect(seen).toHaveLength(2)
    expect(seen.map((w) => [w.label, w.idPrefix, w.compact])).toEqual([
      ['Study minutes', 'study-wheel', true],
      ['Break minutes', 'break-wheel', true],
    ])
  })

  it('preset view: single study wheel dispatches only setStudyMinutes', () => {
    render({}, false)
    expect(seen).toHaveLength(1)
    seen[0].onChange(60)
    expect(dispatched).toEqual([{ type: 'setStudyMinutes', minutes: 60 }])
  })

  it('break step: the single wheel dispatches only setBreakMinutes', () => {
    render({ breakPending: true }, true)
    expect(seen).toHaveLength(1)
    expect(seen[0].label).toBe('Break minutes')
    seen[0].onChange(12)
    expect(dispatched).toEqual([{ type: 'setBreakMinutes', minutes: 12 }])
  })

  it('renders no wheel while a session runs', () => {
    render({ phase: 'study', endsAtMs: 1000 }, true)
    expect(seen).toHaveLength(0)
  })
})

describe('TimerPanel focus on Custom (R9)', () => {
  const src = readFileSync('src/pages/TimerPanel.tsx', 'utf8')

  it('focuses the study wheel in the handler and in the effect', () => {
    expect(src.split('studyRef.current?.focus()').length - 1).toBeGreaterThanOrEqual(2)
  })

  it('sets the focus flag before opening Custom, and the effect runs on custom', () => {
    expect(src).toMatch(/focusStudy\.current = true\s*\n\s*setCustom\(true\)/)
    expect(src).toMatch(/\[custom\]\)/)
  })

  it('presets close Custom', () => {
    expect(src).toMatch(/setCustom\(false\)\s*\n\s*dispatch\(\{ type: 'preset'/)
  })
})
