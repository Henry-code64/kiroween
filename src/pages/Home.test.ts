import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const src = readFileSync(fileURLToPath(new URL('./Home.tsx', import.meta.url)), 'utf8')

describe('Home.tsx source', () => {
  it('has one visually hidden h1 and the main id', () => {
    expect(src.match(/<h1/g)?.length).toBe(1)
    expect(src).toContain("Your slime's room")
    expect(src).toContain('visually-hidden')
    expect(src).toContain('<main id="main" className="home">')
  })

  it('orders RoomCanvas, TimerPanel, WebcamSlot', () => {
    const room = src.indexOf('<RoomCanvas')
    const timer = src.indexOf('<TimerPanel')
    const slot = src.indexOf('<WebcamSlot')
    expect(room).toBeGreaterThan(-1)
    expect(timer).toBeGreaterThan(room)
    expect(slot).toBeGreaterThan(timer)
  })

  it('drops hero__top and hero__bottom and uses the bar', () => {
    expect(src).not.toContain('hero__top')
    expect(src).not.toContain('hero__bottom')
    expect(src).toContain('HeroBar')
  })

  it('puts the reward inside hero__timer, above the panel', () => {
    const timerDiv = src.indexOf('className="hero__timer"')
    const reward = src.indexOf('room-reward')
    expect(timerDiv).toBeGreaterThan(-1)
    expect(reward).toBeGreaterThan(timerDiv)
    expect(reward).toBeLessThan(src.indexOf('<TimerPanel'))
    expect(src).toContain('role="status"')
  })

  it('keeps the reward text, singular coin and the all-unlocked line', () => {
    expect(src).toContain('Session done! +${reaction.earned} ${reaction.earned === 1 ? \'coin\' : \'coins\'}. ')
    expect(src).toContain('You unlocked: ')
    expect(src).toContain('You have every accessory.')
  })

  it('passes firstVisit and onDone', () => {
    expect(src).toContain('firstVisit=')
    expect(src).toContain('onDone=')
  })
})
