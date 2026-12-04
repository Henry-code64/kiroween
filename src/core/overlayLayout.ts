import type { Rect, Size, Vec } from './roam'

/**
 * Where things sit on the overlay. One place, so the renderer and the tests agree.
 * Logical pixels (the low-resolution stage canvas) are CSS pixels / PIXEL_SCALE.
 * The slime art is 64x64 and one art pixel is SLIME_SCALE logical pixels (one).
 */
export const PIXEL_SCALE = 2
/** CSS pixels per room pixel. */
export const ROOM_SCALE = 1
/**
 * Logical pixels per art pixel of the slime. 1 makes the 64x64 art 64 logical pixels
 * (128 screen pixels). This is the one number to change to make the slime bigger or smaller.
 */
export const SLIME_SCALE = 1
/** Slime art size in pixels. Matches `SLIME_ART` in src/room/slimeArt.ts. */
export const SLIME_ART_PX = 64
/** Ground point under the slime in the art. Matches `SLIME_PIVOT` in src/room/slimeArt.ts. */
export const SLIME_PIVOT_PX: Vec = { x: 33, y: 53 }
/** Room pixels per art pixel inside the room. Matches `SLIME_ROOM_SCALE` in src/room/slimeArt.ts. */
export const SLIME_ROOM_SCALE = 0.5
/**
 * Scale of the slime when it is inside the room miniature, relative to its full size. Inside,
 * one art pixel is SLIME_ROOM_SCALE room pixels (ROOM_SCALE CSS pixels each), so the slime shrinks by this much.
 */
export const MINI_SCALE = (SLIME_ROOM_SCALE * ROOM_SCALE) / (PIXEL_SCALE * SLIME_SCALE)
/** Distance of the room miniature from the bottom-right corner of the work area, CSS pixels. */
export const ROOM_MARGIN = 16

/** Slime box at full size, in logical pixels (the 46x42 body inside the 64x64 art, times SLIME_SCALE). */
export const SLIME_SIZE: Size = { w: 46 * SLIME_SCALE, h: 42 * SLIME_SCALE }

/**
 * Part of the website's 256x192 room view (ROOM_VIEW in roomLayout.ts) that holds art: the walls,
 * floor and floor edge. The miniature canvas is cropped to this, so the 16px margin is measured
 * from the art and not from empty view space. Measured from the drawn room: x 16 to 240, y 8 to 178.
 */
export const ROOM_ART: Rect = { x: 16, y: 8, w: 224, h: 170 }
/** Where the slime's feet stand as it walks in, on the floor near the left corner (room pixels, grid 1,6). */
export const DOOR_FEET: Vec = { x: 58, y: 113 }
/** Where the slime sleeps inside (room pixels, feet), near the middle of the floor (grid 4,5). */
export const REST_FEET: Vec = { x: 114, y: 127 }

export interface WorkSize {
  /** Work area width and height in CSS pixels. */
  w: number
  h: number
}

/** Logical canvas size for a work area. */
export function logicalSize(work: WorkSize): Size {
  return { w: Math.ceil(work.w / PIXEL_SCALE), h: Math.ceil(work.h / PIXEL_SCALE) }
}

/** Room miniature box in CSS pixels. */
export function roomBoxCss(work: WorkSize): Rect {
  const w = ROOM_ART.w * ROOM_SCALE
  const h = ROOM_ART.h * ROOM_SCALE
  return { x: work.w - ROOM_MARGIN - w, y: work.h - ROOM_MARGIN - h, w, h }
}

/** Room miniature box in logical pixels (the obstacle for roaming). */
export function roomRect(work: WorkSize): Rect {
  const b = roomBoxCss(work)
  return { x: b.x / PIXEL_SCALE, y: b.y / PIXEL_SCALE, w: b.w / PIXEL_SCALE, h: b.h / PIXEL_SCALE }
}

/** A point in room pixels to logical stage pixels. */
export function roomPointToLogical(work: WorkSize, p: Vec): Vec {
  const b = roomBoxCss(work)
  return {
    x: (b.x + (p.x - ROOM_ART.x) * ROOM_SCALE) / PIXEL_SCALE,
    y: (b.y + (p.y - ROOM_ART.y) * ROOM_SCALE) / PIXEL_SCALE,
  }
}

/** Feet (bottom centre) to the top-left of a full-size slime box, and back. */
export function feetToPos(feet: Vec, size: Size = SLIME_SIZE): Vec {
  return { x: feet.x - size.w / 2, y: feet.y - size.h }
}
export function posToFeet(pos: Vec, size: Size = SLIME_SIZE): Vec {
  return { x: pos.x + size.w / 2, y: pos.y + size.h }
}

export function doorFeet(work: WorkSize): Vec {
  return roomPointToLogical(work, DOOR_FEET)
}

export function restFeet(work: WorkSize): Vec {
  return roomPointToLogical(work, REST_FEET)
}

/** Feet just outside the room's left edge, at doorway height. The slime waits here before going in. */
export function doorOutsideFeet(work: WorkSize, size: Size = SLIME_SIZE): Vec {
  const room = roomRect(work)
  return { x: room.x - size.w / 2 - 1, y: doorFeet(work).y }
}

/** Study spot: just left of the room, resting on the same line as the doorway. Top-left of the box. */
export function studySpot(work: WorkSize, size: Size = SLIME_SIZE): Vec {
  const room = roomRect(work)
  return { x: room.x - size.w - 14, y: room.y + room.h - size.h }
}

/** Screen centre as the top-left of a box (where an angry slime stands). */
export function screenCentre(work: WorkSize, size: Size = SLIME_SIZE): Vec {
  const l = logicalSize(work)
  return { x: (l.w - size.w) / 2, y: (l.h - size.h) / 2 }
}
