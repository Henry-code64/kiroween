import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import {
  displaySeconds,
  formatTime,
  initTimer,
  isActive,
  MAX_BREAK_MINUTES,
  MAX_MINUTES,
  MIN_BREAK_MINUTES,
  MIN_MINUTES,
  timerReducer,
} from './timer'
import type { TimerAction, TimerState } from './timer'

const T0 = 1_700_000_000_000
const run = (s: TimerState, ...actions: TimerAction[]) => actions.reduce(timerReducer, s)
const min = (n: number) => n * 60_000

describe('setup', () => {
  it('starts idle with 25 / 5 and the full time on display', () => {
    const s = initTimer()
    expect(s).toMatchObject({ phase: 'idle', studyMinutes: 25, breakMinutes: 5, paused: false, endsAtMs: null, breakPending: false })
    expect(displaySeconds(s, T0)).toBe(1500)
  })

  it('clamps minutes to the allowed ranges', () => {
    expect(initTimer(0, 0)).toMatchObject({ studyMinutes: MIN_MINUTES, breakMinutes: MIN_BREAK_MINUTES })
    expect(initTimer(999, 999)).toMatchObject({ studyMinutes: MAX_MINUTES, breakMinutes: MAX_BREAK_MINUTES })
    expect(initTimer(NaN, NaN)).toMatchObject({ studyMinutes: 25, breakMinutes: 5 })
  })

  it('changes minutes and presets only while idle', () => {
    const s = initTimer()
    expect(run(s, { type: 'setStudyMinutes', minutes: 40 }).studyMinutes).toBe(40)
    expect(run(s, { type: 'preset', studyMinutes: 55, breakMinutes: 15 })).toMatchObject({ studyMinutes: 55, breakMinutes: 15 })
    const running = run(s, { type: 'start', nowMs: T0 })
    expect(run(running, { type: 'setStudyMinutes', minutes: 40 })).toBe(running)
    expect(run(running, { type: 'preset', studyMinutes: 55, breakMinutes: 15 })).toBe(running)
  })

  it('returns the same state when nothing changes', () => {
    const s = initTimer()
    expect(run(s, { type: 'setStudyMinutes', minutes: 25 })).toBe(s)
    expect(run(s, { type: 'stop' })).toBe(s)
  })
})

describe('a session', () => {
  it('stores when it ends and counts down from the clock', () => {
    const s = run(initTimer(25, 5), { type: 'start', nowMs: T0 })
    expect(s).toMatchObject({ phase: 'study', endsAtMs: T0 + min(25) })
    expect(displaySeconds(s, T0)).toBe(1500)
    expect(displaySeconds(s, T0 + 10_000)).toBe(1490)
    expect(displaySeconds(s, T0 + 10_001)).toBe(1490)
    expect(isActive(s)).toBe(true)
  })

  it('ticks before the end change nothing', () => {
    const s = run(initTimer(), { type: 'start', nowMs: T0 })
    expect(run(s, { type: 'tick', nowMs: T0 + min(25) - 1 })).toBe(s)
  })

  it('stopping by hand returns to idle without counting a finish', () => {
    const s = run(initTimer(), { type: 'start', nowMs: T0 }, { type: 'stop' })
    expect(s).toMatchObject({ phase: 'idle', endsAtMs: null, breakPending: false, finishedCount: 0 })
  })

  it('a finished study session leads to the break step, then a break, then idle', () => {
    let s = run(initTimer(25, 5), { type: 'start', nowMs: T0 }, { type: 'tick', nowMs: T0 + min(25) })
    expect(s).toMatchObject({ phase: 'idle', breakPending: true, finishedCount: 1 })
    expect(displaySeconds(s, T0)).toBe(300) // the break length is what is on display now
    s = run(s, { type: 'setBreakMinutes', minutes: 10 })
    expect(s.breakMinutes).toBe(10)
    s = run(s, { type: 'start', nowMs: T0 + min(26) })
    expect(s).toMatchObject({ phase: 'break', breakPending: false, endsAtMs: T0 + min(36) })
    s = run(s, { type: 'tick', nowMs: T0 + min(36) })
    expect(s).toMatchObject({ phase: 'idle', breakPending: false, finishedCount: 2 })
  })

  it('a pending break can be skipped', () => {
    const s = run(initTimer(1, 5), { type: 'start', nowMs: T0 }, { type: 'tick', nowMs: T0 + min(1) }, { type: 'stop' })
    expect(s).toMatchObject({ phase: 'idle', breakPending: false })
  })

  it('a long gap (throttled tab) ends the phase once and does not overshoot', () => {
    const s = run(initTimer(25, 5), { type: 'start', nowMs: T0 }, { type: 'tick', nowMs: T0 + min(600) })
    expect(s).toMatchObject({ phase: 'idle', breakPending: true, finishedCount: 1 })
    expect(run(s, { type: 'tick', nowMs: T0 + min(700) })).toBe(s)
  })
})

