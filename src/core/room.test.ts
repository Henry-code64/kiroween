import fc from 'fast-check'
import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { FACINGS, ROOM_DEFS, ROOM_SIZE, SPRITES, cellsOf, checkPlacement, findSpot, footprint, moveItem, removeItem, rotateItem, slimeCell, spriteKey } from './room'
import type { Placement, Rot } from './room'

const at = (id: string, x: number, y: number, rot: Rot = 0): Placement => ({ id, x, y, rot })

describe('room definitions', () => {
  const HAS_ART = existsSync(new URL('../assets/cozy/props/', import.meta.url))
  it('every placeable item has all four facings and their shadows', () => {
    for (const [id, def] of Object.entries(ROOM_DEFS)) {
      if (def.kind === 'wall' || def.kind === 'floor') {
        expect(def.style, id).toBeDefined()
        continue
      }
      for (const f of FACINGS) {
        const key = `${def.sprite}_${f}`
        expect(SPRITES[key], key).toBeDefined()
        // The licensed PNGs are kept out of git; check them only where they are installed.
        if (HAS_ART) for (const file of [key, `${key}_shadow`]) expect(existsSync(new URL(`../assets/cozy/props/${file}.png`, import.meta.url)), file).toBe(true)
      }
    }
  })
  it('turns through the four facings, swapping long sides on odd turns', () => {
    expect([0, 1, 2, 3].map((r) => spriteKey('sofa', r as Rot))).toEqual(['sofa_1_sage_se', 'sofa_1_sage_sw', 'sofa_1_sage_nw', 'sofa_1_sage_ne'])
    expect([0, 1, 2, 3].map((r) => footprint('sofa', r as Rot))).toEqual([[2, 1], [1, 2], [2, 1], [1, 2]])
  })
})

describe('checkPlacement', () => {
  it('keeps furniture inside the room', () => {
    expect(checkPlacement([], at('sofa', 0, 0))).toBeNull()
    expect(checkPlacement([], at('sofa', ROOM_SIZE - 1, 0))).toBe('outside') // 2 wide
    expect(checkPlacement([], at('sofa', -1, 0))).toBe('outside')
  })
  it('stops furniture overlapping, but rugs may sit under it', () => {
    const sofa = at('sofa', 2, 2)
    expect(checkPlacement([sofa], at('armchair', 3, 2))).toBe('blocked')
    expect(checkPlacement([sofa], at('rug-sage', 2, 2))).toBeNull()
    expect(checkPlacement([at('rug-sage', 2, 2)], at('rug-rose', 3, 3))).toBe('blocked')
  })
  it('needs a table top for add-ons', () => {
    expect(checkPlacement([], at('table-lamp', 3, 3))).toBe('no-surface')
    expect(checkPlacement([at('sofa', 3, 3)], at('table-lamp', 3, 3))).toBe('no-surface')
    expect(checkPlacement([at('writing-desk', 3, 3)], at('table-lamp', 4, 3))).toBeNull()
  })
})

describe('moving and turning', () => {
  it('moves by whole tiles and refuses blocked moves', () => {
    const start = [at('sofa', 2, 2), at('armchair', 5, 2)]
    expect(moveItem(start, 'sofa', 1, 0)?.[0]).toEqual(at('sofa', 3, 2))
    expect(moveItem(start, 'sofa', 2, 0)).toBeNull()
  })
  it('carries add-ons with their table, and drops them when it is removed', () => {
    const start = [at('writing-desk', 2, 2), at('flower-vase', 3, 2)]
    const moved = moveItem(start, 'writing-desk', 0, 1)!
    expect(moved).toContainEqual(at('flower-vase', 3, 3))
    expect(removeItem(moved, 'writing-desk')).toEqual([])
  })
  it('turns furniture in place and keeps add-ons on the table top', () => {
    const turned = rotateItem([at('writing-desk', 2, 2), at('flower-vase', 3, 2)], 'writing-desk')!
    // Counterclockwise: SE (0) turns to NE (3).
    expect(turned).toContainEqual(at('writing-desk', 2, 2, 3))
    expect(turned).toContainEqual(at('flower-vase', 2, 3, 3))
  })
  it('refuses a turn that would hit the wall', () => {
    expect(rotateItem([at('sofa', 0, ROOM_SIZE - 1)], 'sofa')).toBeNull()
  })
})

describe('findSpot and slimeCell', () => {
  it('finds a free spot near the middle', () => {
    const spot = findSpot([], 'armchair')!
    expect(checkPlacement([], spot)).toBeNull()
    expect(Math.abs(spot.x - 3.5) + Math.abs(spot.y - 3.5)).toBeLessThanOrEqual(1)
  })
  it('keeps the slime off furniture', () => {
    const placed = [at('double-bed', 3, 3)]
    const cell = slimeCell(placed)
    expect(cellsOf(placed[0]).some((c) => c[0] === cell[0] && c[1] === cell[1])).toBe(false)
  })
})

const placeableIds = Object.keys(ROOM_DEFS).filter((id) => ['furniture', 'rug', 'addon'].includes(ROOM_DEFS[id].kind))

describe('placement properties', () => {
  it('any accepted series of adds, moves, turns and removals keeps every item valid', () => {
    const step = fc.oneof(
      fc.record({ t: fc.constant('add' as const), id: fc.constantFrom(...placeableIds) }),
      fc.record({ t: fc.constant('move' as const), i: fc.nat(), dx: fc.integer({ min: -3, max: 3 }), dy: fc.integer({ min: -3, max: 3 }) }),
      fc.record({ t: fc.constant('turn' as const), i: fc.nat() }),
      fc.record({ t: fc.constant('remove' as const), i: fc.nat() }),
    )
    fc.assert(
      fc.property(fc.array(step, { maxLength: 40 }), (steps) => {
        let placed: Placement[] = []
        for (const s of steps) {
          if (s.t === 'add') {
            if (placed.some((p) => p.id === s.id)) continue
            const spot = findSpot(placed, s.id)
            if (spot) placed = [...placed, spot]
            continue
          }
          if (placed.length === 0) continue
          const id = placed[s.i % placed.length].id
          if (s.t === 'move') placed = moveItem(placed, id, s.dx, s.dy) ?? placed
          if (s.t === 'turn') placed = rotateItem(placed, id) ?? placed
          if (s.t === 'remove') placed = removeItem(placed, id)
        }
        for (const p of placed) {
          expect(Number.isInteger(p.x) && Number.isInteger(p.y)).toBe(true)
          expect(checkPlacement(placed, p)).toBeNull()
        }
      }),
    )
  })
  it('four turns give back the same placement', () => {
    fc.assert(
      fc.property(fc.constantFrom(...placeableIds.filter((id) => ROOM_DEFS[id].kind !== 'addon')), (id) => {
        const start = [findSpot([], id)!]
        let s: Placement[] | null = start
        for (let i = 0; i < 4 && s; i++) s = rotateItem(s, id)
        if (s) expect(s).toEqual(start)
      }),
    )
  })
})
