import fc from 'fast-check'
import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  ANGRY_AFTER_MS,
  BLINK_WAIT_MAX_MS,
  BLINK_WAIT_MIN_MS,
  canBlink,
  nextBlinkDelay,
  STEPS,
  allSlimeParts,
  WALK_STEPS,
  WALK_WAIT_MAX_MS,
  WALK_WAIT_MIN_MS,
  IDLE_HAPPY_CHANCE,
  facingFor,
  pickIdleMouth,
  nextWalkDelay,
  planWalk,
  slimeLayers,
  slimeMood,
  toggleWorn,
  trackDistraction,
  walkable,
} from './slime'
import type { Facing, Frame, Mood, SlimeVariant } from './slime'

const v: SlimeVariant = { idleMouth: 'happy', angryMouth: 'sad' }
const MOODS: Mood[] = ['idle', 'happy', 'angry', 'sad', 'gifting']
const FACINGS: Facing[] = ['downLeft', 'downRight', 'upRight', 'upLeft']

describe('slimeLayers', () => {
  it('builds each mood from the listed parts', () => {
    expect(slimeLayers('happy', 'downLeft', 1, v).layers).toEqual(['base-idle-1', 'eye-happy-1', 'mouth-happy-1'])
    expect(slimeLayers('idle', 'downLeft', 1, { ...v, idleMouth: 'neutral' }).layers).toEqual(['base-idle-1', 'eye-neutral-1', 'mouth-neutral-1'])
    expect(slimeLayers('angry', 'downLeft', 2, v).layers).toEqual(['base-idle-2', 'eye-angry-2', 'mouth-sad-2'])
    expect(slimeLayers('sad', 'downLeft', 1, v).layers).toEqual(['base-idle-1', 'eye-cry-1', 'mouth-sad-1'])
    expect(slimeLayers('gifting', 'downLeft', 1, v).layers).toEqual(['base-hold-front-1', 'eye-happy-1', 'mouth-happy-1', 'gift-1'])
  })
  it('mirrors for right-down and left-up, and hides the face from behind', () => {
    expect(slimeLayers('idle', 'downLeft', 1, v)).toMatchObject({ mirror: false })
    expect(slimeLayers('idle', 'downRight', 1, v)).toMatchObject({ mirror: true, layers: ['base-idle-1', 'eye-neutral-1', 'mouth-happy-1'] })
    expect(slimeLayers('idle', 'upRight', 1, v)).toEqual({ mirror: false, facing: 'upRight', layers: ['base-idle-1'] })
    expect(slimeLayers('idle', 'upLeft', 1, v)).toEqual({ mirror: true, facing: 'upLeft', layers: ['base-idle-1'] })
  })
  it('uses hold front and hold back for the hold body', () => {
    expect(slimeLayers('idle', 'downRight', 1, v, [], true).layers[0]).toBe('base-hold-front-1')
    expect(slimeLayers('idle', 'upRight', 1, v, [], true).layers).toEqual(['base-hold-back-1'])
    expect(slimeLayers('idle', 'upLeft', 2, v, [], true)).toMatchObject({ mirror: true, layers: ['base-hold-back-2'] })
  })
  it('always gifts facing down-left, towards the player', () => {
    for (const f of FACINGS) expect(slimeLayers('gifting', f, 1, v)).toMatchObject({ facing: 'downLeft', mirror: false })
  })
  it('puts accessories over the slime, drops the moustache from behind, and puts the back camera under the body', () => {
    const worn = ['camera', 'moustache', 'hat']
    expect(slimeLayers('idle', 'downLeft', 1, v, worn).layers).toEqual(['base-idle-1', 'eye-neutral-1', 'mouth-happy-1', 'camera-1', 'moustache-1', 'hat-1'])
    expect(slimeLayers('idle', 'upRight', 2, v, worn).layers).toEqual(['camera-back-2', 'base-idle-2', 'hat-2'])
  })
  it('every layer uses the same frame number, and every part file exists', () => {
    fc.assert(
      fc.property(fc.constantFrom(...MOODS), fc.constantFrom(...FACINGS), fc.constantFrom<Frame>(1, 2), fc.subarray(['hat', 'camera', 'moustache', 'headphones']), fc.boolean(), (m, f, n, worn, hold) => {
        for (const l of slimeLayers(m, f, n, v, worn, hold).layers) expect(l.endsWith(`-${n}`), l).toBe(true)
      }),
    )
    for (const p of allSlimeParts()) expect(existsSync(new URL(`../assets/slime/${p}.png`, import.meta.url)), p).toBe(true)
  })
})

