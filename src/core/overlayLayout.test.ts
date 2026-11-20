import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { doorFeet, doorOutsideFeet, feetToPos, logicalSize, PIXEL_SCALE, restFeet, ROOM_ART, ROOM_MARGIN, ROOM_SCALE, roomBoxCss, roomRect, screenCentre, SLIME_SIZE, studySpot } from './overlayLayout'
import { overlaps } from './roam'

const workArb = fc.record({ w: fc.integer({ min: 800, max: 5000 }), h: fc.integer({ min: 500, max: 3000 }) })

describe('overlay layout', () => {
  it('docks the room miniature 16px from the bottom-right corner', () => {
    const b = roomBoxCss({ w: 1710, h: 986 })
    expect(b.x + b.w).toBe(1710 - ROOM_MARGIN)
    expect(b.y + b.h).toBe(986 - ROOM_MARGIN)
    expect(b.w).toBe(ROOM_ART.w * ROOM_SCALE)
  })

  it('uses half the slime pixel scale for the room', () => {
    expect(PIXEL_SCALE / ROOM_SCALE).toBe(2)
    expect(logicalSize({ w: 1711, h: 987 })).toEqual({ w: 856, h: 494 })
  })

  it('keeps every spot inside the work area and outside the room (except the doorway and rest spot)', () => {
    fc.assert(
      fc.property(workArb, (work) => {
        const l = logicalSize(work)
        const room = roomRect(work)
        const study = studySpot(work)
        const centre = screenCentre(work)
        const out = feetToPos(doorOutsideFeet(work))
        const boxOk = (p: { x: number; y: number }) => p.x >= 0 && p.y >= 0 && p.x + SLIME_SIZE.w <= l.w && p.y + SLIME_SIZE.h <= l.h
        const free = (p: { x: number; y: number }) => !overlaps({ ...p, ...SLIME_SIZE }, room)
        const door = doorFeet(work)
        const rest = restFeet(work)
        const inRoom = (p: { x: number; y: number }) => p.x > room.x && p.x < room.x + room.w && p.y > room.y && p.y <= room.y + room.h
        return boxOk(study) && free(study) && boxOk(centre) && free(centre) && boxOk(out) && free(out) && inRoom(door) && inRoom(rest)
      }),
    )
  })
})
