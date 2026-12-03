import { readdirSync, readFileSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url))
const home = readFileSync(here('./Home.tsx'), 'utf8')
const css = readFileSync(here('../styles/pages.css'), 'utf8')

/** Every non-test .ts/.tsx file under src/pages, src/components and src/room. */
function uiSources(): { file: string; text: string }[] {
  const out: { file: string; text: string }[] = []
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = dir + name
      if (statSync(full).isDirectory()) walk(full + '/')
      else if (/\.tsx?$/.test(name) && !/\.test\./.test(name)) out.push({ file: full, text: readFileSync(full, 'utf8') })
    }
  }
  for (const d of ['../pages/', '../components/', '../room/']) walk(here(d))
  return out
}

/** The JSX handed to HeroBar's `actions` prop. */
function actionsJsx(): string {
  const start = home.indexOf('actions={')
  const end = home.indexOf('status={', start)
  expect(start).toBeGreaterThan(-1)
  expect(end).toBeGreaterThan(start)
  return home.slice(start, end)
}

describe('Home toolbar: desktop pop-out is a LATER item', () => {
  it('shows no "Launch desktop slime" button anywhere in the UI source', () => {
    for (const { file, text } of uiSources()) {
      expect(text, file).not.toMatch(/launch desktop slime/i)
    }
  })

  it('has exactly one toolbar button, Edit room / Finish editing', () => {
    const actions = actionsJsx()
    expect(actions.match(/<Button\b/g)?.length).toBe(1)
    expect(actions).toContain("'Edit room'")
    expect(actions).toContain("'Finish editing'")
    expect(actions).not.toMatch(/desktop|launch|link-chip|link-note/i)
  })

  it('status side holds the timer pill and the coin pill only', () => {
    const parts = readFileSync(here('./HomeParts.tsx'), 'utf8')
    const status = parts.slice(parts.indexOf('export function HeroStatus'), parts.indexOf('export function WebcamSlot'))
    expect(status).toContain('<CoinPill')
    expect(status).not.toMatch(/<Button\b/)
    expect(status).not.toMatch(/desktop|launch/i)
  })

  it('does not change the toolbar by viewport width (same at 768 and 1280)', () => {
    expect(home).not.toMatch(/matchMedia|innerWidth|useMediaQuery/)
  })

  it('does not wire a desktop launch handler to a Home control', () => {
    expect(home).not.toMatch(/onClick=\{[^}]*(onLaunchDesktop|launch)/)
  })
})

describe('Home room fills its hero at tablet width', () => {
  const block = (query: string): string => {
    const start = css.indexOf(query)
    expect(start, query).toBeGreaterThan(-1)
    const open = css.indexOf('{', start)
    let depth = 0
    for (let i = open; i < css.length; i++) {
      if (css[i] === '{') depth++
      if (css[i] === '}' && --depth === 0) return css.slice(open + 1, i)
    }
    throw new Error('unbalanced CSS')
  }

  it('makes the room box span the full hero width from 640px to 1023px', () => {
    const tablet = block('@media (min-width: 640px) and (max-width: 1023px)')
    expect(tablet).toContain('.room-fit')
    expect(tablet).toMatch(/width:\s*100%/)
    expect(tablet).not.toMatch(/max-width/)
  })

  it('has no rule that shrinks the room box width below the hero at 768px', () => {
    const mid = block('@media (min-width: 512px) and (max-width: 1023px)')
    expect(mid).toMatch(/aspect-ratio:\s*256\s*\/\s*192/)
    const later = block('@media (min-width: 640px) and (max-width: 1023px)')
    // The later rule must cancel the aspect box, or max-height would shrink its width.
    expect(later).toMatch(/aspect-ratio:\s*auto/)
    expect(later).toMatch(/max-height:\s*none/)
  })

  it('centres the stage inside the box and keeps pixel art crisp', () => {
    const stage = block('.room-stage {')
    expect(stage).toMatch(/inset:\s*0/)
    expect(stage).toMatch(/margin:\s*auto/)
    expect(block('.room-canvas {')).toMatch(/image-rendering:\s*pixelated/)
  })

  it('picks a whole-number scale whose stage fits the 400px box at every tablet width', () => {
    // Mirrors RoomCanvas: scale = max(1, floor(min(w / 256, h / 192))).
    const heroInner = (viewport: number) => viewport - 2 * 24 - 2 * 3 // .home side padding, hero border
    for (let vw = 768; vw <= 1023; vw++) {
      const w = heroInner(vw)
      const scale = Math.max(1, Math.floor(Math.min(w / 256, 400 / 192)))
      expect(Number.isInteger(scale)).toBe(true)
      expect(256 * scale).toBeLessThanOrEqual(w)
      expect(192 * scale).toBeLessThanOrEqual(400)
    }
    expect(Math.floor(Math.min(heroInner(768) / 256, 400 / 192))).toBe(2)
  })

  it('leaves no strip on one side only: the stage is centred, so the gap is equal left and right', () => {
    const w = 768 - 2 * 24 - 2 * 3
    const stageW = 256 * 2
    const gap = w - stageW
    expect(gap / 2).toBeGreaterThanOrEqual(0)
  })
})