describe('blinking', () => {
  it('waits 3 to 6 seconds between blinks, whatever the dice give', () => {
    expect(nextBlinkDelay(() => 0)).toBe(BLINK_WAIT_MIN_MS)
    expect(nextBlinkDelay(() => 0.999999)).toBeLessThan(BLINK_WAIT_MAX_MS)
    for (const r of [NaN, -1, 2, Infinity]) {
      const d = nextBlinkDelay(() => r)
      expect(d >= BLINK_WAIT_MIN_MS && d < BLINK_WAIT_MAX_MS, String(r)).toBe(true)
    }
    fc.assert(fc.property(fc.double({ min: 0, max: 1 }), (r) => {
      const d = nextBlinkDelay(() => r)
      expect(d >= BLINK_WAIT_MIN_MS && d < BLINK_WAIT_MAX_MS).toBe(true)
    }))
  })
  it('only idle and happy can blink', () => {
    expect(MOODS.filter(canBlink)).toEqual(['idle', 'happy'])
  })
  it('swaps the open eyes for closed eyes in idle and happy', () => {
    for (const n of [1, 2] as Frame[]) {
      for (const m of ['idle', 'happy'] as Mood[]) {
        const open = slimeLayers(m, 'downLeft', n, v).layers
        const shut = slimeLayers(m, 'downLeft', n, v, [], false, true).layers
        expect(shut).toEqual(open.map((l) => (l.startsWith('eye-') ? `eye-closed-${n}` : l)))
        expect(shut).toContain(`eye-closed-${n}`)
      }
    }
  })
  it('never closes the eyes in angry, sad or gifting', () => {
    for (const m of ['angry', 'sad', 'gifting'] as Mood[])
      for (const f of FACINGS) expect(slimeLayers(m, f, 1, v, [], false, true)).toEqual(slimeLayers(m, f, 1, v))
  })
  it('shows no eyes from behind, blinking or not', () => {
    for (const f of ['upRight', 'upLeft'] as Facing[]) {
      const shut = slimeLayers('idle', f, 1, v, [], false, true)
      expect(shut).toEqual(slimeLayers('idle', f, 1, v))
      expect(shut.layers.some((l) => l.startsWith('eye-'))).toBe(false)
    }
  })
  it('blinking changes at most the eye layer and keeps the frame number', () => {
    fc.assert(
      fc.property(fc.constantFrom(...MOODS), fc.constantFrom(...FACINGS), fc.constantFrom<Frame>(1, 2), fc.subarray(['hat', 'camera', 'moustache', 'headphone']), fc.boolean(), (m, f, n, worn, hold) => {
        const a = slimeLayers(m, f, n, v, worn, hold, false)
        const b = slimeLayers(m, f, n, v, worn, hold, true)
        expect(b.layers).toHaveLength(a.layers.length)
        b.layers.forEach((l, i) => {
          expect(l.endsWith(`-${n}`)).toBe(true)
          if (l !== a.layers[i]) expect(a.layers[i].startsWith('eye-') && l === `eye-closed-${n}`).toBe(true)
        })
        expect({ ...b, layers: 0 }).toEqual({ ...a, layers: 0 })
      }),
    )
  })
  it('lists both closed-eye frames as parts', () => {
    expect(allSlimeParts()).toEqual(expect.arrayContaining(['eye-closed-1', 'eye-closed-2']))
  })
})

