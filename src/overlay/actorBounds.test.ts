import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { logicalSize, roomRect, SLIME_SIZE } from '../core/overlayLayout'
import type { WorkSize } from '../core/overlayLayout'
import type { Rect } from '../core/roam'
import { SlimeActor } from './actor'

// R8: the slime stays on screen and out of the miniature unless it is on a room trip.

const EPS = 1e-6
const NOW = 1000

/** Strict overlap: touching edges do not count. */
function overlapsBy(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w - EPS && a.x + a.w > b.x + EPS && a.y < b.y + b.h - EPS && a.y + a.h > b.y + EPS
}

function insideCanvas(box: Rect, work: WorkSize): boolean {
  const l = logicalSize(work)
  return box.x >= -EPS && box.y >= -EPS && box.x + box.w <= l.w + EPS && box.y + box.h <= l.h + EPS
}

const noop = () => {}

describe('R8 actor stays on screen and out of the miniature', () => {
  it('property: any work area, seed and state keeps the box on screen and out of the room', () => {
    const states = fc.constantFrom('idle', 'walk', 'study', 'angry') as fc.Arbitrary<'idle' | 'walk' | 'study' | 'angry'>
    fc.assert(
      fc.property(
        fc.integer({ min: 800, max: 5000 }),
        fc.integer({ min: 500, max: 3000 }),
        fc.integer({ min: 0, max: 2 ** 31 - 1 }),
        states,
        fc.boolean(),
        fc.array(fc.double({ min: 0, max: 0.1, noNaN: true }), { minLength: 300, maxLength: 300 }),
        (w, h, seed, state, roam, dts) => {
          const work: WorkSize = { w, h }
          const a = new SlimeActor(work, seed, noop)
          a.view.roamWhileStudying = roam
          a.setView(state)
          const room = roomRect(work)
          for (let i = 0; i < dts.length; i++) {
            a.update(dts[i], NOW + i * 33)
            if (a.trip.phase !== 'outside') continue
            const box = a.box()
            if (!box) return false
            if (!insideCanvas(box, work)) return false
            if (overlapsBy(box, room)) return false
          }
          return true
        },
      ),
      { numRuns: 50 },
    )
  })

  it('a new actor starts on screen and out of the miniature for the smallest and largest work areas', () => {
    for (const work of [{ w: 800, h: 500 }, { w: 5000, h: 3000 }]) {
      const a = new SlimeActor(work, 1, noop)
      const box = a.box()
      expect(box).not.toBeNull()
      expect(insideCanvas(box as Rect, work)).toBe(true)
      expect(overlapsBy(box as Rect, roomRect(work))).toBe(false)
    }
  })

  it('dragging to each of the four corners keeps the box on screen', () => {
    const work: WorkSize = { w: 1280, h: 800 }
    const l = logicalSize(work)
    const corners = [
      { x: -500, y: -500 },
      { x: l.w + 500, y: -500 },
      { x: -500, y: l.h + 500 },
      { x: l.w + 500, y: l.h + 500 },
    ]
    for (const c of corners) {
      const a = new SlimeActor(work, 3, noop)
      expect(a.grab({ x: a.pos.x + 5, y: a.pos.y + 5 })).toBe(true)
      a.dragTo(c)
      const box = a.box() as Rect
      expect(insideCanvas(box, work)).toBe(true)
    }
  })

  it('dragging to the corners with bad numbers keeps the box on screen', () => {
    const work: WorkSize = { w: 1280, h: 800 }
    for (const c of [{ x: NaN, y: NaN }, { x: Infinity, y: -Infinity }]) {
      const a = new SlimeActor(work, 3, noop)
      a.grab({ x: a.pos.x + 5, y: a.pos.y + 5 })
      a.dragTo(c)
      expect(insideCanvas(a.box() as Rect, work)).toBe(true)
    }
  })

  it('after a drop above the miniature the slime lands out of it and on screen', () => {
    const work: WorkSize = { w: 1280, h: 800 }
    const room = roomRect(work)
    // top-left of the box, above the room and over three different columns of it
    const drops = [room.x, room.x + room.w / 2, room.x + room.w - SLIME_SIZE.w]
    for (const x of drops) {
      for (const reduced of [false, true]) {
        const a = new SlimeActor(work, 5, noop)
        a.reducedMotion = reduced
        a.grab({ x: a.pos.x, y: a.pos.y })
        a.dragTo({ x, y: room.y - SLIME_SIZE.h - 40 })
        a.drop()
        for (let i = 0; i < 2000; i++) a.update(0.033, NOW + i * 33)
        const box = a.box() as Rect
        expect(insideCanvas(box, work)).toBe(true)
        expect(overlapsBy(box, room)).toBe(false)
      }
    }
  })

  it('a drop from each of the four corners ends on screen', () => {
    const work: WorkSize = { w: 1280, h: 800 }
    const l = logicalSize(work)
    const room = roomRect(work)
    const corners = [
      { x: -500, y: -500 },
      { x: l.w + 500, y: -500 },
      { x: -500, y: l.h + 500 },
    ]
    for (const c of corners) {
      const a = new SlimeActor(work, 9, noop)
      a.grab({ x: a.pos.x, y: a.pos.y })
      a.dragTo(c)
      a.drop()
      for (let i = 0; i < 2000; i++) a.update(0.033, NOW + i * 33)
      const box = a.box() as Rect
      expect(insideCanvas(box, work)).toBe(true)
      expect(overlapsBy(box, room)).toBe(false)
    }
  })
})
