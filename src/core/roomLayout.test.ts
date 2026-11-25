import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { ROOM_SIZE } from './room'
import { ROOM_VIEW, TILE_W, roomDrawList, toGrid, toScreen } from './roomLayout'
import { defaultSave } from './save'

describe('projection', () => {
  it('toGrid undoes toScreen on the floor', () => {
    fc.assert(
      fc.property(fc.double({ min: -2, max: 10, noNaN: true }), fc.double({ min: -2, max: 10, noNaN: true }), (gx, gy) => {
        const [x, y] = toGrid(...toScreen(gx, gy))
        expect(x).toBeCloseTo(gx, 9)
        expect(y).toBeCloseTo(gy, 9)
      }),
    )
  })
  it('fits the floor in the view', () => {
    expect(toScreen(0, ROOM_SIZE)[0]).toBeGreaterThanOrEqual(0)
    expect(toScreen(ROOM_SIZE, 0)[0]).toBeLessThanOrEqual(ROOM_VIEW.w)
    expect(toScreen(ROOM_SIZE, ROOM_SIZE)[1] + 10).toBeLessThanOrEqual(ROOM_VIEW.h)
    expect(TILE_W * ROOM_SIZE).toBeLessThanOrEqual(ROOM_VIEW.w)
  })
})

describe('roomDrawList', () => {
  const ops = roomDrawList(defaultSave())
  it('places sprites on whole pixels inside the view', () => {
    for (const o of ops) {
      expect(Number.isInteger(o.x) && Number.isInteger(o.y)).toBe(true)
      expect(o.x).toBeGreaterThanOrEqual(0)
      expect(o.y).toBeGreaterThanOrEqual(0)
      expect(o.x + o.w).toBeLessThanOrEqual(ROOM_VIEW.w)
      expect(o.y + o.h).toBeLessThanOrEqual(ROOM_VIEW.h)
    }
  })
  it('draws rugs first, then shadows, then objects, and tags placed items', () => {
    expect(ops[0].sprite).toBe('woven_rug_1_sage_se')
    const firstObject = ops.findIndex((o) => o.layer === 2)
    expect(ops.slice(0, firstObject).some((o) => o.sprite.endsWith('_shadow'))).toBe(true)
    expect([...new Set(ops.filter((o) => o.itemId).map((o) => o.itemId))].sort()).toEqual(['armchair', 'floor-lamp', 'potted-fern', 'rug-sage'])
  })
  it('draws an add-on after the table it stands on, lifted to the table top', () => {
    const s = { placedItems: [{ id: 'writing-desk', x: 3, y: 3, rot: 0 as const }, { id: 'table-lamp', x: 3, y: 3, rot: 0 as const }] }
    const list = roomDrawList(s)
    const order = list.map((o) => o.itemId)
    expect(order.indexOf('table-lamp')).toBeGreaterThan(order.indexOf('writing-desk'))
    const onFloor = roomDrawList({ placedItems: [] })
    expect(onFloor).toEqual([])
  })
})
