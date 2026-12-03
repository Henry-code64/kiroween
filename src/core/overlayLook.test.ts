import { describe, expect, it } from 'vitest'
import { PET_STATES } from './petState'
import { faceFor, overlayLook } from './overlayLook'

// R3, R13
describe('faceFor', () => {
  it('maps pet states to faces', () => {
    expect(faceFor('sleep')).toBe('closed')
    expect(faceFor('happy')).toBe('happy')
    expect(faceFor('angry')).toBe('angry')
    expect(faceFor('sad')).toBe('sad')
    for (const s of ['rest', 'held', 'dizzy', 'study', 'walk', 'idle'] as const) expect(faceFor(s)).toBe('idle')
  })
})

describe('overlayLook', () => {
  it('closed face shows closed eyes', () => {
    const look = overlayLook('closed', 'downLeft', 1, { held: false, blinking: false })
    expect(look.layers).toContain('eye-closed-1')
  })
  it('uses the idle body, or the hold body when held', () => {
    expect(overlayLook('idle', 'downLeft', 1, { held: false, blinking: false }).layers).toContain('base-idle-1')
    expect(overlayLook('idle', 'downLeft', 1, { held: true, blinking: false }).layers).toContain('base-hold-front-1')
  })
  it('blinking closes idle eyes but not angry eyes', () => {
    expect(overlayLook('idle', 'downLeft', 1, { held: false, blinking: true }).layers).toContain('eye-closed-1')
    expect(overlayLook('angry', 'downLeft', 1, { held: false, blinking: true }).layers).toContain('eye-angry-1')
  })
  it('uses the fixed mouths and no accessories', () => {
    expect(overlayLook('idle', 'downLeft', 2, { held: false, blinking: false }).layers).toEqual(['base-idle-2', 'eye-neutral-2', 'mouth-happy-2'])
    expect(overlayLook('angry', 'downLeft', 1, { held: false, blinking: false }).layers).toContain('mouth-neutral-1')
  })
  it('shows no face from behind and mirrors downRight', () => {
    const back = overlayLook('idle', 'upLeft', 1, { held: false, blinking: false })
    expect(back.layers.some((l) => l.startsWith('eye-') || l.startsWith('mouth-'))).toBe(false)
    expect(back.mirror).toBe(true)
    expect(overlayLook('idle', 'downRight', 1, { held: false, blinking: false }).mirror).toBe(true)
  })
  it('R3: every pet state has its eye part and body', () => {
    const eye: Record<string, string> = {
      idle: 'eye-neutral', walk: 'eye-neutral', study: 'eye-neutral', rest: 'eye-neutral', dizzy: 'eye-neutral', held: 'eye-neutral',
      happy: 'eye-happy', angry: 'eye-angry', sad: 'eye-cry', sleep: 'eye-closed',
    }
    for (const s of PET_STATES) {
      const { layers } = overlayLook(faceFor(s), 'downLeft', 1, { held: s === 'held', blinking: false })
      expect(layers, s).toContain(`${eye[s]}-1`)
      expect(layers, s).toContain(s === 'held' ? 'base-hold-front-1' : 'base-idle-1')
      expect(layers, s).not.toContain(s === 'held' ? 'base-idle-1' : 'base-hold-front-1')
    }
  })
  it('R3: dizzy gives the same layers as walk', () => {
    const o = { held: false, blinking: false }
    expect(overlayLook(faceFor('dizzy'), 'downLeft', 1, o)).toEqual(overlayLook(faceFor('walk'), 'downLeft', 1, o))
  })
  it('R3: held from behind uses base-hold-back and no face', () => {
    for (const f of ['upLeft', 'upRight'] as const) {
      const { layers } = overlayLook('idle', f, 1, { held: true, blinking: false })
      expect(layers).toEqual(['base-hold-back-1'])
    }
  })
  it('R3: both back facings have no eye or mouth for every state', () => {
    for (const s of PET_STATES) for (const f of ['upLeft', 'upRight'] as const) {
      const { layers } = overlayLook(faceFor(s), f, 1, { held: s === 'held', blinking: false })
      expect(layers.some((l) => l.startsWith('eye-') || l.startsWith('mouth-'))).toBe(false)
      expect(layers[0]).toBe(s === 'held' ? 'base-hold-back-1' : 'base-idle-1')
    }
  })
  it('R3: frame 2 puts -2 on every layer, frame 1 puts -1', () => {
    for (const s of PET_STATES) {
      const o = { held: s === 'held', blinking: false }
      expect(overlayLook(faceFor(s), 'downLeft', 2, o).layers.every((l) => l.endsWith('-2'))).toBe(true)
      expect(overlayLook(faceFor(s), 'downLeft', 1, o).layers.every((l) => l.endsWith('-1'))).toBe(true)
    }
  })
  it('R13: no gift or accessory layer, and no glow layer', () => {
    const allowed = /^(base-idle|base-hold-front|base-hold-back|eye-(neutral|happy|angry|cry|closed)|mouth-(happy|neutral|sad))-[12]$/
    for (const s of PET_STATES) for (const f of ['downLeft', 'downRight', 'upLeft', 'upRight'] as const) for (const b of [false, true]) {
      for (const l of overlayLook(faceFor(s), f, 1, { held: s === 'held', blinking: b }).layers) {
        expect(l).not.toContain('gift')
        expect(l).toMatch(allowed)
      }
    }
  })
  it('R3: mirror is true only for downRight and upLeft, and facing is kept', () => {
    const o = { held: false, blinking: false }
    const want = { downLeft: false, downRight: true, upLeft: true, upRight: false } as const
    for (const f of Object.keys(want) as (keyof typeof want)[]) {
      const look = overlayLook('idle', f, 1, o)
      expect(look.mirror).toBe(want[f])
      expect(look.facing).toBe(f)
    }
  })
  it('R3: closed face stays closed whether or not blinking, and from the front only', () => {
    for (const b of [false, true]) {
      expect(overlayLook('closed', 'downRight', 2, { held: false, blinking: b }).layers).toContain('eye-closed-2')
    }
  })
  it('R3: sad and happy faces use their eyes and mouths', () => {
    const o = { held: false, blinking: false }
    expect(overlayLook('sad', 'downLeft', 1, o).layers).toEqual(['base-idle-1', 'eye-cry-1', 'mouth-sad-1'])
    expect(overlayLook('happy', 'downLeft', 1, o).layers).toEqual(['base-idle-1', 'eye-happy-1', 'mouth-happy-1'])
    expect(overlayLook('angry', 'downLeft', 1, o).layers).toEqual(['base-idle-1', 'eye-angry-1', 'mouth-neutral-1'])
  })
  it('R3: happy blinks to closed eyes, sad does not', () => {
    expect(overlayLook('happy', 'downLeft', 1, { held: false, blinking: true }).layers).toContain('eye-closed-1')
    expect(overlayLook('sad', 'downLeft', 1, { held: false, blinking: true }).layers).toContain('eye-cry-1')
  })
  it('gives a look for every pet state', () => {
    for (const s of PET_STATES) expect(overlayLook(faceFor(s), 'downLeft', 1, { held: s === 'held', blinking: false }).layers.length).toBeGreaterThan(1)
  })
})
