import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { WebcamPanel } from './WebcamPanel'

const render = (open: boolean) =>
  renderToStaticMarkup(
    createElement(WebcamPanel, {
      open,
      timerActive: false,
      onOpenChange: () => {},
      onConsent: () => {},
    }),
  )

const source = readFileSync(new URL('./WebcamPanel.tsx', import.meta.url), 'utf8')

describe('WebcamPanel setup box', () => {
  it('is closed until opened, with only the setup button', () => {
    const html = render(false)
    expect(html).toContain('Set up webcam')
    expect(html).not.toContain('webcam__panel')
  })

  it('opens as a labelled group with the heading and three bullets', () => {
    const html = render(true)
    expect(html).toContain('role="group"')
    expect(html).toContain('aria-labelledby=')
    expect(html).not.toContain('role="dialog"')
    expect(html).toContain('<h3')
    expect(html).toContain('Use your camera to check focus?')
    expect(html).toContain('class="webcam__list"')
    expect(html).toContain('Video is checked on this device only.')
    expect(html).toContain('Nothing is recorded, saved or sent.')
    expect(html).toContain('Only a label like &quot;Focused&quot; is used, and it is never kept.')
    expect(html.match(/<li/g)).toHaveLength(3)
  })

  it('offers both buttons and shows no alert before an error', () => {
    const html = render(true)
    expect(html).toContain('Allow camera')
    expect(html).toContain('Start without webcam')
    expect(html).not.toContain('role="alert"')
  })
})

describe('WebcamPanel source', () => {
  it('has the asking, error, loading and failed texts', () => {
    expect(source).toContain('Waiting for your browser…')
    expect(source).toContain('Try again')
    expect(source).toContain('notice notice--error')
    expect(source).toContain('Camera blocked or not found. Allow it in your browser settings, or study without it.')
    expect(source).toContain('Loading focus check…')
    expect(source).toContain(
      'Focus check could not load. Studying still works. If you are offline, reconnect and turn the camera off and on.',
    )
  })

  it('disables the allow button while asking and keeps the decline button always', () => {
    expect(source).toContain("disabled={status === 'asking'}")
    expect(source).toContain("status === 'error' ? 'Try again'")
    expect(source).toContain('<Button onClick={turnOff}>Start without webcam</Button>')
  })

  it('moves focus to Allow camera on open and back to Set up webcam on Escape', () => {
    expect(source).toContain('allowButton.current?.focus()')
    expect(source).toContain('setupButton.current?.focus()')
    expect(source).toContain('onOpenChange(false)')
  })

  it('asks the browser only inside allow, after the explanation', () => {
    const uses = source.match(/getUserMedia/g) ?? []
    expect(uses).toHaveLength(1)
    expect(source.indexOf('getUserMedia')).toBeGreaterThan(source.indexOf('const allow'))
  })

  it('handles Escape and keeps the camera logic', () => {
    expect(source).toContain('Escape')
    expect(source).toContain('request.current++')
    expect(source).toContain('useEffect(() => stop, [])')
    expect(source).toContain('[timerActive]')
  })
})
