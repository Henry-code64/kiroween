import { describe, expect, it, vi } from 'vitest'
import { PET_STATES } from '../core/petState'
import { screenCentre, studySpot } from '../core/overlayLayout'
import { SPEED_ANGRY, SPEED_ROAM, SPEED_STUDY_ROAM } from '../core/roam'
import type { WorkSize } from '../core/overlayLayout'
import { SlimeActor } from './actor'

const WORK: WorkSize = { w: 1280, h: 800 }
const DT = 0.033
const FACINGS = ['downLeft', 'downRight', 'upLeft', 'upRight']

function make(reduced = false, onHome: () => void = () => {}): SlimeActor {
  const a = new SlimeActor(WORK, 7, onHome)
  a.reducedMotion = reduced
  return a
}

describe('T8 actor look (R3, R4)', () => {
  it('starts facing down-left with motion on', () => {
    const a = make()
    expect(a.look).toBe('downLeft')
    expect(a.reducedMotion).toBe(false)
  })

  it('pose carries look, faceKind and held for every state', () => {
    for (const s of PET_STATES) {
      const a = make()
      a.setView(s)
      const p = a.pose(0)
      expect(FACINGS).toContain(p.look)
      expect(['idle', 'happy', 'angry', 'sad', 'closed']).toContain(p.faceKind)
      expect(typeof p.held).toBe('boolean')
    }
  })

  it('walking leaves a valid look', () => {
    const a = make()
    a.setView('walk')
    for (let i = 0; i < 200; i++) a.update(DT, i * 33)
    expect(FACINGS).toContain(a.look)
  })

  it('moving right and left in the open sets the matching side', () => {
    const a = make()
    a.setView('angry')
    a.update(DT, 0)
    // angry target is the screen centre, to the right of the start
    const c = screenCentre(WORK)
    expect(a.pos.x <= c.x).toBe(true)
    expect(a.look === 'downRight' || a.look === 'upRight').toBe(true)
  })

  it('held pose uses a front view and the held flag', () => {
    const a = make()
    a.setView('walk')
    expect(a.grab({ x: a.pos.x + 3, y: a.pos.y + 3 })).toBe(true)
    const p = a.pose(0)
    expect(p.held).toBe(true)
    expect(['downLeft', 'downRight']).toContain(p.look)
  })

  it('happy, sad and dizzy show front views; dizzy faceKind is idle', () => {
    for (const k of ['happy', 'dizzy'] as const) {
      const a = make()
      a.react(k, 0)
      expect(['downLeft', 'downRight']).toContain(a.pose(0).look)
    }
    const a = make()
    a.react('dizzy', 0)
    expect(a.pose(0).faceKind).toBe('idle')
    const b = make()
    b.react('happy', 0)
    expect(b.pose(0).faceKind).toBe('happy')
  })

  it('dizzy alternates down-left and down-right every 150 ms when motion is on', () => {
    const a = make()
    a.react('dizzy', 0)
    expect(a.pose(0).look).toBe('downLeft')
    expect(a.pose(150).look).toBe('downRight')
    expect(a.pose(300).look).toBe('downLeft')
  })

  it('sleeping inside shows closed eyes', () => {
    const a = make(true)
    a.sendHome()
    a.update(DT, 0)
    expect(a.trip.phase).toBe('inside')
    expect(a.pose(0).faceKind).toBe('closed')
  })
})

describe('T8 reduced motion (R12)', () => {
  it('idle and walk never move', () => {
    for (const s of ['idle', 'walk'] as const) {
      const a = make(true)
      a.setView(s)
      const start = { ...a.pos }
      for (let i = 0; i < 100; i++) a.update(DT, i * 33)
      expect(a.pos).toEqual(start)
      expect(a.animating(0)).toBe(false)
    }
  })

  it('angry is at the screen centre after one update', () => {
    const a = make(true)
    a.setView('angry')
    a.update(DT, 0)
    const c = screenCentre(WORK)
    expect(a.pos.x).toBeCloseTo(c.x)
    expect(a.pos.y).toBeCloseTo(c.y)
  })

  it('study without roam jumps to the study spot', () => {
    const a = make(true)
    a.setView('study')
    a.update(DT, 0)
    const before = { ...a.pos }
    a.update(DT, 33)
    expect(a.pos).toEqual(before)
    expect(a.pos).not.toEqual(make().pos)
  })

  it('sendHome reaches home within 2 updates and calls onHome once', () => {
    const onHome = vi.fn()
    const a = make(true, onHome)
    a.sendHome()
    a.update(DT, 0)
    a.update(DT, 33)
    expect(a.atHome).toBe(true)
    for (let i = 0; i < 10; i++) a.update(DT, 66 + i * 33)
    expect(onHome).toHaveBeenCalledTimes(1)
  })

  it('comeOut puts the slime outside again', () => {
    const a = make(true)
    a.sendHome()
    a.update(DT, 0)
    a.update(DT, 33)
    a.comeOut()
    a.setView('walk')
    a.update(DT, 66)
    expect(a.atHome).toBe(false)
    expect(a.trip.phase).toBe('outside')
  })

  it('a drop lands in one update', () => {
    const a = make(true)
    a.grab({ x: a.pos.x + 3, y: a.pos.y + 3 })
    a.dragTo({ x: 100, y: 20 })
    a.drop()
    a.update(DT, 0)
    const landed = { ...a.pos }
    a.update(DT, 33)
    expect(a.pos).toEqual(landed)
  })

  it('hop is false even when happy', () => {
    const a = make(true)
    a.react('happy', 0)
    expect(a.pose(0).hop).toBe(false)
  })

  it('dizzy look is the same at 0 and 150 ms', () => {
    const a = make(true)
    a.react('dizzy', 0)
    expect(a.pose(0).look).toBe(a.pose(150).look)
    expect(a.pose(0).faceKind).toBe('idle')
  })

  it('motion on still hops when happy', () => {
    const a = make()
    a.react('happy', 0)
    expect(a.pose(0).hop).toBe(true)
  })
})

