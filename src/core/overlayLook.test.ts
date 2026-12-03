import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import accessories from '../data/accessories.json'
import { faceFor, overlayLook } from './overlayLook'
import type { FaceKind } from './overlayLook'
import { PET_STATES } from './petState'
import type { PetState } from './petState'
import type { Facing, Frame } from './slime'

// R3 (face mapping) and R13 (no gift, no accessories, no glow layers on the desktop pet).

const FACINGS: Facing[] = ['downLeft', 'downRight', 'upLeft', 'upRight']

const EYE: Record<PetState, string> = {
  idle: 'eye-neutral',
  walk: 'eye-neutral',
  study: 'eye-neutral',
  rest: 'eye-neutral',
  dizzy: 'eye-neutral',
  held: 'eye-neutral',
  happy: 'eye-happy',
  angry: 'eye-angry',
  sad: 'eye-cry',
  sleep: 'eye-closed',
}

const lookOf = (state: PetState, facing: Facing = 'downLeft', frame: Frame = 1) =>
  overlayLook(faceFor(state), facing, frame, { held: state === 'held', blinking: false })

describe('R3 faceFor', () => {
  it('maps every state to the face in the spec', () => {
    const expected: Record<PetState, FaceKind> = {
      idle: 'idle', walk: 'idle', study: 'idle', rest: 'idle', dizzy: 'idle', held: 'idle',
      happy: 'happy', angry: 'angry', sad: 'sad', sleep: 'closed',
    }
    for (const s of PET_STATES) expect(faceFor(s), s).toBe(expected[s])
  })
})

describe('R3 overlayLook per state', () => {
  for (const state of PET_STATES) {
    it(`${state}: eye layer and body`, () => {
      const { layers } = lookOf(state)
      expect(layers).toContain(`${EYE[state]}-1`)
      expect(layers).toContain(state === 'held' ? 'base-hold-front-1' : 'base-idle-1')
      if (state !== 'held') expect(layers.some((l) => l.startsWith('base-hold'))).toBe(false)
      expect(layers.filter((l) => l.startsWith('eye-'))).toHaveLength(1)
      expect(layers.filter((l) => l.startsWith('mouth-'))).toHaveLength(1)
    })
  }

  it('each state has exactly one eye layer from the R3 list', () => {
    const allowed = ['eye-neutral-1', 'eye-happy-1', 'eye-angry-1', 'eye-cry-1', 'eye-closed-1']
    for (const s of PET_STATES) {
      const eyes = lookOf(s).layers.filter((l) => l.startsWith('eye-'))
      expect(allowed).toContain(eyes[0])
    }
  })

  it('draws the body first, then eyes, then mouth', () => {
    const { layers } = lookOf('idle')
    expect(layers.map((l) => l.split('-')[0])).toEqual(['base', 'eye', 'mouth'])
  })

  it('uses the fixed mouths: happy when idle, neutral when angry', () => {
    expect(lookOf('idle').layers).toContain('mouth-happy-1')
    expect(lookOf('angry').layers).toContain('mouth-neutral-1')
    expect(lookOf('sad').layers).toContain('mouth-sad-1')
  })

  it('dizzy gives the same layers as walk', () => {
    for (const f of FACINGS) {
      expect(lookOf('dizzy', f)).toEqual(lookOf('walk', f))
    }
  })

  it('sleep stays closed-eyed even when not blinking, and with blinking true', () => {
    for (const blinking of [false, true]) {
      expect(overlayLook('closed', 'downLeft', 1, { held: false, blinking }).layers).toContain('eye-closed-1')
    }
  })

  it('blinking closes the eyes on idle and happy faces only', () => {
    const b = (face: FaceKind) => overlayLook(face, 'downLeft', 1, { held: false, blinking: true }).layers
    expect(b('idle')).toContain('eye-closed-1')
    expect(b('happy')).toContain('eye-closed-1')
    expect(b('angry')).toContain('eye-angry-1')
    expect(b('sad')).toContain('eye-cry-1')
  })

  it('held stays held when blinking', () => {
    const l = overlayLook('idle', 'downLeft', 1, { held: true, blinking: true }).layers
    expect(l).toContain('base-hold-front-1')
    expect(l).toContain('eye-closed-1')
  })
})

