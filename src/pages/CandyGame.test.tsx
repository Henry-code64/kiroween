import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { CandyGame } from './CandyGame'

describe('CandyGame', () => {
  const html = renderToString(<CandyGame paused={false} reduced={false} awarded={0} onCoins={() => {}} onClose={() => {}} />)

  it('renders a labelled section with a focusable canvas', () => {
    expect(html).toContain('class="candy"')
    expect(html).toContain('aria-label="Candy catch"')
    expect(html).toContain('<canvas')
    expect(html).toContain('tabindex="0"')
  })

  it('shows a score line and a Close button', () => {
    expect(html).toContain('Caught: 0')
    expect(html).toMatch(/<button[^>]*>Close<\/button>/)
  })
})
