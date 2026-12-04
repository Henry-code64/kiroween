import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { initTimer, timerReducer, type TimerState } from './timer'

const idle = (study = 40, brk = 10): TimerState => initTimer(study, brk)
const running = (): TimerState => timerReducer(idle(), { type: 'start', nowMs: 1000 })
const study = (s: TimerState, minutes: number) => timerReducer(s, { type: 'setStudyMinutes', minutes })
const brk = (s: TimerState, minutes: number) => timerReducer(s, { type: 'setBreakMinutes', minutes })

describe('setStudyMinutes (idle)', () => {
  it.each([
    [0, 1],
    [1, 1],
    [120, 120],
    [121, 120],
    [-5, 1],
    [Number.POSITIVE_INFINITY, 25], // not finite: falls back to the default
    [Number.NaN, 25],
  ])('%s gives %s and leaves break alone', (input, expected) => {
    const next = study(idle(), input)
    expect(next.studyMinutes).toBe(expected)
    expect(next.breakMinutes).toBe(10)
  })
})

describe('setBreakMinutes (idle)', () => {
  it.each([
    [0, 1],
    [1, 1],
    [60, 60],
    [61, 60],
    [-5, 1],
    [Number.POSITIVE_INFINITY, 5], // not finite: falls back to the default
    [Number.NaN, 5],
  ])('%s gives %s and leaves study alone', (input, expected) => {
    const next = brk(idle(), input)
    expect(next.breakMinutes).toBe(expected)
    expect(next.studyMinutes).toBe(40)
  })
})

describe('locked while not idle', () => {
  it('ignores both set actions while a phase runs', () => {
    const s = running()
    expect(study(s, 90)).toBe(s)
    expect(brk(s, 30)).toBe(s)
  })

  it('ignores both set actions while paused', () => {
    const s = timerReducer(running(), { type: 'pause', nowMs: 2000 })
    expect(s.paused).toBe(true)
    expect(study(s, 90)).toBe(s)
    expect(brk(s, 30)).toBe(s)
  })

  it('ignores preset while a phase runs', () => {
    const s = running()
    expect(timerReducer(s, { type: 'preset', studyMinutes: 55, breakMinutes: 15 })).toBe(s)
  })
})

describe('preset', () => {
  it('sets both values in one action', () => {
    const next = timerReducer(idle(), { type: 'preset', studyMinutes: 55, breakMinutes: 15 })
    expect(next.studyMinutes).toBe(55)
    expect(next.breakMinutes).toBe(15)
  })

  it('works while a break is pending', () => {
    const s = { ...idle(), breakPending: true }
    const next = timerReducer(s, { type: 'preset', studyMinutes: 25, breakMinutes: 5 })
    expect(next.studyMinutes).toBe(25)
    expect(next.breakMinutes).toBe(5)
  })

  it('clamps out-of-range values', () => {
    const next = timerReducer(idle(), { type: 'preset', studyMinutes: 999, breakMinutes: 0 })
    expect(next.studyMinutes).toBe(120)
    expect(next.breakMinutes).toBe(1)
  })
})

describe('each wheel changes only its own value (property)', () => {
  const anyNumber = fc.oneof(fc.integer({ min: -1000, max: 1000 }), fc.double({ noNaN: false }))
  const startValue = fc.record({ s: fc.integer({ min: 1, max: 120 }), b: fc.integer({ min: 1, max: 60 }) })

  it('setStudyMinutes leaves break unchanged and study within 1-120', () => {
    fc.assert(
      fc.property(startValue, anyNumber, ({ s, b }, minutes) => {
        const before = idle(s, b)
        const after = study(before, minutes)
        expect(after.breakMinutes).toBe(before.breakMinutes)
        expect(after.studyMinutes).toBeGreaterThanOrEqual(1)
        expect(after.studyMinutes).toBeLessThanOrEqual(120)
        expect(Number.isInteger(after.studyMinutes)).toBe(true)
        expect({ ...after, studyMinutes: 0 }).toEqual({ ...before, studyMinutes: 0 })
      }),
    )
  })

  it('setBreakMinutes leaves study unchanged and break within 1-60', () => {
    fc.assert(
      fc.property(startValue, anyNumber, ({ s, b }, minutes) => {
        const before = idle(s, b)
        const after = brk(before, minutes)
        expect(after.studyMinutes).toBe(before.studyMinutes)
        expect(after.breakMinutes).toBeGreaterThanOrEqual(1)
        expect(after.breakMinutes).toBeLessThanOrEqual(60)
        expect(Number.isInteger(after.breakMinutes)).toBe(true)
        expect({ ...after, breakMinutes: 0 }).toEqual({ ...before, breakMinutes: 0 })
      }),
    )
  })

  it('any sequence of set actions keeps both values in range', () => {
    const action = fc.oneof(
      anyNumber.map((minutes) => ({ type: 'setStudyMinutes' as const, minutes })),
      anyNumber.map((minutes) => ({ type: 'setBreakMinutes' as const, minutes })),
    )
    fc.assert(
      fc.property(fc.array(action, { maxLength: 30 }), (actions) => {
        const end = actions.reduce(timerReducer, idle())
        expect(end.studyMinutes).toBeGreaterThanOrEqual(1)
        expect(end.studyMinutes).toBeLessThanOrEqual(120)
        expect(end.breakMinutes).toBeGreaterThanOrEqual(1)
        expect(end.breakMinutes).toBeLessThanOrEqual(60)
      }),
    )
  })
})
