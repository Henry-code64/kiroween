import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { SyncStatus } from '../core/cloudSave'
import { AccountPanel, statusText } from './AccountPanel'

const noop = () => {}

function render(status: SyncStatus, extra: { email?: string | null; signedIn?: boolean; message?: string | null; online?: boolean } = {}) {
  return renderToStaticMarkup(
    createElement(AccountPanel, {
      status,
      signedIn: extra.signedIn ?? false,
      email: extra.email ?? null,
      message: extra.message ?? null,
      online: extra.online ?? true,
      onSignIn: vi.fn(),
      onSignOut: noop,
    }),
  )
}

describe('AccountPanel', () => {
  it('renders nothing when the status is off', () => {
    expect(render('off')).toBe('')
  })

  it('shows the privacy note before the sign-in button (R14)', () => {
    const html = render('signed-out')
    expect(html).toContain('account__note')
    expect(html.indexOf('account__note')).toBeLessThan(html.indexOf('<button'))
    expect(html).toContain('never send or save anything from your camera')
  })

  it('keeps one role="status" element, last in the panel', () => {
    for (const status of ['signed-out', 'checking', 'synced', 'offline', 'error', 'invalid', 'conflict', 'ask-owner'] as const) {
      const html = render(status, { signedIn: status !== 'signed-out' })
      expect(html.match(/role="status"/g)).toHaveLength(1)
      expect(html.indexOf('role="status"')).toBeGreaterThan(html.lastIndexOf('<button'))
    }
  })

  it('has a labelled email field and a verb-first sign-in button when signed out', () => {
    const html = render('signed-out')
    expect(html).toContain('for="account-email"')
    expect(html).toContain('id="account-email"')
    expect(html).toContain('type="email"')
    expect(html).toContain('Send sign-in link')
    expect(html).not.toContain('Sign out')
  })

  it('disables the field and button while offline (R15)', () => {
    const html = render('offline')
    expect(html).toMatch(/<input[^>]*disabled/)
    expect(html).toMatch(/<button[^>]*disabled[^>]*>Send sign-in link/)
    expect(html).toContain('account__status--offline')
    expect(html).toContain('You are offline. Your progress is saved on this device.')
  })

  it('disables sign-in with a reason when the browser is offline and signed out (R15)', () => {
    const html = render('signed-out', { online: false })
    expect(html).toMatch(/<input[^>]*disabled/)
    expect(html).toMatch(/<button[^>]*disabled[^>]*>Send sign-in link/)
    expect(html).toContain('You are offline. Your progress is saved on this device.')
    expect(html).toContain('account__status--offline')
    expect(html).toContain('aria-describedby="account-status"')
  })

  it('does not let a one-off message hide a sync status', () => {
    const html = render('conflict', { signedIn: true, message: 'Check your email for the sign-in link.' })
    expect(html).not.toContain('Check your email')
    expect(html).toContain('Your online save and this device differ.')
  })

  it('does not disable sign-in when online', () => {
    expect(render('signed-out')).not.toContain('disabled')
  })

  it('shows the user and a sign-out button when signed in', () => {
    const html = render('synced', { signedIn: true, email: 'a@b.co' })
    expect(html).toContain('Signed in as a@b.co')
    expect(html).toContain('Sign out')
    expect(html).not.toContain('account-email')
    expect(html).toContain('account__status--synced')
    expect(html).toContain('Saved online')
  })

  it('shows a plain line when signed in without an email', () => {
    expect(render('synced', { signedIn: true })).toContain('Signed in')
  })

  it('maps statuses to modifiers', () => {
    expect(render('error', { signedIn: true })).toContain('account__status--error')
    expect(render('invalid', { signedIn: true })).toContain('account__status--error')
    expect(render('conflict', { signedIn: true })).toContain('account__status--conflict')
    expect(render('ask-owner', { signedIn: true })).toContain('account__status--conflict')
    expect(render('checking', { signedIn: true })).not.toMatch(/account__status--/)
    expect(render('signed-out')).not.toMatch(/account__status--/)
  })

  it('has non-empty status text for every status, never colour alone', () => {
    for (const s of ['signed-out', 'checking', 'synced', 'offline', 'error', 'invalid', 'conflict', 'ask-owner'] as const) {
      expect(statusText(s).length).toBeGreaterThan(0)
    }
  })

  it('shows a sign-in message in the status line when given', () => {
    const html = render('signed-out', { message: 'Check your email for the sign-in link.' })
    expect(html).toContain('Check your email for the sign-in link.')
    expect(html.match(/role="status"/g)).toHaveLength(1)
  })

  it('escapes the email', () => {
    const html = render('synced', { signedIn: true, email: '<b>x</b>@a.co' })
    expect(html).not.toContain('<b>x</b>')
  })
})