describe('R3 back view', () => {
  for (const facing of ['upLeft', 'upRight'] as const) {
    for (const state of PET_STATES) {
      it(`${state} facing ${facing} shows no face`, () => {
        const { layers } = lookOf(state, facing)
        expect(layers.some((l) => l.startsWith('eye-') || l.startsWith('mouth-'))).toBe(false)
        expect(layers).toContain(state === 'held' ? 'base-hold-back-1' : 'base-idle-1')
      })
    }
  }

  it('back view of a closed face still has no eyes', () => {
    const { layers } = overlayLook('closed', 'upLeft', 1, { held: false, blinking: false })
    expect(layers).toEqual(['base-idle-1'])
  })

  it('front held never uses the back body and back held never the front body', () => {
    expect(lookOf('held', 'downRight').layers).not.toContain('base-hold-back-1')
    expect(lookOf('held', 'upRight').layers).not.toContain('base-hold-front-1')
  })
})

describe('R3 frames', () => {
  it('frame 2 gives -2 on every layer and no -1', () => {
    for (const s of PET_STATES) {
      for (const f of FACINGS) {
        const { layers } = lookOf(s, f, 2)
        expect(layers.length).toBeGreaterThan(0)
        for (const l of layers) {
          expect(l.endsWith('-2'), `${s} ${f} ${l}`).toBe(true)
        }
      }
    }
  })

  it('frame 1 gives -1 on every layer', () => {
    for (const s of PET_STATES) for (const l of lookOf(s, 'downLeft', 1).layers) expect(l.endsWith('-1')).toBe(true)
  })

  it('frame changes only the suffix', () => {
    for (const s of PET_STATES) {
      const a = lookOf(s, 'downLeft', 1).layers.map((l) => l.replace(/-1$/, ''))
      const b = lookOf(s, 'downLeft', 2).layers.map((l) => l.replace(/-2$/, ''))
      expect(b).toEqual(a)
    }
  })
})

describe('R13 no gift or accessory layers', () => {
  const accessoryParts = Object.values(accessories).flatMap((d: { art: string; backArt?: string }) => [d.art, ...(d.backArt ? [d.backArt] : [])])

  it('has no layer containing gift or an accessory part, for all states, facings, frames, blinking', () => {
    for (const s of PET_STATES) {
      for (const f of FACINGS) {
        for (const frame of [1, 2] as Frame[]) {
          for (const blinking of [false, true]) {
            const { layers } = overlayLook(faceFor(s), f, frame, { held: s === 'held', blinking })
            for (const l of layers) {
              expect(l).not.toContain('gift')
              for (const part of accessoryParts) expect(l, `${l} vs ${part}`).not.toContain(part)
              expect(/^(base|eye|mouth)-/.test(l), l).toBe(true)
            }
          }
        }
      }
    }
  })
})

describe('R3 mirror', () => {
  it('is true for downRight and upLeft only', () => {
    const m = (f: Facing) => lookOf('idle', f).mirror
    expect(m('downRight')).toBe(true)
    expect(m('upLeft')).toBe(true)
    expect(m('downLeft')).toBe(false)
    expect(m('upRight')).toBe(false)
  })

  it('keeps the facing it was given', () => {
    for (const f of FACINGS) expect(lookOf('happy', f).facing).toBe(f)
  })
})

describe('R3 properties', () => {
  const state = fc.constantFrom(...PET_STATES)
  const facing = fc.constantFrom(...FACINGS)
  const frame = fc.constantFrom<Frame>(1, 2)

  it('is deterministic, never empty, and layers carry the requested frame', () => {
    fc.assert(
      fc.property(state, facing, frame, fc.boolean(), (s, f, fr, blinking) => {
        const a = overlayLook(faceFor(s), f, fr, { held: s === 'held', blinking })
        const b = overlayLook(faceFor(s), f, fr, { held: s === 'held', blinking })
        expect(a).toEqual(b)
        expect(a.layers.length).toBeGreaterThan(0)
        expect(a.layers.every((l) => l.endsWith(`-${fr}`))).toBe(true)
        expect(a.layers.some((l) => l.includes('gift'))).toBe(false)
      }),
    )
  })

  it('up facings never have a face; down facings always do', () => {
    fc.assert(
      fc.property(state, facing, fc.boolean(), (s, f, blinking) => {
        const { layers } = overlayLook(faceFor(s), f, 1, { held: s === 'held', blinking })
        const hasFace = layers.some((l) => l.startsWith('eye-')) && layers.some((l) => l.startsWith('mouth-'))
        expect(hasFace).toBe(f === 'downLeft' || f === 'downRight')
      }),
    )
  })
})
