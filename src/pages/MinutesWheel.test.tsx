import { createRef } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { MinutesWheel } from './MinutesWheel'

const render = (extra: { idPrefix?: string; compact?: boolean } = {}) =>
  renderToStaticMarkup(
    <MinutesWheel value={2} min={1} max={3} label="Study minutes" onChange={() => {}} listRef={createRef()} {...extra} />,
  )

describe('MinutesWheel ids and compact option', () => {
  it('keeps wheel-<n> ids and the plain class by default', () => {
    const html = render()
    expect(html).toContain('id="wheel-1"')
    expect(html).toContain('aria-activedescendant="wheel-2"')
    expect(html).toContain('class="wheel"')
    expect(html).not.toContain('wheel--compact')
  })

  it('uses idPrefix for option ids and aria-activedescendant', () => {
    const html = render({ idPrefix: 'study-wheel' })
    expect(html).toContain('id="study-wheel-1"')
    expect(html).toContain('aria-activedescendant="study-wheel-2"')
    expect(html).not.toContain('id="wheel-')
  })

  it('adds wheel--compact when compact is true', () => {
    expect(render({ compact: true })).toContain('class="wheel wheel--compact"')
  })
})
