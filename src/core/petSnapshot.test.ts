import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { DEFAULT_SNAPSHOT, PET_STATES, parsePetSnapshot, snapshotsEqual } from './petSnapshot'
import type { PetSnapshot } from './petSnapshot'

const snapshotArb: fc.Arbitrary<PetSnapshot> = fc.record({
  state: fc.constantFrom(...PET_STATES),
  colour: fc.constantFrom('green', 'purple', 'pink'),
  outfit: fc.array(fc.stringMatching(/^[a-z0-9-]{1,20}$/), { maxLength: 12 }),
  mood: fc.constantFrom('low', 'ok', 'good' as const),
  gentle: fc.boolean(),
  jumpscareSeq: fc.nat(1000),
  bubble: fc.option(
    fc.record({ text: fc.string({ maxLength: 120 }), kind: fc.constantFrom('time', 'done' as const), id: fc.nat(1000) }),
    { nil: undefined },
  ),
})

describe('parsePetSnapshot', () => {
  it('accepts the default snapshot', () => {
    expect(parsePetSnapshot(DEFAULT_SNAPSHOT)).toEqual(DEFAULT_SNAPSHOT)
  })

  it('round-trips any valid snapshot', () => {
    fc.assert(
      fc.property(snapshotArb, (s) => {
        const parsed = parsePetSnapshot(JSON.parse(JSON.stringify(s)))
        return parsed !== null && snapshotsEqual(parsed, s)
      }),
    )
  })

  it('rejects bad input', () => {
    expect(parsePetSnapshot(null)).toBeNull()
    expect(parsePetSnapshot('walk')).toBeNull()
    expect(parsePetSnapshot({ ...DEFAULT_SNAPSHOT, state: 'fly' })).toBeNull()
    expect(parsePetSnapshot({ ...DEFAULT_SNAPSHOT, colour: '<script>' })).toBeNull()
    expect(parsePetSnapshot({ ...DEFAULT_SNAPSHOT, jumpscareSeq: -1 })).toBeNull()
    expect(parsePetSnapshot({ ...DEFAULT_SNAPSHOT, outfit: [1] })).toBeNull()
    expect(parsePetSnapshot({ ...DEFAULT_SNAPSHOT, bubble: { text: 'x'.repeat(500), kind: 'time', id: 1 } })).toBeNull()
  })

  it('drops unknown fields', () => {
    const parsed = parsePetSnapshot({ ...DEFAULT_SNAPSHOT, evil: 1 })
    expect(parsed).not.toBeNull()
    expect(parsed).not.toHaveProperty('evil')
  })
})

describe('snapshotsEqual', () => {
  it('detects any changed field', () => {
    expect(snapshotsEqual(DEFAULT_SNAPSHOT, { ...DEFAULT_SNAPSHOT })).toBe(true)
    expect(snapshotsEqual(DEFAULT_SNAPSHOT, { ...DEFAULT_SNAPSHOT, state: 'walk' })).toBe(false)
    expect(snapshotsEqual(DEFAULT_SNAPSHOT, { ...DEFAULT_SNAPSHOT, outfit: ['hat-1'] })).toBe(false)
    expect(
      snapshotsEqual(DEFAULT_SNAPSHOT, { ...DEFAULT_SNAPSHOT, bubble: { text: 'hi', kind: 'time', id: 1 } }),
    ).toBe(false)
  })
})
