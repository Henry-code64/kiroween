import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import {
  AWAY_POSE_SCORE,
  CONFIDENCE_THRESHOLD,
  FOCUS_STATES,
  FRAMES_TO_SWITCH,
  initFocusTracker,
  labelToFocus,
  readFrame,
  stepFocus,
} from './focus'
import type { FocusState, FocusTracker } from './focus'
import metadata from '../../public/models/focus/metadata.json'

const seen = 0.9 // a clear pose score

describe('labelToFocus', () => {
  it('maps every model label, including ones with stray spaces', () => {
    for (const label of metadata.labels) expect(labelToFocus(label)).not.toBeNull()
    expect(labelToFocus('thinking ')).toBe('focused')
    expect(labelToFocus('distracted')).toBe('looking away')
  })
  it('ignores unknown labels', () => {
    expect(labelToFocus('dancing')).toBeNull()
  })
})

describe('readFrame', () => {
  it('reads "away" when no pose or a weak pose is found', () => {
    expect(readFrame([{ className: 'study 1', probability: 1 }], null)).toBe('away')
    expect(readFrame([{ className: 'study 1', probability: 1 }], AWAY_POSE_SCORE - 0.01)).toBe('away')
  })
  it('uses the most likely class when it is confident', () => {
    const preds = [
      { className: 'study 1', probability: 0.1 },
      { className: 'distracted', probability: 0.85 },
    ]
    expect(readFrame(preds, seen)).toBe('looking away')
  })
  it('adds up the study labels, so spread-out confidence still reads as focused', () => {
    const preds = [
      { className: 'study 1', probability: 0.35 },
      { className: 'thinking ', probability: 0.3 },
      { className: 'study left hand', probability: 0.2 },
      { className: 'distracted', probability: 0.15 },
    ]
    expect(readFrame(preds, seen)).toBe('focused')
  })
  it('ignores an unsure frame', () => {
    expect(readFrame([{ className: 'study 1', probability: CONFIDENCE_THRESHOLD - 0.01 }], seen)).toBeNull()
    expect(readFrame([], seen)).toBeNull()
  })
})

describe('stepFocus', () => {
  it('switches only after FRAMES_TO_SWITCH readings in a row', () => {
    let t = initFocusTracker()
    for (let i = 1; i < FRAMES_TO_SWITCH; i++) {
      t = stepFocus(t, 'focused')
      expect(t.state).toBeNull()
    }
    t = stepFocus(t, 'focused')
    expect(t.state).toBe('focused')
  })
  it('restarts the count when the reading changes', () => {
    let t = stepFocus(initFocusTracker(), 'away')
    t = stepFocus(t, 'focused')
    expect(t.candidate).toBe('focused')
    expect(t.streak).toBe(1)
  })
})

const reading = fc.option(fc.constantFrom<FocusState>(...FOCUS_STATES), { nil: null })

describe('focus tracker properties', () => {
  it('null readings never change the tracker', () => {
    fc.assert(
      fc.property(fc.array(reading), (readings) => {
        const t = readings.reduce<FocusTracker>(stepFocus, initFocusTracker())
        expect(stepFocus(t, null)).toBe(t)
      }),
    )
  })
  it('the shown state only changes after a run of identical readings', () => {
    fc.assert(
      fc.property(fc.array(reading, { maxLength: 60 }), (readings) => {
        let t = initFocusTracker()
        const used: FocusState[] = []
        for (const r of readings) {
          const next = stepFocus(t, r)
          if (r !== null) used.push(r)
          if (next.state !== t.state) {
            const tail = used.slice(-FRAMES_TO_SWITCH)
            expect(tail).toHaveLength(FRAMES_TO_SWITCH)
            expect(tail.every((x) => x === next.state)).toBe(true)
          }
          t = next
        }
      }),
    )
  })
  it('readFrame always returns a known state or null', () => {
    fc.assert(
      fc.property(
        fc.array(fc.record({ className: fc.constantFrom(...metadata.labels, 'other'), probability: fc.double() })),
        fc.option(fc.double(), { nil: null }),
        (preds, score) => {
          const r = readFrame(preds, score)
          expect(r === null || (FOCUS_STATES as readonly string[]).includes(r)).toBe(true)
        },
      ),
    )
  })
})
