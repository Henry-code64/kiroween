// T8 coverage review: requirements R1 to R9 against the tests from T4 to T7 and T9 to T12.
// Judged from the task descriptions, because shell calls were refused in this run.
//
// Not covered by any automated test:
// - R8: "Stopping returns to idle with the values unchanged" has no reducer test.
//   T10 only checks that running phases show no wheel.
// - R6: the 3px --lamp focus outline on both wheels (global :focus-visible) is not
//   asserted, and arrow-key changes are the browser's own scrolling (by hand, U1).
// - R5: the real 375x812 look (Start session fully visible without page scroll) is by hand (U1).
// - R9: only a source-text check exists (T6). Real focus movement is by hand (U1).
// - R4: "Start break" and "Skip break" dispatch results are not tested, only their text (T10).
//
// This file adds MinutesWheel markup tests for R1, R6 and R7.
import { createElement, createRef } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { MinutesWheel } from './MinutesWheel'

type Over = Partial<Parameters<typeof MinutesWheel>[0]>

const html = (over: Over = {}) =>
  renderToStaticMarkup(
    createElement(MinutesWheel, {
      value: 5,
      min: 1,
      max: 60,
      label: 'Break minutes',
      onChange: () => {},
      listRef: createRef<HTMLDivElement>(),
      ...over,
    }),
  )

const ids = (markup: string) => [...markup.matchAll(/ id="([^"]*)"/g)].map((m) => m[1])

describe('MinutesWheel markup', () => {
  it('uses wheel-<n> ids by default', () => {
    const m = html({ min: 1, max: 3, value: 2 })
    expect(ids(m)).toEqual(['wheel-1', 'wheel-2', 'wheel-3'])
    expect(m).toContain('aria-activedescendant="wheel-2"')
  })

  it('idPrefix changes option ids and aria-activedescendant', () => {
    const m = html({ idPrefix: 'break-wheel', min: 1, max: 3, value: 3 })
    expect(ids(m)).toEqual(['break-wheel-1', 'break-wheel-2', 'break-wheel-3'])
    expect(m).toContain('aria-activedescendant="break-wheel-3"')
    expect(m).not.toContain('id="wheel-')
  })

  it('two prefixes give no shared ids', () => {
    const a = ids(html({ idPrefix: 'study-wheel', min: 1, max: 10 }))
    const b = ids(html({ idPrefix: 'break-wheel', min: 1, max: 10 }))
    expect(new Set([...a, ...b]).size).toBe(a.length + b.length)
  })

  it('has no compact class by default', () => {
    expect(html()).not.toContain('wheel--compact')
    expect(html()).toContain('class="wheel"')
  })

  it('compact adds wheel--compact on the outer div', () => {
    expect(html({ compact: true })).toMatch(/^<div class="wheel wheel--compact">/)
  })

  it('sets role, aria-label and tabindex 0', () => {
    const m = html({ label: 'Study minutes' })
    expect(m).toContain('role="listbox"')
    expect(m).toContain('aria-label="Study minutes"')
    expect(m).toContain('tabindex="0"')
    expect(m).toContain('aria-disabled="false"')
  })

  it('disabled gives tabindex -1 and the disabled class', () => {
    const m = html({ disabled: true })
    expect(m).toContain('tabindex="-1"')
    expect(m).not.toContain('tabindex="0"')
    expect(m).toContain('wheel--disabled')
    expect(m).toContain('aria-disabled="true"')
  })

  it('marks only the current value as selected', () => {
    const m = html({ min: 1, max: 5, value: 4 })
    expect(m.split('aria-selected="true"').length - 1).toBe(1)
    expect(m).toMatch(/id="wheel-4" role="option" aria-selected="true"/)
  })

  it('renders one option per value from min to max', () => {
    expect(html({ min: 1, max: 120, value: 25 }).split('role="option"').length - 1).toBe(120)
  })
})
