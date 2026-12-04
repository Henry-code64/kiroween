import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MUSIC_CHOICES, playMusic } from './focusMusic'
import type { MusicChoice } from './focusMusic'

interface Param {
  values: number[]
  [k: string]: unknown
}
const created: { ctx: FakeCtx | null; masters: Param[]; oscs: { started: boolean; freqSets: number }[] } = {
  ctx: null,
  masters: [],
  oscs: [],
}
let contexts = 0

function param(): Param {
  const p: Param = { values: [] }
  for (const m of ['setValueAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime', 'setTargetAtTime', 'cancelScheduledValues']) {
    p[m] = (v: number) => {
      if (m !== 'cancelScheduledValues') p.values.push(v)
    }
  }
  return p
}

class FakeCtx {
  currentTime = 0
  sampleRate = 8000
  closed = false
  destination = { isDest: true }
  constructor() {
    contexts++
    created.ctx = this
  }
  resume() {
    return Promise.resolve()
  }
  close() {
    this.closed = true
    return Promise.resolve()
  }
  createBuffer(_c: number, n: number) {
    return { getChannelData: () => new Float32Array(n) }
  }
  private node(extra: Record<string, unknown> = {}) {
    const n: Record<string, unknown> = {
      gain: param(),
      frequency: param(),
      Q: param(),
      detune: param(),
      connect: (to: { isDest?: boolean }) => {
        if (to && to.isDest) created.masters.push(n.gain as Param)
        return to
      },
      disconnect: () => {},
      start: () => {
        n.started = true
      },
      stop: () => {},
      ...extra,
    }
    return n
  }
  createGain() {
    return this.node()
  }
  createBiquadFilter() {
    return this.node()
  }
  createBufferSource() {
    return this.node()
  }
  createOscillator() {
    const rec = { started: false, freqSets: 0 }
    created.oscs.push(rec)
    const f = param()
    const set = f.setValueAtTime as (v: number) => void
    f.setValueAtTime = (v: number) => {
      rec.freqSets++
      set(v)
    }
    const n = this.node({ frequency: f })
    n.start = () => {
      rec.started = true
    }
    return n
  }
}

beforeEach(() => {
  vi.useFakeTimers()
  contexts = 0
  created.ctx = null
  created.masters = []
  created.oscs = []
  vi.stubGlobal('AudioContext', FakeCtx)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('MUSIC_CHOICES', () => {
  it('lists the five choices with labels', () => {
    expect(MUSIC_CHOICES).toEqual([
      { value: 'off', label: 'Off' },
      { value: 'rain', label: 'Rain' },
      { value: 'lofi', label: 'Lofi keys' },
      { value: 'brown', label: 'Brown noise' },
      { value: 'musicbox', label: 'Music box' },
    ])
  })
})

describe('playMusic', () => {
  it('off makes no audio context and returns a safe stop', () => {
    const stop = playMusic('off')
    expect(contexts).toBe(0)
    expect(() => stop()).not.toThrow()
  })

  const sounds: MusicChoice[] = ['rain', 'lofi', 'brown', 'musicbox']
  for (const choice of sounds) {
    it(`${choice}: quiet master gain, fades out then closes the context`, () => {
      const stop = playMusic(choice)
      expect(contexts).toBe(1)
      vi.advanceTimersByTime(3000)
      expect(created.masters.length).toBeGreaterThan(0)
      for (const m of created.masters) expect(Math.max(...m.values)).toBeLessThanOrEqual(0.06)
      const ctx = created.ctx!
      stop()
      expect(ctx.closed).toBe(false)
      vi.advanceTimersByTime(700)
      expect(ctx.closed).toBe(true)
      stop() // second call is harmless
    })
  }

  it('never changes a started oscillator frequency (lofi and music box)', () => {
    for (const choice of ['lofi', 'musicbox'] as const) {
      created.oscs = []
      const stop = playMusic(choice)
      vi.advanceTimersByTime(9000)
      expect(created.oscs.length).toBeGreaterThan(1)
      // One frequency set per oscillator, made before start.
      for (const o of created.oscs) expect(o.freqSets).toBeLessThanOrEqual(1)
      stop()
      vi.advanceTimersByTime(700)
    }
  })

  it('does nothing without Web Audio', () => {
    vi.stubGlobal('AudioContext', undefined)
    expect(() => playMusic('rain')()).not.toThrow()
  })
})
