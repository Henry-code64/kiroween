import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { defaultSave } from '../core/save'
import { HeroBar, HeroStatus, WebcamSlot, isFirstVisit, showTimerPill } from './HomeParts'

const status = (over: Partial<Parameters<typeof HeroStatus>[0]> = {}) =>
  renderToStaticMarkup(createElement(HeroStatus, { phase: 'idle', time: '25:00', label: 'not started', coins: 0, gift: null, ...over }))

describe('showTimerPill', () => {
  it('is false when idle and true for study and break', () => {
    expect(showTimerPill('idle')).toBe(false)
    expect(showTimerPill('study')).toBe(true)
    expect(showTimerPill('break')).toBe(true)
  })
})

describe('isFirstVisit', () => {
  it('is true only with no exp', () => {
    expect(isFirstVisit({ ...defaultSave(), exp: 0 })).toBe(true)
    expect(isFirstVisit({ ...defaultSave(), exp: 5 })).toBe(false)
  })
})

describe('HeroStatus', () => {
  it('idle has no timer pill and shows the coins', () => {
    const html = status({ coins: 0 })
    expect(html).not.toContain('role="timer"')
    expect(html).toContain('0 coins')
    expect(html).not.toContain('coin-pop')
  })

  it('shows 130 coins', () => {
    expect(status({ coins: 130 })).toContain('130 coins')
  })

  it('running shows the pill with its label', () => {
    const html = status({ phase: 'study', time: '12:34', label: 'studying' })
    expect(html).toContain('role="timer"')
    expect(html).toContain('Timer 12:34, studying')
  })

  it('shows a coin-pop only with a gift', () => {
    expect(status({ gift: null })).not.toContain('coin-pop')
    const html = status({ gift: { earned: 12 } })
    expect(html).toContain('coin-pop')
    expect(html).toContain('+12')
  })
})

describe('HeroBar and WebcamSlot', () => {
  it('HeroBar puts actions and status in the bar', () => {
    const html = renderToStaticMarkup(createElement(HeroBar, { actions: createElement('i', null, 'A'), status: createElement('b', null, 'S') }))
    expect(html).toContain('class="hero__bar"')
    expect(html).toContain('hero__actions')
    expect(html).toContain('hero__status')
    expect(html).not.toContain('absolute')
  })

  it('WebcamSlot shows the privacy line before its children', () => {
    const html = renderToStaticMarkup(createElement(WebcamSlot, null, createElement('span', null, 'CHILD')))
    expect(html).toContain('The webcam is optional.')
    expect(html).toContain('checks whether you are focused')
    expect(html).toContain('No video is sent or saved.')
    expect(html).toContain('small muted')
    expect(html.indexOf('optional')).toBeLessThan(html.indexOf('CHILD'))
  })
})
