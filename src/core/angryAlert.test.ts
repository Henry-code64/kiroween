import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import {
  ALERT_REPEAT_MS,
  SHAKE_MS,
  initialAlertState,
  shouldShake,
  stepAlert,
  type AlertState,
} from './angryAlert'

const on = (nowMs: number) => ({ nowMs, angry: true, studying: true })

describe('constants', () => {
  it('repeat is 10 s and shake is under 500 ms', () => {
    expect(ALERT_REPEAT_MS).toBe(10_000)
    expect(SHAKE_MS).toBeLessThan(500)
  })
})

describe('stepAlert', () => {
  it('R1: plays when the run starts', () => {
    const r = stepAlert(initialAlertState, on(1000))
    expect(r.play).toBe(true)
    expect(r.state).toEqual({ startedMs: 1000, plays: 1 })
  })

  it('R2: no play at 9999 ms, play at 10000 ms after the first alert', () => {
    const first = stepAlert(initialAlertState, on(1000))
    const early = stepAlert(first.state, on(1000 + 9999))
    expect(early.play).toBe(false)
    const due = stepAlert(early.state, on(1000 + 10_000))
    expect(due.play).toBe(true)
    expect(due.state.plays).toBe(2)
  })

  it('R3: no third play however long the run lasts', () => {
    let s: AlertState = initialAlertState
    let plays = 0
    for (const t of [0, 10_000, 10_250, 20_000, 60_000, 3_600_000]) {
      const r = stepAlert(s, on(t))
      s = r.state
      if (r.play) plays++
    }
    expect(plays).toBe(2)
  })

  it('R3 property: at most 2 plays in any increasing run', () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 0, max: 100_000 }), { maxLength: 200 }),
        (deltas) => {
          let t = 0
          let s: AlertState = initialAlertState
          let plays = 0
          for (const d of deltas) {
            t += d
            const r = stepAlert(s, on(t))
            s = r.state
            if (r.play) plays++
          }
          expect(plays).toBeLessThanOrEqual(2)
        },
      ),
    )
  })

  it('R4: a new angry run plays again', () => {
    const a = stepAlert(initialAlertState, on(0))
    const b = stepAlert(a.state, { nowMs: 1000, angry: false, studying: true })
    const c = stepAlert(b.state, on(2000))
    expect([a.play, b.play, c.play]).toEqual([true, false, true])
  })

  it('R4: second run also repeats after 10 s', () => {
    const a = stepAlert(initialAlertState, on(0))
    const b = stepAlert(a.state, { nowMs: 1000, angry: false, studying: true })
    const c = stepAlert(b.state, on(2000))
    expect(stepAlert(c.state, on(2000 + 9999)).play).toBe(false)
    expect(stepAlert(c.state, on(2000 + 10_000)).play).toBe(true)
  })

  it('R5: no repeat when the player is back before 10 s', () => {
    const a = stepAlert(initialAlertState, on(0))
    const b = stepAlert(a.state, { nowMs: 5000, angry: false, studying: true })
    const c = stepAlert(b.state, { nowMs: 10_000, angry: false, studying: true })
    expect(b.play).toBe(false)
    expect(c.play).toBe(false)
  })

  it('R6: studying false mid-run gives no play and the initial state', () => {
    const a = stepAlert(initialAlertState, on(0))
    const b = stepAlert(a.state, { nowMs: 20_000, angry: true, studying: false })
    expect(b.play).toBe(false)
    expect(b.state).toEqual(initialAlertState)
  })

  it('R6: after pause and resume the next run is new', () => {
    const a = stepAlert(initialAlertState, on(0))
    const paused = stepAlert(a.state, { nowMs: 3000, angry: true, studying: false })
    const resumed = stepAlert(paused.state, on(4000))
    expect(resumed.play).toBe(true)
    expect(resumed.state).toEqual({ startedMs: 4000, plays: 1 })
  })

  it('R6 property: never plays while studying is false', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            nowMs: fc.integer({ min: 0, max: 1_000_000 }),
            angry: fc.boolean(),
            studying: fc.boolean(),
          }),
          { maxLength: 100 },
        ),
        (inputs) => {
          let s: AlertState = initialAlertState
          for (const i of inputs) {
            const r = stepAlert(s, i)
            if (!i.studying) {
              expect(r.play).toBe(false)
              expect(r.state).toEqual(initialAlertState)
            }
            s = r.state
          }
        },
      ),
    )
  })

  it('idle (not angry, not studying) never plays', () => {
    const r = stepAlert(initialAlertState, { nowMs: 0, angry: false, studying: false })
    expect(r).toEqual({ state: initialAlertState, play: false })
  })

  it('non-finite nowMs changes nothing and does not play', () => {
    for (const bad of [NaN, Infinity, -Infinity]) {
      expect(stepAlert(initialAlertState, on(bad))).toEqual({
        state: initialAlertState,
        play: false,
      })
      const first = stepAlert(initialAlertState, on(0)).state
      expect(stepAlert(first, on(bad))).toEqual({ state: first, play: false })
    }
  })

  it('does not mutate the input state', () => {
    const s: AlertState = { startedMs: 0, plays: 1 }
    const copy = { ...s }
    stepAlert(s, on(10_000))
    expect(s).toEqual(copy)
    expect(initialAlertState).toEqual({ startedMs: null, plays: 0 })
  })

  it('a clock that goes backwards does not play the repeat', () => {
    const first = stepAlert(initialAlertState, on(50_000)).state
    expect(stepAlert(first, on(0)).play).toBe(false)
  })
})

describe('shouldShake', () => {
  it('truth table', () => {
    expect(shouldShake(true, false)).toBe(true)
    expect(shouldShake(true, true)).toBe(false)
    expect(shouldShake(false, false)).toBe(false)
    expect(shouldShake(false, true)).toBe(false)
  })
})

describe('R15: purity (source read)', () => {
  const src = readFileSync(join(__dirname, 'angryAlert.ts'), 'utf8')
  it.each(['Date.now', 'Math.random', 'window', 'document', 'setTimeout', 'setInterval'])(
    'has no %s',
    (word) => {
      expect(src).not.toContain(word)
    },
  )
  it('imports nothing from room, pages or react', () => {
    expect(src).not.toMatch(/from\s+['"][^'"]*(room|pages|react)/)
  })
})
