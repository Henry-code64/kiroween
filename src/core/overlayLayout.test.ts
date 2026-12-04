import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { readFileSync } from 'node:fs'
import { MINI_SCALE, SLIME_ART_PX, SLIME_PIVOT_PX, SLIME_ROOM_SCALE, SLIME_SCALE, doorFeet, doorOutsideFeet, feetToPos, logicalSize, PIXEL_SCALE, restFeet, ROOM_ART, ROOM_MARGIN, ROOM_SCALE, roomBoxCss, roomRect, screenCentre, SLIME_SIZE, studySpot } from './overlayLayout'
import { overlaps } from './roam'

const workArb = fc.record({ w: fc.integer({ min: 800, max: 5000 }), h: fc.integer({ min: 500, max: 3000 }) })

describe('overlay layout: real art sizes', () => {
  it('uses the 64x64 art at one logical pixel per art pixel', () => {
    expect(SLIME_SCALE).toBe(1)
    expect(SLIME_SIZE).toEqual({ w: 46, h: 42 })
    expect(SLIME_ART_PX).toBe(64)
    expect(SLIME_PIVOT_PX).toEqual({ x: 33, y: 53 })
    expect(SLIME_ROOM_SCALE).toBe(0.5)
    expect(MINI_SCALE).toBe(0.25)
  })
})

describe('overlay layout: matches the room art constants (T1, R1, R2)', () => {
  const art = readFileSync('src/room/slimeArt.ts', 'utf8')
  const layoutSrc = readFileSync('src/core/overlayLayout.ts', 'utf8')

  it('SLIME_ART_PX equals SLIME_ART in slimeArt.ts', () => {
    const m = /export const SLIME_ART = (\d+)/.exec(art)
    expect(m).not.toBeNull()
    expect(SLIME_ART_PX).toBe(Number(m![1]))
  })

  it('SLIME_PIVOT_PX equals SLIME_PIVOT in slimeArt.ts', () => {
    const m = /SLIME_PIVOT = \{ x: (\d+), y: (\d+) \}/.exec(art)
    expect(m).not.toBeNull()
    expect(SLIME_PIVOT_PX).toEqual({ x: Number(m![1]), y: Number(m![2]) })
  })

  it('SLIME_ROOM_SCALE equals SLIME_ROOM_SCALE in slimeArt.ts', () => {
    const m = /export const SLIME_ROOM_SCALE = ([\d.]+)/.exec(art)
    expect(m).not.toBeNull()
    expect(SLIME_ROOM_SCALE).toBe(Number(m![1]))
  })

  it('MINI_SCALE follows its formula', () => {
    expect(MINI_SCALE).toBe((SLIME_ROOM_SCALE * ROOM_SCALE) / (PIXEL_SCALE * SLIME_SCALE))
  })

  it('SLIME_SIZE is the 46x42 body times SLIME_SCALE', () => {
    expect(SLIME_SIZE).toEqual({ w: 46 * SLIME_SCALE, h: 42 * SLIME_SCALE })
  })

  it('does not import from src/room', () => {
    expect(layoutSrc).not.toMatch(/from\s+['"][^'"]*room\//)
  })

  it('the box at the door-outside feet does not overlap the room, for sample work areas', () => {
    for (const work of [{ w: 800, h: 500 }, { w: 1710, h: 986 }, { w: 5000, h: 3000 }]) {
      const box = { ...feetToPos(doorOutsideFeet(work)), ...SLIME_SIZE }
      expect(overlaps(box, roomRect(work))).toBe(false)
    }
  })
})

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
