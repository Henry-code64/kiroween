import { describe, expect, it } from 'vitest'
import { restFeet } from '../core/overlayLayout'
import type { WorkSize } from '../core/overlayLayout'
import { SlimeActor } from './actor'

const WORK: WorkSize = { w: 1280, h: 800 }
const DT = 0.05

function goInside(reduced: boolean): { a: SlimeActor; t: number } {
  const a = new SlimeActor(WORK, 11, () => {})
  a.reducedMotion = reduced
  a.setView('rest')
  let t = 0
  for (let i = 0; i < 6000 && a.trip.phase !== 'inside'; i++) {
    a.update(DT, t)
    t += DT * 1000
  }
  return { a, t }
}

describe('L4 actor wanders inside the room', () => {
  it('moves away from the rest spot when awake inside', () => {
    const { a, t } = goInside(false)
    expect(a.trip.phase).toBe('inside')
    const rest = restFeet(WORK)
    let moved = false
    let now = t
    for (let i = 0; i < 1200; i++) {
      a.update(DT, now)
      now += DT * 1000
      const p = a.pose(now)
      if (Math.hypot(p.feet.x - rest.x, p.feet.y - rest.y) > 1) moved = true
    }
    expect(moved).toBe(true)
  })

  it('keeps the rest spot with reduced motion', () => {
    const { a, t } = goInside(true)
    expect(a.trip.phase).toBe('inside')
    const rest = restFeet(WORK)
    let now = t
    for (let i = 0; i < 1200; i++) {
      a.update(DT, now)
      now += DT * 1000
      expect(a.pose(now).feet).toEqual(rest)
    }
  })

  it('stays put and sleeps when sent home', () => {
    const { a, t } = goInside(false)
    a.sendHome()
    const rest = restFeet(WORK)
    let now = t
    for (let i = 0; i < 600; i++) {
      a.update(DT, now)
      now += DT * 1000
    }
    const p = a.pose(now)
    expect(p.sleeping).toBe(true)
    expect(p.feet).toEqual(rest)
  })
})
