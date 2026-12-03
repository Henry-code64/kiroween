import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { SyncStatus } from '../core/cloudSave'
import { defaultSave } from '../core/save'
import type { CloudChoice } from '../pages/useCloud'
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

describe('AccountPanel choices (D1, R16)', () => {
  const device = { ...defaultSave(), coins: 50 }
  const online = { ...defaultSave(), coins: 200 }

  function renderChoice(choice: CloudChoice, status: SyncStatus) {
    return renderToStaticMarkup(
      createElement(AccountPanel, {
        status, signedIn: true, email: null, message: null, online: true,
        onSignIn: noop, onSignOut: noop, choice, device, onChoose: noop,
      }),
    )
  }

  it('shows both saves side by side with one button each, before the status line', () => {
    const html = renderChoice({ kind: 'conflict', online, updatedAt: '2026-12-03T00:00:00Z', otherAccount: false }, 'conflict')
    expect(html).toContain('Coins: 50')
    expect(html).toContain('Coins: 200')
    expect(html).toContain('Last change: 2026-12-03 00:00 UTC')
    expect(html).toContain("Use this device&#x27;s save")
    expect(html).toContain('Use online save')
    expect(html).not.toContain('btn--primary')
    expect(html).not.toContain('came from another account')
    expect(html.indexOf('Use online save')).toBeLessThan(html.indexOf('role="status"'))
  })

  it('says so when the device progress came from another account', () => {
    const html = renderChoice({ kind: 'conflict', online, updatedAt: 'u', otherAccount: true }, 'conflict')
    expect(html).toContain('came from another account')
  })

  it('offers the two owner answers, safe one first', () => {
    const html = renderChoice({ kind: 'owner' }, 'ask-owner')
    expect(html.indexOf('Use this device&#x27;s progress')).toBeGreaterThan(-1)
    expect(html.indexOf('Use this device&#x27;s progress')).toBeLessThan(html.indexOf('Start fresh'))
  })

  it('shows a non-date change time as given instead of failing', () => {
    const html = renderChoice({ kind: 'conflict', online, updatedAt: 'not-a-date', otherAccount: false }, 'conflict')
    expect(html).toContain('Last change: not-a-date')
  })

  it('shows no choice when none is waiting', () => {
    expect(render('conflict', { signedIn: true })).not.toContain('account__choices')
  })
})

describe('AccountPanel logout (D2)', () => {
  function renderLogout(logout: { unsynced: boolean } | null) {
    return renderToStaticMarkup(
      createElement(AccountPanel, {
        status: 'synced', signedIn: true, email: 'a@b.co', message: null, online: true,
        onSignIn: noop, onSignOut: noop, logout, onLogout: noop, onCancelLogout: noop,
      }),
    )
  }

  it('shows Sign out until the player asks to sign out', () => {
    const html = renderLogout(null)
    expect(html).toContain('Sign out')
    expect(html).not.toContain('Clear this device')
  })

  it('offers keep first, then clear, then cancel', () => {
    const html = renderLogout({ unsynced: false })
    const keep = html.indexOf('Keep progress on this device')
    const clear = html.indexOf('Clear this device')
    expect(keep).toBeGreaterThan(-1)
    expect(keep).toBeLessThan(clear)
    expect(clear).toBeLessThan(html.indexOf('Cancel sign out'))
    expect(html).not.toContain('not saved online yet')
  })

  it('warns before clearing when the last change is not online', () => {
    const html = renderLogout({ unsynced: true })
    expect(html).toContain('not saved online yet')
    expect(html.indexOf('not saved online yet')).toBeLessThan(html.indexOf('Clear this device'))
    expect(html).toContain('aria-describedby="account-logout-note"')
  })
})
