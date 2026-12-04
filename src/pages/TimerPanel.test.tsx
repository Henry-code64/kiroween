import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { displaySeconds, initTimer } from '../core/timer'
import { TimerPanel } from './TimerPanel'
import type { TimerController } from './useTimer'

const controller = (): TimerController => {
  const timer = initTimer()
  return { timer, dispatch: () => {}, nowMs: 0, remainingSec: displaySeconds(timer, 0), finishCount: 0 }
}

describe('TimerPanel minutes wheel wording', () => {
  it('shows a visible Minutes label and a hint above the wheel', () => {
    const html = renderToStaticMarkup(<TimerPanel timer={controller()} />)
    const label = html.indexOf('>Minutes<')
    const hint = html.indexOf('Scroll the wheel to set minutes')
    expect(label).toBeGreaterThan(-1)
    expect(hint).toBeGreaterThan(label)
    expect(hint).toBeLessThan(html.indexOf('role="listbox"'))
  })

  it('says what the Custom button does', () => {
    const html = renderToStaticMarkup(<TimerPanel timer={controller()} />)
    expect(html).toContain('Custom')
    expect(html).toContain('set study and break')
  })
})

describe('TimerPanel webcam slot', () => {
  it('shows the webcam content inside the panel, right after Start session', () => {
    const html = renderToStaticMarkup(<TimerPanel timer={controller()} webcam={<p>WEBCAM-NOTE</p>} />)
    const start = html.indexOf('Start session')
    const note = html.indexOf('WEBCAM-NOTE')
    expect(start).toBeGreaterThan(-1)
    expect(note).toBeGreaterThan(start)
    expect(note).toBeLessThan(html.lastIndexOf('</section>'))
  })
})
