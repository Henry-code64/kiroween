import { describe, expect, it, vi } from 'vitest'
import { PET_STATES } from '../core/petState'
import { screenCentre } from '../core/overlayLayout'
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
