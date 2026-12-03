import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { displaySeconds, initTimer, timerReducer } from './timer'
import { DAMAGED_KEY, SAVE_KEY } from './save'
import { ANGRY_AFTER_MS } from './slime'
import { distractionTickMs, isDemoSearch, saveKeysFor, scaledNow } from './demo'

describe('demo rules', () => {
  it('reads the demo key from the query (R1)', () => {
    for (const s of ['?demo', '?demo=1', '?a=1&demo']) expect(isDemoSearch(s)).toBe(true)
    for (const s of ['', '?dev', '?demonstration', '?a=demo']) expect(isDemoSearch(s)).toBe(false)
  })

  it('scales the clock from the origin (R2, R9)', () => {
    expect(scaledNow(1000, 0, 1)).toBe(1000)
    expect(scaledNow(1000, 0, 6)).toBe(6000)
    expect(scaledNow(1500, 500, 6)).toBe(6500)
    expect(scaledNow(1000, 0, 0)).toBe(1000)
    expect(scaledNow(1000, 0, Number.NaN)).toBe(1000)
  })

  it('keeps the old save keys outside Demo Mode (R5, R9)', () => {
    expect(saveKeysFor(false)).toEqual({ save: SAVE_KEY, damaged: DAMAGED_KEY })
    const d = saveKeysFor(true)
    expect(d.save).not.toBe(SAVE_KEY)
    expect(d.save.startsWith('studySlime.save')).toBe(false)
    expect(d.damaged.startsWith('studySlime.save')).toBe(false)
  })

  it('makes five ticks reach the angry limit in Demo Mode (R3)', () => {
    expect(distractionTickMs(1000, false)).toBe(1000)
    expect(distractionTickMs(1000, true) * 5).toBe(ANGRY_AFTER_MS)
  })

  const time = fc.integer({ min: 0, max: 1e12 })

  it('speed 1 returns the real time (R9, property)', () => {
    fc.assert(fc.property(time, time, (real, origin) => scaledNow(real, origin, 1) === real))
  })

  it('speed 6 gives 6x elapsed time and never goes backwards (R2, property)', () => {
    fc.assert(
      fc.property(time, time, time, (origin, a, b) => {
        const [lo, hi] = a <= b ? [a, b] : [b, a]
        const r1 = origin + lo
        const r2 = origin + hi
        expect(scaledNow(r1, origin, 6) - origin).toBe(6 * lo)
        expect(scaledNow(r2, origin, 6)).toBeGreaterThanOrEqual(scaledNow(r1, origin, 6))
      }),
    )
  })

  it('a 25 minute session ends at real 250 000 ms, not before (R2)', () => {
    const origin = 1_000_000
    const at = (real: number) => scaledNow(origin + real, origin, 6)
    const started = timerReducer(initTimer(25, 5), { type: 'start', nowMs: at(0) })
    expect(timerReducer(started, { type: 'tick', nowMs: at(249_999) }).phase).toBe('study')
    const done = timerReducer(started, { type: 'tick', nowMs: at(250_000) })
    expect(done.phase).toBe('idle')
    expect(done.breakPending).toBe(true)
  })

  it('a 5 minute break ends after 50 real seconds (R2)', () => {
    const at = (real: number) => scaledNow(real, 0, 6)
    let s = timerReducer(initTimer(25, 5), { type: 'start', nowMs: at(0) })
    s = timerReducer(s, { type: 'tick', nowMs: at(250_000) })
    s = timerReducer(s, { type: 'start', nowMs: at(251_000) })
    expect(s.phase).toBe('break')
    expect(timerReducer(s, { type: 'tick', nowMs: at(300_999) }).phase).toBe('break')
    expect(timerReducer(s, { type: 'tick', nowMs: at(301_000) }).phase).toBe('idle')
  })

  it('pause then resume in scaled time keeps the remaining seconds (R2, property)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 200_000 }), fc.integer({ min: 0, max: 1e6 }), (pauseAt, gap) => {
        const at = (real: number) => scaledNow(real, 0, 6)
        const started = timerReducer(initTimer(25, 5), { type: 'start', nowMs: at(0) })
        const paused = timerReducer(started, { type: 'pause', nowMs: at(pauseAt) })
        const left = displaySeconds(paused, at(pauseAt))
        const resumed = timerReducer(paused, { type: 'resume', nowMs: at(pauseAt + gap) })
        expect(displaySeconds(resumed, at(pauseAt + gap))).toBe(left)
      }),
    )
  })

  it('demo save keys differ from the normal keys and each other (R5, property)', () => {
    fc.assert(
      fc.property(fc.boolean(), (demo) => {
        const k = saveKeysFor(demo)
        expect(k.save).not.toBe(k.damaged)
        expect(k.save.startsWith('studySlime.')).toBe(true)
        if (demo) expect(k.save).toBe('studySlime.demo.save')
      }),
    )
  })

  it('treats a bad speed as real time (edge)', () => {
    for (const speed of [-6, 0, Infinity, -Infinity, Number.NaN]) expect(scaledNow(5000, 1000, speed)).toBe(5000)
  })

  it('reads a demo key with an encoded or empty value, and ignores case changes (R1 edge)', () => {
    expect(isDemoSearch('?demo=')).toBe(true)
    expect(isDemoSearch('?demo=0')).toBe(true)
    expect(isDemoSearch('?DEMO')).toBe(false)
    expect(isDemoSearch('?x=1&demo=1&dev')).toBe(true)
  })
})
