import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { DEMO_DAMAGED_KEY, DEMO_SAVE_KEY, DEMO_SPEED, isDemoSearch, saveKeysFor, scaledNow } from './demo'
import { DAMAGED_KEY, SAVE_KEY } from './save'
import { initTimer, timerReducer } from './timer'

describe('R1 isDemoSearch', () => {
  it.each(['?demo', '?demo=1', '?demo=0', '?a=1&demo', '?x=1&demo=yes', 'demo'])('true for %s', (s) => {
    expect(isDemoSearch(s)).toBe(true)
  })
  it.each(['', '?', '?dev', '?demonstration', '?a=demo', '?Demo', '?xdemo'])('false for %j', (s) => {
    expect(isDemoSearch(s)).toBe(false)
  })
  it('never throws on odd input', () => {
    fc.assert(fc.property(fc.string(), (s) => typeof isDemoSearch(s) === 'boolean'))
  })
})

describe('R2/R9 scaledNow', () => {
  const ms = fc.integer({ min: 0, max: 4_000_000_000_000 })
  it('R9 speed 1 returns real time', () => {
    fc.assert(fc.property(ms, ms, (real, origin) => scaledNow(real, origin, 1) === real))
  })
  it('known values', () => {
    expect(scaledNow(1000, 0, 1)).toBe(1000)
    expect(scaledNow(1000, 0, 6)).toBe(6000)
  })
  it('R2 speed 6 elapsed is 6x and never decreases', () => {
    fc.assert(
      fc.property(ms, fc.nat(10_000_000), fc.nat(10_000_000), (origin, a, b) => {
        const [lo, hi] = a <= b ? [a, b] : [b, a]
        const s1 = scaledNow(origin + lo, origin, DEMO_SPEED)
        const s2 = scaledNow(origin + hi, origin, DEMO_SPEED)
        return s1 - origin === lo * 6 && s2 - origin === hi * 6 && s2 >= s1
      }),
    )
  })
  it.each([0, -1, NaN, Infinity])('invalid speed %s returns real time', (speed) => {
    expect(scaledNow(5000, 1000, speed)).toBe(5000)
  })
})

describe('R2 timer with scaled clock', () => {
  const origin = 1_700_000_000_000
  const at = (real: number) => scaledNow(origin + real, origin, DEMO_SPEED)

  it('25 minute session ends at real 250 000 ms, not 249 999', () => {
    const started = timerReducer(initTimer(25, 5), { type: 'start', nowMs: at(0) })
    expect(started.phase).toBe('study')
    expect(timerReducer(started, { type: 'tick', nowMs: at(249_999) }).phase).toBe('study')
    const done = timerReducer(started, { type: 'tick', nowMs: at(250_000) })
    expect(done.phase).toBe('idle')
    expect(done.finishedCount).toBe(1)
    expect(done.breakPending).toBe(true)
  })

  it('break also runs 6x faster', () => {
    let s = timerReducer(initTimer(25, 5), { type: 'start', nowMs: at(0) })
    s = timerReducer(s, { type: 'tick', nowMs: at(250_000) })
    s = timerReducer(s, { type: 'start', nowMs: at(251_000) })
    expect(s.phase).toBe('break')
    expect(timerReducer(s, { type: 'tick', nowMs: at(251_000 + 49_999) }).phase).toBe('break')
    expect(timerReducer(s, { type: 'tick', nowMs: at(251_000 + 50_000) }).phase).toBe('idle')
  })

  it('pause then resume keeps the remaining seconds', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 200_000 }), fc.integer({ min: 0, max: 100_000 }), (pauseAt, gap) => {
        const started = timerReducer(initTimer(25, 5), { type: 'start', nowMs: at(0) })
        const paused = timerReducer(started, { type: 'pause', nowMs: at(pauseAt) })
        const resumed = timerReducer(paused, { type: 'resume', nowMs: at(pauseAt + gap) })
        expect(paused.paused).toBe(true)
        expect(paused.pausedRemainingSec).toBe(resumed.endsAtMs === null ? -1 : Math.ceil((started.endsAtMs! - at(pauseAt)) / 1000))
        expect(Math.ceil((resumed.endsAtMs! - at(pauseAt + gap)) / 1000)).toBe(paused.pausedRemainingSec)
      }),
    )
  })

  it('stop returns to idle', () => {
    const started = timerReducer(initTimer(25, 5), { type: 'start', nowMs: at(0) })
    expect(timerReducer(started, { type: 'stop' }).phase).toBe('idle')
  })
})

describe('R5/R9 saveKeysFor', () => {
  it('normal mode uses the old keys', () => {
    expect(saveKeysFor(false)).toEqual({ save: SAVE_KEY, damaged: DAMAGED_KEY })
    expect(saveKeysFor(false).save).toBe('studySlime.save')
  })
  it('demo keys differ and do not start with studySlime.save', () => {
    const k = saveKeysFor(true)
    expect(k).toEqual({ save: DEMO_SAVE_KEY, damaged: DEMO_DAMAGED_KEY })
    expect(k.save).not.toBe(SAVE_KEY)
    expect(k.damaged).not.toBe(DAMAGED_KEY)
    expect(k.save.startsWith('studySlime.save')).toBe(false)
    expect(k.damaged.startsWith('studySlime.save')).toBe(false)
    expect(k.save).toBe('studySlime.demo.save')
    expect(k.damaged).toBe('studySlime.demo.save.damaged.')
  })
})
