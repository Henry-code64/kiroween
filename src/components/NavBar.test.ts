import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { NavBar, pageTitle } from './NavBar'

const render = (page: 'home' | 'shop') =>
  renderToStaticMarkup(createElement(NavBar, { page, onNavigate: () => {}, account: createElement('span', { id: 'acct' }, 'slot') }))

describe('NavBar', () => {
  it('puts the skip link before the header', () => {
    const html = render('home')
    const skip = html.indexOf('class="skip-link"')
    expect(skip).toBe(html.indexOf('<a ') + 3)
    expect(html).toContain('href="#main"')
    expect(html).toContain('Skip to main content')
    expect(skip).toBeLessThan(html.indexOf('<header'))
  })

  it('marks exactly one link as the current page', () => {
    for (const page of ['home', 'shop'] as const) {
      expect(render(page).match(/aria-current="page"/g)?.length).toBe(1)
    }
  })

  it('still renders the account slot', () => {
    expect(render('home')).toContain('id="acct"')
  })
})

describe('pageTitle', () => {
  it('names each page', () => {
    expect(pageTitle('home')).toBe('Study Slime')
    expect(pageTitle('shop')).toBe('Shop · Study Slime')
  })
})

describe('App.tsx wiring', () => {
  const app = readFileSync(fileURLToPath(new URL('../App.tsx', import.meta.url)), 'utf8')
  it('sets the document title from pageTitle', () => {
    expect(app).toContain('document.title = pageTitle(page)')
  })
  it('passes onNavigate to Shop', () => {
    expect(app).toContain('<Shop store={store} onNavigate={setPage} />')
  })
  it('keeps the account slot in the nav', () => {
    expect(app).toContain('account={<Account cloud={cloud} />}')
  })
})

describe('Account.tsx privacy note', () => {
  const src = readFileSync(fileURLToPath(new URL('../pages/Account.tsx', import.meta.url)), 'utf8')
  it('comes before the first label', () => {
    const note = src.indexOf('Optional. We store your progress and your sign-in email. We never send or save anything from your camera.')
    expect(note).toBeGreaterThan(-1)
    expect(src.lastIndexOf('<p className="small muted">', note)).toBeGreaterThan(-1)
    expect(note).toBeLessThan(src.indexOf('<label>'))
  })
})
