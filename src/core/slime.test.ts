import fc from 'fast-check'
import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  ANGRY_AFTER_MS,
  becameAngry,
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

describe('becameAngry', () => {
  const moods = ['idle', 'happy', 'angry', 'sad', 'gifting'] as const
  it('fires only when the mood turns angry', () => {
    expect(becameAngry('happy', 'angry')).toBe(true)
    expect(becameAngry('idle', 'angry')).toBe(true)
    expect(becameAngry('angry', 'angry')).toBe(false)
    expect(becameAngry('angry', 'idle')).toBe(false)
  })
  it('never fires when the next mood is not angry', () => {
    fc.assert(fc.property(fc.constantFrom(...moods), fc.constantFrom(...moods), (a, b) => {
      expect(becameAngry(a, b)).toBe(b === 'angry' && a !== 'angry')
    }))
  })
})
