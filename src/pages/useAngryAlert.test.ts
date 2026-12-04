import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const src = readFileSync(fileURLToPath(new URL('./useAngryAlert.ts', import.meta.url)), 'utf8')
const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')

describe('useAngryAlert.ts source (T6)', () => {
  it('exports useAngryAlert(angry, studying) returning { shaking }', () => {
    expect(code).toMatch(
      /export function useAngryAlert\(angry: boolean, studying: boolean\): \{ shaking: boolean \}/,
    )
  })

  it('imports only react, the core alert module and the tone', () => {
    const imports = [...code.matchAll(/from\s+['"]([^'"]+)['"]/g)].map((m) => m[1])
    expect(imports.sort()).toEqual(['../core/angryAlert', './angrySound', 'react'])
  })

  it('does not use DEMO, useGame, cloud, storage or network (R14, R17)', () => {
    for (const bad of ['DEMO', 'useGame', 'cloud', 'localStorage', 'sessionStorage', 'fetch(', 'dispatch(']) {
      expect(code, bad).not.toContain(bad)
    }
  })

  it('keeps state in a ref and uses Date.now() for nowMs', () => {
    expect(code).toContain('useRef<AlertState>(initialAlertState)')
    expect(code).toMatch(/nowMs: Date\.now\(\)/)
    expect(code).toContain('stepAlert(stateRef.current')
  })

  it('runs a 250 ms interval only while angry && studying', () => {
    expect(code).toContain('const TICK_MS = 250')
    expect(code).toContain('const active = angry && studying')
    expect(code.match(/setInterval\(/g)?.length).toBe(1)
    const activeGuard = code.indexOf('if (!active)')
    expect(activeGuard).toBeGreaterThan(-1)
    expect(code.indexOf('setInterval(')).toBeGreaterThan(activeGuard)
    expect(code).toMatch(/\[angry, studying\]\)/)
  })

  it('reads reduced motion with matchMedia and lets shouldShake decide the shake', () => {
    expect(code).toContain("window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false")
    expect(code).toContain('shouldShake(true, reduced)')
    expect(code).toContain('SHAKE_MS')
  })

  it('plays the tone on every play, outside the shouldShake branch', () => {
    const shakeBranch = code.slice(code.indexOf('if (shouldShake'), code.indexOf('playAngryTone()'))
    expect(code).toContain('playAngryTone()')
    // the tone call comes after the shake block closes
    expect(shakeBranch.match(/\{/g)?.length).toBe(shakeBranch.match(/\}/g)?.length ?? -1)
  })

  it('stops the tone, clears interval and timer when the run ends and on unmount', () => {
    expect(code).toContain('stopToneRef.current?.()')
    expect(code).toContain('clearInterval(id)')
    expect(code).toContain('clearTimeout(shakeTimerRef.current)')
    expect(code).toContain('setShaking(false)')
    expect(code).toMatch(/return \(\) => \{\s*clearInterval\(id\)\s*endRun\(\)\s*\}/)
    expect(code).toMatch(/if \(!active\) \{\s*endRun\(\)\s*return\s*\}/)
  })

  it('has no await', () => {
    expect(code).not.toMatch(/\bawait\b/)
  })
})
