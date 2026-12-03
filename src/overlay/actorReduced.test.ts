import { describe, expect, it } from 'vitest'
import { screenCentre } from '../core/overlayLayout'
import type { WorkSize } from '../core/overlayLayout'
import { SlimeActor } from './actor'

// R12: with prefers-reduced-motion the slime does not walk, hop, spin or animate a trip.

const WORK: WorkSize = { w: 1280, h: 800 }
const DT = 0.033
const NOW = 1000

function make(onHome: () => void = () => {}): SlimeActor {
  const a = new SlimeActor(WORK, 7, onHome)
  a.reducedMotion = true
  return a
}

describe('R12 actor with reduced motion', () => {
  it.each(['idle', 'walk'] as const)('%s never changes pos', (state) => {
    const a = make()
    a.setView(state)
    const start = { ...a.pos }
    for (let i = 0; i < 500; i++) {
      a.update(DT, NOW + i * 33)
      expect(a.pos).toEqual(start)
    }
    expect(a.trip.phase).toBe('outside')
  })

  it('angry is at screenCentre after one update', () => {
    const a = make()
    a.setView('angry')
    a.update(DT, NOW)
    expect(a.pos).toEqual(screenCentre(WORK))
  })

  it('sendHome gives atHome within 2 updates and calls onHome once', () => {
    let calls = 0
    const a = make(() => calls++)
    a.sendHome()
    a.update(DT, NOW)
    a.update(DT, NOW + 33)
    expect(a.atHome).toBe(true)
    expect(a.trip.phase).toBe('inside')
    for (let i = 0; i < 20; i++) a.update(DT, NOW + 66 + i * 33)
    expect(calls).toBe(1)
  })

  it('a drop lands in one update', () => {
    const a = make()
    expect(a.grab({ x: a.pos.x + 5, y: a.pos.y + 5 })).toBe(true)
    a.dragTo({ x: 300, y: 20 })
    const high = a.pos.y
    a.drop()
    a.update(DT, NOW)
    const landed = { ...a.pos }
    expect(landed.y).toBeGreaterThan(high)
    expect(a.animating(NOW)).toBe(false)
    a.update(DT, NOW + 33)
    expect(a.pos).toEqual(landed)
  })

  it('pose().hop is false when moving, happy or dropped', () => {
    const a = make()
    a.setView('walk')
    a.update(DT, NOW)
    expect(a.pose(NOW).hop).toBe(false)
    a.react('happy', NOW)
    expect(a.pose(NOW).hop).toBe(false)
    a.setView('angry')
    a.update(DT, NOW + 33)
    expect(a.pose(NOW + 33).hop).toBe(false)
  })

  it('a dizzy pose has the same look at now 0 and 150', () => {
    const a = make()
    a.react('dizzy', 0)
    const p0 = a.pose(0)
    const p150 = a.pose(150)
    expect(p0.look).toBe(p150.look)
    expect(p0.facing).toBe(p150.facing)
    expect(p0.look).toMatch(/^down/)
  })

  it('pose().faceKind is idle for dizzy', () => {
    const a = make()
    a.react('dizzy', 0)
    expect(a.pose(0).faceKind).toBe('idle')
  })
})
