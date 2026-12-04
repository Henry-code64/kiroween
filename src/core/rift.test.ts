import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import {
  RIFT_CLEANUP_MS,
  RIFT_MS,
  clearRiftState,
  initialRiftState,
  nextRiftState,
  riftShouldPlay,
  type RiftState,
} from './rift'
import type { TimerPhase } from './timer'

const on = { reducedMotion: false, playing: false }

describe('constants', () => {
  it('has the agreed durations', () => {
    expect(RIFT_MS).toBe(720)
    expect(RIFT_CLEANUP_MS).toBe(1000)
  })
})

describe('riftShouldPlay', () => {
  it('plays idle to study', () => expect(riftShouldPlay('idle', 'study', on)).toBe(true))
  it('plays idle to break', () => expect(riftShouldPlay('idle', 'break', on)).toBe(true))
  it('not study to idle', () => expect(riftShouldPlay('study', 'idle', on)).toBe(false))
  it('not break to idle', () => expect(riftShouldPlay('break', 'idle', on)).toBe(false))
  it('not on the same phase', () => {
    for (const p of ['idle', 'study', 'break'] as const) {
      expect(riftShouldPlay(p, p, on)).toBe(false)
    }
  })
  it('not with reduced motion', () => {
    expect(riftShouldPlay('idle', 'study', { reducedMotion: true, playing: false })).toBe(false)
  })
  it('not while one is playing', () => {
    expect(riftShouldPlay('idle', 'study', { reducedMotion: false, playing: true })).toBe(false)
  })
})

describe('nextRiftState', () => {
  it('first state plays nothing', () => {
    expect(initialRiftState('idle')).toEqual({ prev: 'idle', key: 0, seq: 0 })
  })

  it('idle to study starts key 1', () => {
    const s = nextRiftState(initialRiftState('idle'), 'study', false)
    expect(s).toEqual({ prev: 'study', key: 1, seq: 1 })
  })

  it('a second change while playing keeps key and seq (R7)', () => {
    const a = nextRiftState(initialRiftState('idle'), 'study', false)
    const b = nextRiftState(nextRiftState(a, 'idle', false), 'break', false)
    expect(b.key).toBe(1)
    expect(b.seq).toBe(1)
    expect(b.prev).toBe('break')
  })

  it('after clear the next start gets key 2', () => {
    let s = nextRiftState(initialRiftState('idle'), 'study', false)
    s = clearRiftState(s)
    expect(s.key).toBe(0)
    expect(s.seq).toBe(1)
    s = nextRiftState(s, 'idle', false)
    s = nextRiftState(s, 'break', false)
    expect(s.key).toBe(2)
  })

  it('same phase (pause, resume) plays nothing', () => {
    const s = nextRiftState(initialRiftState('study'), 'study', false)
    expect(s).toEqual({ prev: 'study', key: 0, seq: 0 })
  })

  it('study to idle plays nothing', () => {
    expect(nextRiftState(initialRiftState('study'), 'idle', false).key).toBe(0)
  })

  it('reduced motion plays nothing', () => {
    const s = nextRiftState(initialRiftState('idle'), 'study', true)
    expect(s).toEqual({ prev: 'study', key: 0, seq: 0 })
  })

  it('clearRiftState keeps prev and seq and does not mutate', () => {
    const s: RiftState = { prev: 'break', key: 3, seq: 3 }
    expect(clearRiftState(s)).toEqual({ prev: 'break', key: 0, seq: 3 })
    expect(s.key).toBe(3)
  })

  it('break to study after a clear plays a new rift', () => {
    const s = nextRiftState({ prev: 'idle', key: 0, seq: 4 }, 'break', false)
    expect(s).toEqual({ prev: 'break', key: 5, seq: 5 })
  })

  it('returning from the Shop mid-session plays nothing', () => {
    expect(nextRiftState(initialRiftState('study'), 'study', false).key).toBe(0)
  })
})

describe('rift state properties', () => {
  type Step = { phase: TimerPhase; clear: boolean; reduced: boolean }
  const step = fc.record({
    phase: fc.constantFrom<TimerPhase>('idle', 'study', 'break'),
    clear: fc.boolean(),
    reduced: fc.boolean(),
  })

  it('seq never decreases, key is 0 or seq, key holds until cleared', () => {
    fc.assert(
      fc.property(fc.constantFrom<TimerPhase>('idle', 'study', 'break'), fc.array(step), (start, steps: Step[]) => {
        let s: RiftState = initialRiftState(start)
        for (const st of steps) {
          const before = s
          s = st.clear ? clearRiftState(s) : nextRiftState(s, st.phase, st.reduced)
          expect(s.seq).toBeGreaterThanOrEqual(before.seq)
          expect(s.key === 0 || s.key === s.seq).toBe(true)
          if (!st.clear && before.key > 0) expect(s.key).toBe(before.key)
        }
      }),
    )
  })
})
