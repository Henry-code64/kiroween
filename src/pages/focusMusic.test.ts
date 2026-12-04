import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { startFocusMusic } from './focusMusic'

type Param = { setValue: number[]; ramps: number[]; targets: number[] }
const param = (): Param & Record<string, unknown> => {
  const p: Param = { setValue: [], ramps: [], targets: [] }
  return Object.assign(p, {
    setValueAtTime: (v: number) => void p.setValue.push(v),
    linearRampToValueAtTime: (v: number) => void p.ramps.push(v),
    setTargetAtTime: (v: number) => void p.targets.push(v),
    cancelScheduledValues: () => {},
  })
}

let oscs: { frequency: ReturnType<typeof param>; stop: ReturnType<typeof vi.fn>; start: () => void; connect: () => void; type: string }[]
let gains: ReturnType<typeof param>[]
let close: ReturnType<typeof vi.fn>

beforeEach(() => {
  vi.useFakeTimers()
  oscs = []
  gains = []
  close = vi.fn()
  class FakeCtx {
    currentTime = 0
    destination = {}
    resume = () => Promise.resolve()
    close = close
    createGain() {
      const gain = param()
      gains.push(gain)
      return { gain, connect: () => {} }
    }
    createBiquadFilter() {
      return { type: '', frequency: param(), connect: () => {} }
    }
    createOscillator() {
      const o = { frequency: param(), stop: vi.fn(), start: () => {}, connect: () => {}, type: '' }
      oscs.push(o)
      return o
    }
  }
  vi.stubGlobal('AudioContext', FakeCtx)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('startFocusMusic', () => {
  it('stays quiet (gain <= 0.05) and changes chord every 8 seconds', () => {
    const stop = startFocusMusic()
    expect(oscs.length).toBeGreaterThanOrEqual(2)
    expect(oscs.length).toBeLessThanOrEqual(3)
    expect(Math.max(...gains[0].ramps, ...gains[0].setValue)).toBeLessThanOrEqual(0.05)
    vi.advanceTimersByTime(7999)
    expect(oscs[0].frequency.targets).toHaveLength(0)
    vi.advanceTimersByTime(1)
    expect(oscs[0].frequency.targets).toHaveLength(1)
    stop()
  })

  it('stop fades out, closes the context once, and stops chord changes', () => {
    const stop = startFocusMusic()
    stop()
    stop()
    expect(gains[0].ramps.at(-1)).toBe(0)
    vi.advanceTimersByTime(20000)
    expect(close).toHaveBeenCalledTimes(1)
    oscs.forEach((o) => expect(o.stop).toHaveBeenCalledTimes(1))
    expect(oscs[0].frequency.targets).toHaveLength(0)
  })

  it('returns a safe no-op when Web Audio is missing', () => {
    vi.stubGlobal('AudioContext', undefined)
    expect(() => startFocusMusic()()).not.toThrow()
  })
})
