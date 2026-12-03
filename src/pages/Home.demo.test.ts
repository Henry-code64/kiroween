import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const read = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8')
const home = read('./Home.tsx')

// R7: no desktop button in Demo Mode.
describe('Home.tsx desktop button (R7)', () => {
  it('renders DesktopLinkControls exactly once', () => {
    expect(home.match(/<DesktopLinkControls\b/g)?.length).toBe(1)
  })

  it('renders DesktopLinkControls only behind !DEMO', () => {
    expect(home).toMatch(/\{!DEMO && <DesktopLinkControls\b/)
  })

  it('imports DEMO from demoMode', () => {
    expect(home).toMatch(/import\s*\{[^}]*\bDEMO\b[^}]*\}\s*from\s*'\.\/demoMode'/)
  })
})

// R3: the angry timer runs faster in Demo Mode.
describe('Home.tsx distraction interval (R3)', () => {
  it('steps trackDistraction with distractionTickMs(1000, DEMO)', () => {
    expect(home).toMatch(/trackDistraction\(d, true, focus, distractionTickMs\(1000, DEMO\)\)/)
  })

  it('still ticks every 1000 ms', () => {
    expect(home).toMatch(/setInterval\(\(\) => setDistractedMs[^\n]*\), 1000\)/)
  })

  it('imports distractionTickMs from core/demo', () => {
    expect(home).toMatch(/import\s*\{[^}]*\bdistractionTickMs\b[^}]*\}\s*from\s*'\.\.\/core\/demo'/)
  })
})

// R8: the webcam panel props are unchanged by Demo Mode.
describe('Home.tsx WebcamPanel props (R8)', () => {
  const tag = home.match(/<WebcamPanel\b[^>]*\/>/)?.[0] ?? ''

  it('renders WebcamPanel once', () => {
    expect(home.match(/<WebcamPanel\b/g)?.length).toBe(1)
    expect(tag).not.toBe('')
  })

  it.each(['open={consentOpen}', 'onConsent={onConsent}', 'onFocusChange={setFocus}'])('passes %s', (prop) => {
    expect(tag).toContain(prop)
  })

  it('does not pass DEMO to WebcamPanel', () => {
    expect(tag).not.toContain('DEMO')
  })
})

// R3, R7, R8: the demo files make no network, storage or camera calls.
describe.each(['../core/demo.ts', './demoMode.ts'])('%s has no side-effect APIs', (file) => {
  const text = read(file)
  it.each(['fetch(', 'WebSocket', 'localStorage', 'getUserMedia'])('does not contain %s', (word) => {
    expect(text).not.toContain(word)
  })
})
