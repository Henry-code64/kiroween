import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { litEyes, placeEyes, EYE_MARGIN } from './darkEyes'

const seq = (vals: number[]) => {
  let i = 0
  return () => vals[i++ % vals.length]
}

describe('placeEyes', () => {
  it('returns the requested count', () => {
    expect(placeEyes(3, 800, 600, [], seq([0.5, 0.5]))).toHaveLength(3)
  })

  it('skips spots inside an avoid rect', () => {
    const avoid = [{ x: 0, y: 0, w: 400, h: 600 }]
    // first try lands in the rect (x=0.1*..), second outside
    const eyes = placeEyes(1, 800, 600, avoid, seq([0.1, 0.5, 0.9, 0.5]))
    expect(eyes[0].x).toBeGreaterThanOrEqual(400)
  })

  it('stays at least 40px from the edges and outside avoid rects', () => {
    fc.assert(
      fc.property(fc.array(fc.double({ min: 0, max: 0.999999, noNaN: true }), { minLength: 2, maxLength: 20 }), (vals) => {
        const avoid = [{ x: 300, y: 200, w: 200, h: 200 }]
        const eyes = placeEyes(3, 800, 600, avoid, seq(vals))
        for (const e of eyes) {
          expect(e.x).toBeGreaterThanOrEqual(EYE_MARGIN)
          expect(e.y).toBeGreaterThanOrEqual(EYE_MARGIN)
          expect(e.x).toBeLessThanOrEqual(800 - EYE_MARGIN)
          expect(e.y).toBeLessThanOrEqual(600 - EYE_MARGIN)
          const inside = e.x >= 300 && e.x <= 500 && e.y >= 200 && e.y <= 400
          expect(inside).toBe(false)
        }
      }),
    )
  })

  it('terminates when avoid covers everything', () => {
    const eyes = placeEyes(2, 800, 600, [{ x: 0, y: 0, w: 800, h: 600 }], () => 0.5)
    expect(eyes.length).toBeLessThanOrEqual(2)
  })
})

describe('litEyes', () => {
  const eyes = [
    { x: 100, y: 100 },
    { x: 400, y: 400 },
    { x: 150, y: 100 },
  ]
  it('returns indexes inside the circle', () => {
    expect(litEyes(eyes, { x: 100, y: 100 }, 60)).toEqual([0, 2])
  })
  it('includes the boundary', () => {
    expect(litEyes(eyes, { x: 100, y: 100 }, 50)).toEqual([0, 2])
  })
  it('returns none when far', () => {
    expect(litEyes(eyes, { x: 700, y: 10 }, 60)).toEqual([])
  })
})
