import type { Rect, Size, Vec } from './roam'

/**
 * Where things sit on the overlay. One place, so the renderer and the tests agree.
 * Logical pixels (the low-resolution stage canvas) are CSS pixels / PIXEL_SCALE.
 * One sprite pixel of the slime is SLIME_SCALE logical pixels.
 */
export const PIXEL_SCALE = 2
/** CSS pixels per room pixel. */
export const ROOM_SCALE = 1
/**
 * Logical pixels per sprite pixel of the slime. 3 makes the 22x9 placeholder 132x54 screen
 * pixels. This is the one number to change to make the slime bigger or smaller.
 */
export const SLIME_SCALE = 3
/**
 * Scale of the slime when it is inside the room miniature, relative to its full size. Inside,
 * one sprite pixel is one room pixel (ROOM_SCALE CSS pixels), so the slime shrinks by this much.
 */
export const MINI_SCALE = ROOM_SCALE / (PIXEL_SCALE * SLIME_SCALE)
/** Distance of the room miniature from the bottom-right corner of the work area, CSS pixels. */
export const ROOM_MARGIN = 16

/** Slime box at full size, in logical pixels (22x9 sprite pixels times SLIME_SCALE). */
export const SLIME_SIZE: Size = { w: 22 * SLIME_SCALE, h: 9 * SLIME_SCALE }

/**
 * Part of the 320x180 room frame that holds art. The miniature canvas is cropped to this,
 * so the 16px margin is measured from the art and not from empty frame space.
 */
export const ROOM_ART: Rect = { x: 76, y: 12, w: 168, h: 156 }
/** Doorway on the left wall, where the slime's feet stand (room pixels). */
export const DOOR_FEET: Vec = { x: 92, y: 116 }
/** Where the slime sleeps inside (room pixels, feet), next to the rest corner. */
export const REST_FEET: Vec = { x: 125, y: 114 }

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