describe('pause and resume', () => {
  it('keeps the time left while paused and carries on from there', () => {
    const running = run(initTimer(25, 5), { type: 'start', nowMs: T0 })
    const paused = run(running, { type: 'pause', nowMs: T0 + min(10) })
    expect(paused).toMatchObject({ paused: true, endsAtMs: null, pausedRemainingSec: 900 })
    expect(displaySeconds(paused, T0 + min(500))).toBe(900)
    expect(run(paused, { type: 'tick', nowMs: T0 + min(500) })).toBe(paused)
    const resumed = run(paused, { type: 'resume', nowMs: T0 + min(30) })
    expect(resumed).toMatchObject({ paused: false, endsAtMs: T0 + min(45), pausedRemainingSec: null })
  })

  it('does nothing when idle, already paused, or not paused', () => {
    const idle = initTimer()
    expect(run(idle, { type: 'pause', nowMs: T0 })).toBe(idle)
    expect(run(idle, { type: 'resume', nowMs: T0 })).toBe(idle)
    const running = run(idle, { type: 'start', nowMs: T0 })
    expect(run(running, { type: 'resume', nowMs: T0 })).toBe(running)
    const paused = run(running, { type: 'pause', nowMs: T0 + 1000 })
    expect(run(paused, { type: 'pause', nowMs: T0 + 2000 })).toBe(paused)
  })

  it('pausing after the end counts as the end', () => {
    const s = run(initTimer(1, 5), { type: 'start', nowMs: T0 }, { type: 'pause', nowMs: T0 + min(2) })
    expect(s).toMatchObject({ phase: 'idle', breakPending: true, finishedCount: 1 })
  })

  it('works in a break too, and stop ends a paused session', () => {
    let s = run(initTimer(1, 5), { type: 'start', nowMs: T0 }, { type: 'tick', nowMs: T0 + min(1) }, { type: 'start', nowMs: T0 + min(2) })
    s = run(s, { type: 'pause', nowMs: T0 + min(3) })
    expect(s).toMatchObject({ phase: 'break', paused: true, pausedRemainingSec: 240 })
    expect(run(s, { type: 'stop' })).toMatchObject({ phase: 'idle', paused: false, pausedRemainingSec: null })
  })
})

describe('formatTime', () => {
  it('formats mm:ss', () => {
    expect(formatTime(1500)).toBe('25:00')
    expect(formatTime(65)).toBe('01:05')
    expect(formatTime(-3)).toBe('00:00')
  })
})

describe('properties', () => {
  const time = fc.integer({ min: -1_000_000, max: 20_000_000 }).map((n) => T0 + n)
  const action: fc.Arbitrary<TimerAction> = fc.oneof(
    fc.integer({ min: -10, max: 200 }).map((minutes) => ({ type: 'setStudyMinutes', minutes }) as TimerAction),
    fc.integer({ min: -10, max: 100 }).map((minutes) => ({ type: 'setBreakMinutes', minutes }) as TimerAction),
    fc.tuple(fc.integer({ min: 0, max: 200 }), fc.integer({ min: 0, max: 100 })).map(([s, b]) => ({ type: 'preset', studyMinutes: s, breakMinutes: b }) as TimerAction),
    time.map((nowMs) => ({ type: 'start', nowMs }) as TimerAction),
    time.map((nowMs) => ({ type: 'pause', nowMs }) as TimerAction),
    time.map((nowMs) => ({ type: 'resume', nowMs }) as TimerAction),
    fc.constant({ type: 'stop' } as TimerAction),
    time.map((nowMs) => ({ type: 'tick', nowMs }) as TimerAction),
  )

  it('the displayed seconds are never negative or longer than the phase, for any phase, end time and current time', () => {
    fc.assert(
      fc.property(fc.array(action, { maxLength: 40 }), time, (actions, now) => {
        const s = actions.reduce(timerReducer, initTimer())
        const shown = displaySeconds(s, now)
        const limit = Math.max(s.studyMinutes, s.breakMinutes) * 60
        return Number.isFinite(shown) && shown >= 0 && shown <= limit
      }),
    )
  })

  it('any state with any end time and any current time shows a valid number', () => {
    const phases = fc.constantFrom('idle', 'study', 'break' as const)
    fc.assert(
      fc.property(phases, fc.boolean(), fc.option(fc.integer(), { nil: null }), fc.option(fc.integer(), { nil: null }), fc.double(), (phase, paused, endsAtMs, pausedRemainingSec, now) => {
        const s: TimerState = { ...initTimer(), phase, paused, endsAtMs, pausedRemainingSec }
        const shown = displaySeconds(s, now)
        return Number.isFinite(shown) && shown >= 0
      }),
    )
  })

  it('keeps its state consistent for any action sequence', () => {
    fc.assert(
      fc.property(fc.array(action, { maxLength: 60 }), (actions) => {
        let s = initTimer()
        let finished = 0
        for (const a of actions) {
          s = timerReducer(s, a)
          if (s.finishedCount < finished) return false // never goes down
          finished = s.finishedCount
          const idle = s.phase === 'idle'
          if (idle && (s.endsAtMs !== null || s.pausedRemainingSec !== null || s.paused)) return false
          if (!idle && s.paused && (s.endsAtMs !== null || s.pausedRemainingSec === null)) return false
          if (!idle && !s.paused && (s.endsAtMs === null || s.pausedRemainingSec !== null)) return false
          if (!idle && s.breakPending) return false
          if (s.studyMinutes < MIN_MINUTES || s.studyMinutes > MAX_MINUTES) return false
          if (s.breakMinutes < MIN_BREAK_MINUTES || s.breakMinutes > MAX_BREAK_MINUTES) return false
        }
        return true
      }),
      { numRuns: 300 },
    )
  })

  it('pause then resume at the same moment keeps the end time (to the second)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 120 }), fc.integer({ min: 0, max: 7000 }), (minutes, elapsedSec) => {
        const start = timerReducer(initTimer(minutes, 5), { type: 'start', nowMs: T0 })
        const now = T0 + elapsedSec * 1000
        if (elapsedSec >= minutes * 60) return true
        const back = timerReducer(timerReducer(start, { type: 'pause', nowMs: now }), { type: 'resume', nowMs: now })
        return back.endsAtMs === start.endsAtMs
      }),
    )
  })
})
