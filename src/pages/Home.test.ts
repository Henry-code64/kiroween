import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const src = readFileSync(fileURLToPath(new URL('./Home.tsx', import.meta.url)), 'utf8')

describe('Home.tsx source', () => {
  it('has one visually hidden h1 and the main id', () => {
    expect(src.match(/<h1/g)?.length).toBe(1)
    expect(src).toContain("Your slime's room")
    expect(src).toContain('visually-hidden')
    expect(src).toContain('<main id="main" className="home" data-shake={shaking ? \'\' : undefined}>')
  })

  it('wires the angry alert: hook after mood, shake attribute on .home only', () => {
    expect(src).toContain("import { useAngryAlert } from './useAngryAlert'")
    expect(src).toContain("const { shaking } = useAngryAlert(mood === 'angry', studying)")
    expect(src.indexOf('useAngryAlert(')).toBeGreaterThan(src.indexOf('const mood ='))
    expect(src.match(/data-shake/g)?.length).toBe(1)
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

  it('mounts the rift: useRift on the timer phase, props to RoomCanvas', () => {
    expect(src).toContain('useRift(timer.timer.phase)')
    expect(src).toContain('riftKey=')
    expect(src).toContain('onRiftEnd={clearRift}')
  })

  it('RoomCanvas renders a hidden, unfocusable rift only when riftKey > 0', () => {
    const room = readFileSync(fileURLToPath(new URL('../room/RoomCanvas.tsx', import.meta.url)), 'utf8')
    const start = room.indexOf('className="rift"')
    expect(start).toBeGreaterThan(-1)
    const tag = room.slice(room.lastIndexOf('<div', start), room.indexOf('>', start) + 1)
    expect(tag).toContain('aria-hidden="true"')
    expect(tag).not.toContain('tabIndex')
    expect(tag).not.toContain('role')
    expect(room).toContain('riftKey > 0')
    expect(room).toContain('<span className="rift__rim" onAnimationEnd={onRiftEnd} />')
    expect(room).toContain('<span className="rift__core" />')
    expect(room.indexOf('<canvas')).toBeLessThan(start)
    expect(start).toBeLessThan(room.indexOf('{slimeOut ? ('))
  })

  it('uses useRift in Home.tsx only', () => {
    const dir = fileURLToPath(new URL('.', import.meta.url))
    for (const f of readdirSync(dir)) {
      if (!/\.tsx?$/.test(f) || /\.test\.|^useRift\.ts$|^Home\.tsx$/.test(f)) continue
      expect(readFileSync(dir + f, 'utf8'), f).not.toContain('useRift')
    }
  })

  it('passes firstVisit and onDone', () => {
    expect(src).toContain('firstVisit=')
    expect(src).toContain('onDone=')
  })
})
