import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// The dialog is internal and needs a DOM, so this checks the source of the demo link.
const src = readFileSync(new URL('./Account.tsx', import.meta.url), 'utf8')

describe('Account demo link', () => {
  it('offers the demo, hidden when Demo Mode is on', () => {
    expect(src).toContain("import { DEMO } from './demoMode'")
    expect(src).toContain('Try the demo, no account needed')
    expect(src).toContain("location.assign(location.pathname + '?demo')")
    expect(src).toMatch(/!DEMO\s*&&/)
  })
})
