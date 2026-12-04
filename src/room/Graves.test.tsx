import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { graveText } from '../core/graveyard'
import { Graves } from './Graves'

const graves = [
  { minutes: 25, at: Date.UTC(2026, 11, 3, 12) },
  { minutes: 1, at: Date.UTC(2026, 11, 4, 12) },
]

describe('Graves', () => {
  it('renders nothing without graves', () => {
    expect(renderToStaticMarkup(<Graves graves={[]} />)).toBe('')
    expect(renderToStaticMarkup(<Graves graves={undefined} />)).toBe('')
  })

  it('lists one labelled item per grave, with the text visually hidden', () => {
    const html = renderToStaticMarkup(<Graves graves={graves} />)
    expect(html).toContain('<ul class="graves" aria-label="Quit sessions">')
    expect(html.match(/<li class="grave"/g)).toHaveLength(2)
    for (const g of graves) {
      const text = graveText(g)
      expect(html).toContain(`title="${text}"`)
      expect(html).toContain(`<span class="visually-hidden">${text}</span>`)
    }
  })
})
