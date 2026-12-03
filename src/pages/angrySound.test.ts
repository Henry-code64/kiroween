import { afterEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { playAngryTone } from './angrySound'

const g = globalThis as { AudioContext?: unknown }
const original = g.AudioContext

function makeFake(state: 'running' | 'suspended' = 'running') {
  const osc = {
    type: '',
    frequency: { setValueAtTime: vi.fn(), value: 0 },
    connect: vi.fn(),
    disconnect: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
  }
  const gain = {
    gain: {
      value: 0,
      setValueAtTime: vi.fn(),
      linearRampToValueAtTime: vi.fn(),
    },
    connect: vi.fn(),
    disconnect: vi.fn(),
  }
  let resolveResume: () => void = () => {}
  const ctx = {
    state,
    currentTime: 0,
    destination: {},
    createOscillator: vi.fn(() => osc),
    createGain: vi.fn(() => gain),
    resume: vi.fn(
      () =>
        new Promise<void>((r) => {
          resolveResume = () => {
            ctx.state = 'running'
            r()
          }
        }),
    ),
  }
  g.AudioContext = function () {
    return ctx
  }
  return { osc, gain, ctx, finishResume: () => resolveResume() }
}

afterEach(() => {
  g.AudioContext = original
})

describe('playAngryTone', () => {
  it('starts an oscillator and schedules its stop within 600 ms', () => {
    const { osc, ctx } = makeFake()
    playAngryTone()
    expect(ctx.createOscillator).toHaveBeenCalled()
    expect(osc.start).toHaveBeenCalled()
    const stopAt = osc.stop.mock.calls[0][0] as number
    expect(stopAt).toBeLessThanOrEqual(0.6)
  })

  it('keeps gain at or below 0.2', () => {
    const { gain } = makeFake()
    playAngryTone()
    const values = [
      gain.gain.value,
      ...gain.gain.setValueAtTime.mock.calls.map((c) => c[0] as number),
    ]
    for (const v of values) expect(v).toBeLessThanOrEqual(0.2)
  })

  it('returns a stop function that is safe to call twice', () => {
    const { osc } = makeFake()
    const stop = playAngryTone()
    stop()
    expect(osc.stop).toHaveBeenCalled()
    expect(() => stop()).not.toThrow()
  })

  it('returns a no-op when AudioContext is missing', () => {
    g.AudioContext = undefined
    let stop: () => void = () => {}
    expect(() => {
      stop = playAngryTone()
    }).not.toThrow()
    expect(() => stop()).not.toThrow()
  })

  it('does not start if stopped while resume is pending', async () => {
    const { osc, finishResume } = makeFake('suspended')
    const stop = playAngryTone()
    stop()
    finishResume()
    await Promise.resolve()
    await Promise.resolve()
    expect(osc.start).not.toHaveBeenCalled()
  })

  it('plays a square wave: 220 Hz then 165 Hz, 150 ms each', () => {
    const { osc } = makeFake()
    playAngryTone()
    expect(osc.type).toBe('square')
    const calls = osc.frequency.setValueAtTime.mock.calls
    expect(calls[0][0]).toBe(220)
    expect(calls[1][0]).toBe(165)
    expect(calls[1][1] - calls[0][1]).toBeCloseTo(0.15, 5)
    expect(osc.stop.mock.calls[0][0]).toBeCloseTo(0.3, 5)
  })

  it('sets gain to 0.12 and ramps to 0 over the last 40 ms', () => {
    const { gain } = makeFake()
    playAngryTone()
    expect(gain.gain.setValueAtTime.mock.calls[0][0]).toBe(0.12)
    const ramp = gain.gain.linearRampToValueAtTime.mock.calls[0]
    expect(ramp[0]).toBe(0)
    expect(ramp[1]).toBeCloseTo(0.3, 5)
    const holdEnd = gain.gain.setValueAtTime.mock.calls[1]
    expect(ramp[1] - holdEnd[1]).toBeCloseTo(0.04, 5)
  })

  it('resumes a suspended context and starts the tone once resumed', async () => {
    const { osc, ctx, finishResume } = makeFake('suspended')
    playAngryTone()
    expect(ctx.resume).toHaveBeenCalled()
    expect(osc.start).not.toHaveBeenCalled()
    finishResume()
    await Promise.resolve()
    await Promise.resolve()
    expect(osc.start).toHaveBeenCalledTimes(1)
  })

  it('does not throw when resume() rejects', async () => {
    const { ctx } = makeFake('suspended')
    ctx.resume = vi.fn(() => Promise.reject(new Error('blocked')))
    expect(() => playAngryTone()).not.toThrow()
    await Promise.resolve()
    await Promise.resolve()
  })

  it('does not throw when stop() on the oscillator throws', () => {
    const { osc } = makeFake()
    osc.stop.mockImplementation(() => {
      throw new Error('already stopped')
    })
    const stop = playAngryTone()
    expect(() => stop()).not.toThrow()
  })

  it('source imports no assets and uses no audio file', () => {
    const src = readFileSync(join(__dirname, 'angrySound.ts'), 'utf8')
    expect(src).not.toMatch(/src\/assets|\.\.\/assets|\.(mp3|wav|ogg|m4a)/)
    expect(src).not.toMatch(/^import /m)
    expect(src).not.toMatch(/\bany\b/)
  })

  it('swallows errors from the audio API', () => {
    g.AudioContext = function () {
      throw new Error('blocked')
    }
    expect(() => playAngryTone()()).not.toThrow()
  })
})
