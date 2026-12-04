import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const src = readFileSync(join(__dirname, 'Home.tsx'), 'utf8')

describe('Home wires the angry alert (T8: R9, R12, R16)', () => {
  it('imports useAngryAlert from ./useAngryAlert', () => {
    expect(src).toMatch(/import\s*\{\s*useAngryAlert\s*\}\s*from\s*'\.\/useAngryAlert'/)
  })

  it('calls the hook with mood === angry and studying, after mood is computed', () => {
    const call = "const { shaking } = useAngryAlert(mood === 'angry', studying)"
    expect(src).toContain(call)
    expect(src.indexOf('const mood =')).toBeGreaterThan(-1)
    expect(src.indexOf(call)).toBeGreaterThan(src.indexOf('const mood ='))
  })

  it('calls the hook exactly once', () => {
    expect(src.match(/useAngryAlert\(/g)).toHaveLength(1)
  })

  it('sets data-shake on the main.home element', () => {
    expect(src).toContain(`<main id="main" className="home" data-shake={shaking ? '' : undefined}>`)
  })

  it('uses data-shake on no other element', () => {
    expect(src.match(/data-shake/g)).toHaveLength(1)
  })

  it('shake attribute is absent when not shaking (undefined, not "false")', () => {
    expect(src).toMatch(/data-shake=\{shaking \? '' : undefined\}/)
  })
})
