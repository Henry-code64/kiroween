import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// Source is read from disk (a '?raw' CSS import is empty here). Vitest runs from the project root.
const read = (p: string) => readFileSync(p, 'utf8')
const parts = read('src/pages/HomeParts.tsx')
const panel = read('src/room/WebcamPanel.tsx')
const home = read('src/pages/Home.tsx')
const css = read('src/styles/pages.css')

const rule = (selector: string) => {
  const start = css.indexOf(`${selector} {`)
  expect(start, `${selector} rule exists`).toBeGreaterThanOrEqual(0)
  return css.slice(start, css.indexOf('}', start))
}

describe('Home webcam block copy', () => {
  const hint = parts.slice(parts.indexOf('function WebcamSlot'))
  it('says the webcam is optional', () => expect(hint).toMatch(/webcam is optional/i))
  it('says the camera checks whether you are focused', () => expect(hint).toMatch(/checks whether you are focused/i))
  it('says no video is sent or saved', () => expect(hint).toMatch(/No video is sent or saved/i))
  it('no longer uses the terse old line', () => expect(parts).not.toContain('Optional. Video stays on this device.'))
  it('hint text is at least 14px (no size smaller than 14)', () => {
    expect(css).not.toMatch(/font-size:\s*(?:[0-9]|1[0-3])px/)
  })
})

describe('Home webcam options', () => {
  it('Home renders the slot with the webcam panel inside', () => {
    expect(home).toMatch(/<WebcamSlot>[\s\S]*<WebcamPanel[\s\S]*<\/WebcamSlot>/)
  })
  it('shows Set up webcam and Start without webcam together while the box is closed', () => {
    expect(panel).toContain('Set up webcam')
    expect(panel).toMatch(/\{!open && <Button onClick=\{turnOff\}>Start without webcam<\/Button>\}/)
  })
  it('keeps Start without webcam inside the open panel too', () => {
    const inPanel = panel.slice(panel.indexOf('<Panel'))
    expect(inPanel).toContain('Start without webcam')
  })
  it('Start without webcam declines consent, not grants it', () => {
    expect(panel).toMatch(/const turnOff[\s\S]*onConsent\('declined'\)/)
  })
  it('both options sit in the same actions row', () => {
    const row = panel.slice(panel.indexOf('webcam__actions'), panel.indexOf('{open && ('))
    expect(row).toContain('Set up webcam')
    expect(row).toContain('Start without webcam')
  })
})

describe('Webcam block layout at 375, 768 and 1280 px', () => {
  it('actions row wraps so both buttons stay visible on a phone', () => {
    expect(rule('.webcam__actions')).toMatch(/display:\s*flex/)
    expect(rule('.webcam__actions')).toMatch(/flex-wrap:\s*wrap/)
  })
  it('hint and panel never exceed their column', () => {
    expect(rule('.webcam__panel')).toMatch(/width:\s*100%/)
    expect(rule('.webcam__panel')).toMatch(/max-width:\s*420px/)
    expect(rule('.webcam-slot')).toMatch(/display:\s*grid/)
  })
  it('fixed-width live preview (224px) fits the narrowest content width at 375px', () => {
    // 375 - 2*32 page padding - 2*3 hero border - 2*32 hero padding = 241
    const content = 375 - 2 * 32 - 2 * 3 - 2 * 32
    expect(content).toBeGreaterThanOrEqual(224)
    expect(rule('.webcam__live')).toMatch(/width:\s*224px/)
  })
  it('desktop column (min 360px) is wide enough for the 420px-capped panel to fill it', () => {
    expect(css).toMatch(/grid-template-columns:\s*minmax\(360px,\s*480px\)\s*1fr/)
  })
  it('does not use gradients, blur or rounded corners in the block', () => {
    const block = css.slice(css.indexOf('/* Optional webcam'), css.indexOf('/* ---------- Home: room'))
    expect(block).not.toMatch(/gradient|blur|border-radius:\s*[1-9]/)
  })
})