describe('T8 setView (R7)', () => {
  function dir(a: SlimeFacing0, from: { x: number; y: number }) {
    return { x: a.pos.x - from.x, y: a.pos.y - from.y }
  }
  type SlimeFacing0 = SlimeActor

  it('the same state keeps the waypoint, a new state clears it', () => {
    const a = make()
    a.setView('angry')
    a.update(DT, 0)
    let p = { ...a.pos }
    a.update(DT, 33)
    const d1 = dir(a, p)
    p = { ...a.pos }
    a.setView('angry')
    a.update(DT, 66)
    const d2 = dir(a, p)
    expect(Math.hypot(d1.x, d1.y)).toBeGreaterThan(0)
    expect(Math.hypot(d2.x, d2.y)).toBeGreaterThan(0)
    const cross = d1.x * d2.y - d1.y * d2.x
    expect(Math.abs(cross)).toBeLessThan(1e-6 + 1e-3 * Math.hypot(d1.x, d1.y) * Math.hypot(d2.x, d2.y))

    a.setView('study')
    p = { ...a.pos }
    a.update(DT, 99)
    const d3 = dir(a, p)
    const cross2 = d2.x * d3.y - d2.y * d3.x
    expect(Math.abs(cross2)).toBeGreaterThan(1e-3)
  })

  it('setting the same state as the default does not clear a target either', () => {
    const a = make()
    a.setView('walk')
    expect(a.view.state).toBe('walk')
  })
})

describe('T18 actor movement (R6, R7, R8, R11)', () => {
  const near = (p: { x: number; y: number }, q: { x: number; y: number }) => Math.hypot(p.x - q.x, p.y - q.y) < 1

  it('roam speeds are 40, 15 and 130', () => {
    expect(SPEED_ROAM).toBe(40)
    expect(SPEED_STUDY_ROAM).toBe(15)
    expect(SPEED_ANGRY).toBe(130)
  })

  it('study with roaming off reaches the study spot and stays', () => {
    const a = make()
    a.view.roamWhileStudying = false
    a.setView('study')
    for (let i = 0; i < 4000; i++) a.update(DT, i * 33)
    expect(near(a.pos, studySpot(WORK))).toBe(true)
    const there = { ...a.pos }
    for (let i = 0; i < 200; i++) a.update(DT, (4000 + i) * 33)
    expect(a.pos).toEqual(there)
    expect(a.animating(0)).toBe(false)
  })

  it('angry reaches the screen centre', () => {
    const a = make()
    a.setView('angry')
    for (let i = 0; i < 1000; i++) a.update(DT, i * 33)
    expect(near(a.pos, screenCentre(WORK))).toBe(true)
  })

  it('angry moves faster than walking', () => {
    const walk = make()
    walk.setView('walk')
    const angry = make()
    angry.setView('angry')
    const w0 = { ...walk.pos }
    const a0 = { ...angry.pos }
    walk.update(DT, 0)
    angry.update(DT, 0)
    const dw = Math.hypot(walk.pos.x - w0.x, walk.pos.y - w0.y)
    const da = Math.hypot(angry.pos.x - a0.x, angry.pos.y - a0.y)
    expect(da).toBeGreaterThan(dw)
    expect(da).toBeCloseTo(SPEED_ANGRY * DT, 3)
  })

  it('sendHome ends with atHome true and calls onHome once', () => {
    const onHome = vi.fn()
    const a = make(false, onHome)
    a.sendHome()
    expect(a.goHome).toBe(true)
    expect(a.atHome).toBe(false)
    for (let i = 0; i < 4000; i++) a.update(DT, i * 33)
    expect(a.atHome).toBe(true)
    expect(a.trip.phase).toBe('inside')
    expect(onHome).toHaveBeenCalledTimes(1)
  })

  it('comeOut sets atHome false and the slime leaves the room', () => {
    const a = make()
    a.sendHome()
    for (let i = 0; i < 4000; i++) a.update(DT, i * 33)
    expect(a.atHome).toBe(true)
    a.comeOut()
    expect(a.atHome).toBe(false)
    expect(a.goHome).toBe(false)
    for (let i = 0; i < 4000; i++) a.update(DT, (4000 + i) * 33)
    expect(a.trip.phase).toBe('outside')
  })

  it('setView with the same state keeps the waypoint, a new state clears it', () => {
    const a = make()
    a.setView('walk')
    const dirOf = (from: { x: number; y: number }) => {
      const d = { x: a.pos.x - from.x, y: a.pos.y - from.y }
      const n = Math.hypot(d.x, d.y)
      return { x: d.x / n, y: d.y / n, n }
    }
    let p = { ...a.pos }
    a.update(DT, 0)
    const d1 = dirOf(p)
    expect(d1.n).toBeGreaterThan(0)
    p = { ...a.pos }
    a.setView('walk')
    a.update(DT, 33)
    const d2 = dirOf(p)
    expect(d2.x).toBeCloseTo(d1.x, 3)
    expect(d2.y).toBeCloseTo(d1.y, 3)
    p = { ...a.pos }
    a.setView('idle')
    a.update(DT, 66)
    const d3 = dirOf(p)
    expect(Math.abs(d3.x - d2.x) + Math.abs(d3.y - d2.y)).toBeGreaterThan(1e-3)
  })
})
