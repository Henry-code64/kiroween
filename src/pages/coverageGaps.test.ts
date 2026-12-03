import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// Gap tests found by the T11 coverage review (R11.1, R12.4, R15, R20.2). Files are read as text.
const read = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8')
const strip = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '')

describe('R11.1: shop sidebar column', () => {
  const pages = strip(read('../styles/pages.css'))
  it('shows a 220px side list beside the grid, and one column on phones', () => {
    expect(pages).toMatch(/\.shop__body\s*\{[^{}]*grid-template-columns:\s*220px 1fr/)
    expect(pages).toMatch(/@media \(max-width: 767px\)\s*\{\s*\.shop__body\s*\{[^{}]*grid-template-columns:\s*1fr;/)
  })
})

describe('R12.4: Buy, Wear and Take off rules stay', () => {
  const shop = read('./Shop.tsx')
  it('dispatches buy and toggleWear', () => {
    expect(shop).toContain("dispatch({ type: 'buy', id: selected.id })")
    expect(shop).toContain("dispatch({ type: 'toggleWear', id: selected.id })")
  })
  it('shows Wear or Take off only for an owned, real accessory', () => {
    expect(shop).toContain("selected.real && selected.state === 'owned' && isAccessory")
    expect(shop).toContain('Take off ${selected.name.toLowerCase()}')
    expect(shop).toContain('Wear ${selected.name.toLowerCase()}')
  })
  it('enables Buy only for a real item in the default state', () => {
    expect(shop).toContain("disabled={!selected.real || selected.state !== 'default'}")
  })
})

describe('R15: sign-in keeps every mode and field', () => {
  const account = read('./Account.tsx')
  it('keeps the four modes and their titles', () => {
    for (const text of ["signIn: 'Sign in'", "signUp: 'Create account'", "reset: 'Reset password'", "newPassword: 'Choose a new password'"]) {
      expect(account).toContain(text)
    }
    for (const text of ["signIn: 'Sign in'", "signUp: 'Create account'", "reset: 'Send reset link'", "newPassword: 'Save password'"]) {
      expect(account).toContain(text)
    }
  })
  it('keeps the fields, autoComplete values and status lines', () => {
    expect(account).toContain('name="email" type="email" autoComplete="email" required')
    expect(account).toContain("autoComplete={mode === 'signIn' ? 'current-password' : 'new-password'}")
    expect(account.match(/role="status"/g)).toHaveLength(2)
  })
  it('keeps the buttons and renders nothing without Supabase', () => {
    expect(account).toContain('if (!cloud.enabled) return null')
    for (const text of ['New account', 'Forgot password', 'Back to sign in', 'Cancel']) expect(account).toContain(text)
  })
})

describe('R20.2: page rules set no outline and add no keyframes', () => {
  const pages = strip(read('../styles/pages.css'))
  it('has no outline and no @keyframes', () => {
    expect(pages).not.toMatch(/outline/)
    expect(pages).not.toMatch(/@keyframes/)
  })
})
