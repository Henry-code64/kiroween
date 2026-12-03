import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { playAngryTone } from './angrySound'

interface Fake {
  Ctor: new () => unknown
  oscillators: { started: number[]; stopped: number[]; stop: ReturnType<typeof vi.fn> }[]
  gainValues: number[]
  resolveResume: () => void
  rejectResume: () => void
}

function makeFake(state: 'running' | 'suspended', opts: { stopThrows?: boolean } = {}): Fake {
  const fake = {
    oscillators: [],
    gainValues: [],
    resolveResume: () => {},
    rejectResume: () => {},
  } as unknown as Fake
  class FakeAudioContext {
    state = state
    currentTime = 1
    destination = {}
    resume() {
      return new Promise<void>((res, rej) => {
        fake.resolveResume = () => {
          this.state = 'running'
          res()
        }
        fake.rejectResume = () => rej(new Error('blocked'))
      })
    }
    createOscillator() {
      const rec = {
        started: [] as number[],
        stopped: [] as number[],
        stop: vi.fn((t?: number) => {
          if (opts.stopThrows) throw new Error('already stopped')
          rec.stopped.push(t ?? -1)
        }),
      }
      fake.oscillators.push(rec)
      return {
        type: '',
        frequency: { setValueAtTime: vi.fn() },
        connect: vi.fn(),
        disconnect: vi.fn(),
        start: (t: number) => rec.started.push(t),
        stop: rec.stop,
      }
    }
    createGain() {
      const record = (v: number) => fake.gainValues.push(v)
      return {
        gain: {
          setValueAtTime: (v: number) => record(v),
          linearRampToValueAtTime: (v: number) => record(v),
        },
        connect: vi.fn(),
        disconnect: vi.fn(),
      }
    }
  }
  fake.Ctor = FakeAudioContext
  return fake
}

const g = globalThis as { AudioContext?: unknown }
let original: unknown
let hadOriginal: boolean

beforeEach(() => {
  hadOriginal = 'AudioContext' in g
  original = g.AudioContext
})

afterEach(() => {
  if (hadOriginal) g.AudioContext = original
  else delete g.AudioContext
})

const flush = () => new Promise<void>((r) => setTimeout(r, 0))

describe('playAngryTone', () => {
  it('creates and starts an oscillator', () => {
    const fake = makeFake('running')
    g.AudioContext = fake.Ctor
    playAngryTone()
    expect(fake.oscillators).toHaveLength(1)
    expect(fake.oscillators[0].started).toEqual([1])
  })

  it('schedules the stop within 600 ms of the start', () => {
    const fake = makeFake('running')
    g.AudioContext = fake.Ctor
    playAngryTone()
    const osc = fake.oscillators[0]
    expect(osc.stopped).toHaveLength(1)
    const lengthS = osc.stopped[0] - osc.started[0]
    expect(lengthS).toBeGreaterThan(0)
    expect(lengthS).toBeLessThanOrEqual(0.6)
  })

  it('keeps the gain at most 0.2 and never negative', () => {
    const fake = makeFake('running')
    g.AudioContext = fake.Ctor
    playAngryTone()
    expect(fake.gainValues.length).toBeGreaterThan(0)
    for (const v of fake.gainValues) {
      expect(v).toBeLessThanOrEqual(0.2)
      expect(v).toBeGreaterThanOrEqual(0)
    }
  })

  it('returns a function that calls stop(), and a second call does not throw', () => {
    const fake = makeFake('running')
    g.AudioContext = fake.Ctor
    const stop = playAngryTone()
    const callsBefore = fake.oscillators[0].stop.mock.calls.length
    stop()
    expect(fake.oscillators[0].stop.mock.calls.length).toBe(callsBefore + 1)
    expect(() => stop()).not.toThrow()
  })

  it('does not throw when the oscillator stop() itself throws', () => {
    const fake = makeFake('running', { stopThrows: true })
    g.AudioContext = fake.Ctor
    const stop = playAngryTone()
    expect(() => stop()).not.toThrow()
    expect(() => stop()).not.toThrow()
  })

  it('returns a function and does not throw when AudioContext is undefined', () => {
    delete g.AudioContext
    let stop: unknown
    expect(() => {
      stop = playAngryTone()
    }).not.toThrow()
    expect(typeof stop).toBe('function')
    expect(() => (stop as () => void)()).not.toThrow()
  })

  it('does not throw when the AudioContext constructor throws', () => {
    g.AudioContext = class {
      constructor() {
        throw new Error('not allowed')
      }
    }
    expect(() => playAngryTone()()).not.toThrow()
  })

  it('does not throw when resume() is rejected, and starts no oscillator', async () => {
    const fake = makeFake('suspended')
    g.AudioContext = fake.Ctor
    expect(() => playAngryTone()).not.toThrow()
    fake.rejectResume()
    await flush()
    expect(fake.oscillators).toHaveLength(0)
  })

  it('waits for resume() when suspended, then starts the oscillator', async () => {
    const fake = makeFake('suspended')
    g.AudioContext = fake.Ctor
    playAngryTone()
    expect(fake.oscillators).toHaveLength(0)
    fake.resolveResume()
    await flush()
    expect(fake.oscillators).toHaveLength(1)
    expect(fake.oscillators[0].started).toHaveLength(1)
  })

  it('starts no oscillator if stop is called while resume() is pending', async () => {
    const fake = makeFake('suspended')
    g.AudioContext = fake.Ctor
    const stop = playAngryTone()
    stop()
    fake.resolveResume()
    await flush()
    expect(fake.oscillators).toHaveLength(0)
  })
})
