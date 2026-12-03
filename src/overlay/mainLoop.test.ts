import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// T10 (R10, R11, R12): main.ts needs a DOM, so it is checked as text.
const src = readFileSync('src/overlay/main.ts', 'utf8')

/** Body of `function name(...) {...}` up to the next top-level closing brace. */
function body(name: string): string {
  const start = src.indexOf(`function ${name}(`)
  expect(start, `function ${name} exists`).toBeGreaterThanOrEqual(0)
  const end = src.indexOf('\n}\n', start)
  return src.slice(start, end)
}

describe('T10 loop, polling and reduced motion (R10, R11, R12)', () => {
  it('has no setInterval and no 50 ms polling', () => {
    expect(src).not.toContain('setInterval')
    expect(src).not.toMatch(/evalInteractive[^\n]*50\)/)
  })

  it('R10: uses a one-shot release timer from releaseDelay', () => {
    expect(src).toMatch(/import \{[^}]*releaseDelay[^}]*\} from '..\/core\/hitTest'/)
    const fn = body('evalInteractive')
    expect(fn).toContain('releaseDelay(')
    expect(fn).toContain('window.setTimeout')
    expect(fn).toContain('clearTimeout(releaseTimer)')
  })

  it('R10: a press, a held drag or a hit keeps the window clickable', () => {
    expect(body('evalInteractive')).toContain('const over = actor.held || press !== null || hit !== null')
  })

  it('R11: frame uses frameDt and loopDelay and stops on null', () => {
    const fn = body('frame')
    expect(fn).toContain('frameDt(lastTime, now)')
    expect(fn).toContain('loopDelay(')
    expect(fn).toMatch(/delay === null[\s\S]*running = false[\s\S]*return/)
    expect(fn).toContain('setTimeout(frame, delay)')
    expect(fn).toContain("document.visibilityState === 'hidden'")
    expect(fn).toContain('atHome: actor.atHome')
  })

  it('R11: wake does nothing while running and restarts the loop', () => {
    const fn = body('wake')
    expect(fn).toMatch(/if \(running\) return/)
    expect(fn).toContain('running = true')
    expect(fn).toContain('lastTime = null')
    expect(fn).toContain('frame()')
  })

  it('R11: wake is called from handle, pointerdown, mousemove and visibilitychange', () => {
    expect(body('handle')).toContain('wake()')
    expect(src).toMatch(/addEventListener\('pointerdown', \(e\) => \{\s*wake\(\)/)
    expect(src).toMatch(/addEventListener\('mousemove', \(e\) => \{\s*wake\(\)/)
    expect(src).toMatch(/addEventListener\('visibilitychange'[\s\S]*?visible[\s\S]*?wake\(\)/)
  })

  it('R12: reads prefers-reduced-motion at start, on init and on change', () => {
    expect(src).toContain("matchMedia('(prefers-reduced-motion: reduce)')")
    expect(src).toMatch(/actor\.reducedMotion = reduceQuery\.matches\s*\nreduceQuery\.addEventListener\('change'/)
    const change = src.slice(src.indexOf("reduceQuery.addEventListener('change'"))
    expect(change.slice(0, 250)).toContain('actor.reducedMotion = reduceQuery.matches')
    const init = src.slice(src.indexOf("case 'init':"), src.indexOf("case 'work':"))
    expect(init).toContain('new SlimeActor(')
    expect(init).toContain('actor.reducedMotion = reduceQuery.matches')
    expect(init.indexOf('new SlimeActor(')).toBeLessThan(init.indexOf('actor.reducedMotion'))
  })

  it('R12: reduceQuery is declared before the first message can be handled', () => {
    expect(src.indexOf('const reduceQuery')).toBeLessThan(src.indexOf('bridge.onMessage(handle)'))
  })

  it('keeps the 100 ms hold and bubble behaviour', () => {
    expect(src).toContain('interactiveStep(interactive, over, now)')
    expect(src).toContain('updateBubble(now)')
    expect(src).toContain('bubbleOn')
  })
})