describe('pickIdleMouth', () => {
  it('smiles most of the time', () => {
    expect(IDLE_HAPPY_CHANCE).toBeGreaterThan(0.5)
    expect(pickIdleMouth(() => 0)).toBe('happy')
    expect(pickIdleMouth(() => IDLE_HAPPY_CHANCE - 0.01)).toBe('happy')
    expect(pickIdleMouth(() => IDLE_HAPPY_CHANCE)).toBe('neutral')
    const picks = Array.from({ length: 100 }, (_, i) => pickIdleMouth(() => i / 100))
    expect(picks.filter((m) => m === 'happy').length).toBe(75)
  })
})

describe('toggleWorn', () => {
  it('keeps one accessory per slot', () => {
    expect(toggleWorn(['hat', 'camera'], 'bow').sort()).toEqual(['bow', 'camera'])
    expect(toggleWorn(['hat'], 'hat')).toEqual([])
    expect(toggleWorn(['hat'], 'unknown')).toEqual(['hat'])
  })
})

describe('walking', () => {
  it('maps grid steps to facings', () => {
    expect(facingFor(0, 1)).toBe('downLeft')
    expect(facingFor(1, 0)).toBe('downRight')
    expect(facingFor(0, -1)).toBe('upRight')
    expect(facingFor(-1, 0)).toBe('upLeft')
    expect(facingFor(1, 1)).toBeNull()
  })
  it('waits a random 1 to 2 minutes between walks', () => {
    expect(nextWalkDelay(() => 0)).toBe(WALK_WAIT_MIN_MS)
    expect(nextWalkDelay(() => 0.999999)).toBeLessThan(WALK_WAIT_MAX_MS)
    fc.assert(fc.property(fc.double({ min: 0, max: 1, noNaN: true }), (r) => {
      const d = nextWalkDelay(() => r)
      expect(d >= WALK_WAIT_MIN_MS && d <= WALK_WAIT_MAX_MS).toBe(true)
    }))
  })
  it('plans a 4-tile wander that never steps onto furniture or out of the room', () => {
    const placed = [{ id: 'double-bed', x: 2, y: 2, rot: 0 as const }, { id: 'rug-sage', x: 5, y: 5, rot: 0 as const }]
    expect(walkable(placed, [5, 5])).toBe(true) // rugs are fine
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 7 }), fc.integer({ min: 0, max: 7 }), fc.array(fc.double({ min: 0, max: 0.999999 }), { minLength: 1, maxLength: 8 }), (x, y, rs) => {
        if (!walkable(placed, [x, y])) return
        let i = 0
        const path = planWalk(placed, [x, y], () => rs[i++ % rs.length])
        expect(path.length).toBeLessThanOrEqual(WALK_STEPS)
        let [cx, cy] = [x, y]
        for (const f of path) {
          cx += STEPS[f][0]
          cy += STEPS[f][1]
          expect(walkable(placed, [cx, cy])).toBe(true)
        }
      }),
    )
  })
  it('takes all 4 steps in open floor, turning rather than going straight when the dice say so', () => {
    const rolls = [0, 0.9, 0, 0.9]
    let i = 0
    const path = planWalk([], [4, 4], () => rolls[i++])
    expect(path).toHaveLength(4)
    expect(new Set(path).size).toBeGreaterThan(1)
  })
})

describe('mood', () => {
  it('counts distraction only while studying, and focus resets it', () => {
    expect(trackDistraction(1000, true, 'away', 500)).toBe(1500)
    expect(trackDistraction(1000, true, null, 500)).toBe(1000)
    expect(trackDistraction(1000, true, 'focused', 500)).toBe(0)
    expect(trackDistraction(1000, false, 'away', 500)).toBe(0)
  })
  it('picks reactions first, then anger, then happy while focused', () => {
    const base = { reaction: null, studying: true, focus: 'focused' as const, distractedMs: 0 }
    expect(slimeMood(base)).toBe('happy')
    expect(slimeMood({ ...base, focus: 'away', distractedMs: ANGRY_AFTER_MS })).toBe('angry')
    expect(slimeMood({ ...base, reaction: 'gifting' })).toBe('gifting')
    expect(slimeMood({ ...base, studying: false })).toBe('idle')
  })
})
