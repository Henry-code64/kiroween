import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { distractionTickMs } from '../core/demo'

const read = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8')
const home = read('./Home.tsx')

describe('Home.tsx in Demo Mode (R3, R7, R8)', () => {
  it('R7: DesktopLinkControls is rendered once, only behind !DEMO', () => {
    expect(home.match(/<DesktopLinkControls/g)?.length).toBe(1)
    expect(home).toContain('{!DEMO && <DesktopLinkControls')
  })

  it('R3: the interval uses distractionTickMs(1000, DEMO)', () => {
    expect(home).toContain('trackDistraction(d, true, focus, distractionTickMs(1000, DEMO))')
    expect(home).toContain("import { DEMO } from './demoMode'")
    expect(home).toContain("import { distractionTickMs } from '../core/demo'")
  })

  it('R3: the tick is 1000 normally and 1000 x 5 ratio in demo', () => {
    expect(distractionTickMs(1000, false)).toBe(1000)
    expect(distractionTickMs(1000, true)).toBe(24000)
  })

  it('R8: WebcamPanel props are unchanged', () => {
    expect(home).toContain('open={consentOpen}')
    expect(home).toContain('timerActive={phase !== \'idle\'}')
    expect(home).toContain('onOpenChange={onConsentOpenChange}')
    expect(home).toContain('onConsent={onConsent}')
    expect(home).toContain('onFocusChange={setFocus}')
  })

  it('R8: demo files make no network, storage or camera calls', () => {
    for (const f of ['../core/demo.ts', './demoMode.ts']) {
      const text = read(f)
      for (const word of ['fetch(', 'WebSocket', 'localStorage', 'getUserMedia']) {
        expect(text, `${f} ${word}`).not.toContain(word)
      }
    }
  })
})
