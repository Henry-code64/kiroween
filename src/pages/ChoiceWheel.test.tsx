import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ChoiceWheel } from './ChoiceWheel'

const options = [
  { value: 'off', label: 'Off' },
  { value: 'rain', label: 'Rain' },
]

describe('ChoiceWheel', () => {
  it('renders a labelled listbox with the selected option active', () => {
    const html = renderToStaticMarkup(
      <ChoiceWheel options={options} value="rain" label="Focus music" onChange={() => {}} idPrefix="music" />,
    )
    expect(html).toContain('role="listbox"')
    expect(html).toContain('aria-label="Focus music"')
    expect(html).toContain('aria-activedescendant="music-rain"')
    expect(html).toContain('id="music-off"')
    expect(html).toMatch(/id="music-rain"[^>]*aria-selected="true"|aria-selected="true"[^>]*id="music-rain"/)
    expect(html).toContain('wheel--compact')
  })
})
