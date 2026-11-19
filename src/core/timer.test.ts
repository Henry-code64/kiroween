import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { formatTime, initTimer, timerReducer, MAX_MINUTES, MIN_MINUTES } from './timer'
import type { TimerAction, TimerState } from './timer'

const run = (s: TimerState, ...actions: TimerAction[]) => actions.reduce(timerReducer, s)

describe('timer', () => {
  it('starts idle with the full duration', () => {
    expect(initTimer(25)).toEqual({ status: 'idle', durationSec: 1500, remainingSec: 1500 })
  })

  it('clamps minutes to the allowed range', () => {
    expect(initTimer(0).durationSec).toBe(MIN_MINUTES * 60)
    expect(initTimer(999).durationSec).toBe(MAX_MINUTES * 60)
  })

  it('can be started and stopped manually', () => {
    const running = run(initTimer(25), { type: 'start' })
    expect(running.status).toBe('running')
    const ticked = run(running, { type: 'tick', seconds: 10 })
    expect(ticked.remainingSec).toBe(1490)
    expect(run(ticked, { type: 'stop' })).toEqual(initTimer(25))
  })

  it('ignores ticks while idle', () => {
    const s = initTimer(5)
    expect(run(s, { type: 'tick', seconds: 30 })).toBe(s)
  })

  it('ignores minute changes while running', () => {
    const s = run(initTimer(25), { type: 'start' })
    expect(run(s, { type: 'setMinutes', minutes: 55 })).toBe(s)
  })

  it('returns to idle with the full duration when it reaches zero', () => {
    const s = run(initTimer(1), { type: 'start' }, { type: 'tick', seconds: 60 })
    expect(s).toEqual(initTimer(1))
  })

  it('formats mm:ss', () => {
    expect(formatTime(1500)).toBe('25:00')
    expect(formatTime(65)).toBe('01:05')
    expect(formatTime(-3)).toBe('00:00')
  })

  it('keeps its invariants for any action sequence', () => {
    const action = fc.oneof<fc.Arbitrary<TimerAction>[]>(
      fc.integer({ min: -10, max: 200 }).map((minutes) => ({ type: 'setMinutes', minutes })),
      fc.constant({ type: 'start' }),
      fc.constant({ type: 'stop' }),
      fc.integer({ min: -5, max: 5000 }).map((seconds) => ({ type: 'tick', seconds })),
    )
    fc.assert(
      fc.property(fc.array(action), (actions) => {
        const s = actions.reduce(timerReducer, initTimer(25))
        const inRange = s.remainingSec >= 0 && s.remainingSec <= s.durationSec
        const idleIsFull = s.status !== 'idle' || s.remainingSec === s.durationSec
        return inRange && idleIsFull && s.durationSec >= MIN_MINUTES * 60 && s.durationSec <= MAX_MINUTES * 60
      }),
    )
  })
})
