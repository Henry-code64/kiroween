import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync('src/styles/pages.css', 'utf8')

/** Body of the first rule block that follows `header` (an exact `@media ... {` line or selector). */
function block(source: string, header: string): string {
  const start = source.indexOf(header)
  expect(start, `missing: ${header}`).toBeGreaterThanOrEqual(0)
  let depth = 0
  for (let i = source.indexOf('{', start); i < source.length; i++) {
    if (source[i] === '{') depth++
    if (source[i] === '}' && --depth === 0) return source.slice(source.indexOf('{', start) + 1, i)
  }
  throw new Error(`unclosed: ${header}`)
}

describe('Home hero room fit', () => {
  it('phones and tablets size the room box to a whole-number scale of the 256x192 view', () => {
    const b = block(css, '@media (max-width: 1023px)')
    expect(b).toMatch(/width:\s*256px/) // scale 1
    expect(b).toMatch(/height:\s*192px/)
    expect(b).toMatch(/margin-inline:\s*auto/) // centred, no lopsided margin
    expect(b).toMatch(/box-sizing:\s*content-box/)
    const t = block(css, '@media (min-width: 600px) and (max-width: 1023px)\n{'.replace('\n{', ' {'))
    expect(t).toMatch(/width:\s*512px/) // scale 2
    expect(t).toMatch(/height:\s*384px/)
  })

  it('wide desktop gives the room column exactly scale 3 (768px) so it fills edge to edge', () => {
    const b = block(css, '@media (min-width: 1168px) {\n  .hero')
    expect(b).toMatch(/grid-template-columns:\s*minmax\(0,\s*1fr\)\s*768px/)
    expect(256 * 3).toBe(768)
  })

  it('room canvas fills its stage and stays pixelated', () => {
    const c = block(css, '.room-canvas {')
    expect(c).toMatch(/width:\s*100%/)
    expect(c).toMatch(/height:\s*100%/)
    expect(c).toMatch(/image-rendering:\s*pixelated/)
  })

  it('room-fit has no rounded corners, gradients or !important', () => {
    expect(css).not.toMatch(/!important/)
    expect(css).not.toMatch(/gradient\(/)
    expect(css).not.toMatch(/border-radius:\s*[1-9]/)
  })
})
