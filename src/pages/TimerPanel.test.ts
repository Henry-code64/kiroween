import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { initTimer } from '../core/timer'
import type { TimerState } from '../core/timer'
import { TimerPanel } from './TimerPanel'
import type { TimerController } from './useTimer'

const MUSIC_WHEEL = /<div class="timer__wheel"><span[^>]*>Focus music<\/span>.*?<\/div><\/div><\/div>(?=<p)/

/** Markup without the Focus music wheel, so the minutes-wheel checks below count only minutes wheels. */
function html(over: Partial<TimerState> = {}, initialCustom?: boolean, study = 25, rest = 5): string {
  return rawHtml(over, initialCustom, study, rest).replace(MUSIC_WHEEL, '')
}

function rawHtml(over: Partial<TimerState> = {}, initialCustom?: boolean, study = 25, rest = 5): string {
  const timer = { ...initTimer(study, rest), ...over }
  const controller = {
    timer,
    dispatch: () => {},
    nowMs: 0,
    remainingSec: timer.studyMinutes * 60,
    finishCount: 0,
  } as TimerController
  return renderToStaticMarkup(createElement(TimerPanel, { timer: controller, initialCustom }))
}

const listboxes = (h: string) => [...h.matchAll(/role="listbox"/g)].length
const label = (h: string, l: string) => h.includes(`aria-label="${l}"`)
/** aria-pressed value of the button whose text starts with `text`. */
function pressed(h: string, text: string): string | undefined {
  const buttons = [...h.matchAll(/<button[^>]*>.*?<\/button>/g)].map((m) => m[0])
  const b = buttons.find((x) => x.replace(/<[^>]+>/g, '').startsWith(text))
  return b?.match(/aria-pressed="(true|false)"/)?.[1]
}

describe('TimerPanel Custom view (R1, R6)', () => {
  const h = html({}, true)

  it('shows two listboxes named Study minutes and Break minutes', () => {
    expect(listboxes(h)).toBe(2)
    expect(label(h, 'Study minutes')).toBe(true)
    expect(label(h, 'Break minutes')).toBe(true)
  })

  it('shows both visible labels', () => {
    expect(h).toContain('>Study minutes</span>')
    expect(h).toContain('>Break minutes</span>')
  })

  it('makes both wheels reachable with Tab', () => {
    expect([...h.matchAll(/role="listbox"[^>]*tabindex="0"|tabindex="0"[^>]*role="listbox"/g)]).toHaveLength(2)
  })

  it('puts Start session before both wheels, study before break', () => {
    const start = h.indexOf('Start session')
    const study = h.indexOf('aria-label="Study minutes"')
    const brk = h.indexOf('aria-label="Break minutes"')
    expect(start).toBeGreaterThan(-1)
    expect(start).toBeLessThan(study)
    expect(study).toBeLessThan(brk)
  })

  it('marks the side column data-custom, uses compact wheels and the custom hint', () => {
    expect(h).toMatch(/class="timer__side" data-custom=""/)
    expect([...h.matchAll(/wheel--compact/g)]).toHaveLength(2)
    expect(h).toContain('timer__wheels')
    expect(h).toContain('Scroll each wheel to set study and break minutes.')
  })

  it('keeps readout, presets and Custom', () => {
    expect(h).toContain('timer__readout')
    expect(h).toContain('25 / 5')
    expect(h).toContain('55 / 15')
    expect(pressed(h, 'Custom')).toBe('true')
  })
})

describe('TimerPanel preset view (R3)', () => {
  it('shows one study wheel, no data-custom, when a preset was chosen', () => {
    const h = html({}, false)
    expect(listboxes(h)).toBe(1)
    expect(label(h, 'Study minutes')).toBe(true)
    expect(h).not.toContain('data-custom')
    expect(h).not.toContain('wheel--compact')
  })

  it('Custom open at 25/5: Custom pressed, 25/5 not', () => {
    const h = html({}, true)
    expect(pressed(h, 'Custom')).toBe('true')
    expect(pressed(h, '25 / 5')).toBe('false')
    expect(pressed(h, '55 / 15')).toBe('false')
  })

  it('Custom closed at 25/5: 25/5 pressed, Custom not', () => {
    const h = html({}, false)
    expect(pressed(h, 'Custom')).toBe('false')
    expect(pressed(h, '25 / 5')).toBe('true')
    expect(pressed(h, '55 / 15')).toBe('false')
  })

  it('Custom closed at 55/15: 55/15 pressed only', () => {
    const h = html({}, false, 55, 15)
    expect(pressed(h, '55 / 15')).toBe('true')
    expect(pressed(h, '25 / 5')).toBe('false')
    expect(pressed(h, 'Custom')).toBe('false')
  })

  it('Custom closed at 30/5: Custom pressed, no preset pressed', () => {
    const h = html({}, false, 30, 5)
    expect(pressed(h, 'Custom')).toBe('true')
    expect(pressed(h, '25 / 5')).toBe('false')
    expect(pressed(h, '55 / 15')).toBe('false')
  })

  it('defaults: Custom open when values match no preset, closed when they match', () => {
    expect(listboxes(html({}, undefined, 30, 5))).toBe(2)
    expect(listboxes(html({}, undefined, 25, 5))).toBe(1)
  })

  it('does not match a preset on only one value (25/10, 30/15)', () => {
    expect(pressed(html({}, false, 25, 10), 'Custom')).toBe('true')
    expect(pressed(html({}, false, 25, 10), '25 / 5')).toBe('false')
    expect(pressed(html({}, false, 55, 5), '55 / 15')).toBe('false')
  })
})

describe('TimerPanel break step (R4)', () => {
  const h = html({ breakPending: true }, true)

  it('shows only the Break minutes wheel, even if Custom was open', () => {
    expect(listboxes(h)).toBe(1)
    expect(label(h, 'Break minutes')).toBe(true)
    expect(label(h, 'Study minutes')).toBe(false)
  })

  it('shows Start break and Skip break, no presets, no data-custom', () => {
    expect(h).toContain('Start break')
    expect(h).toContain('Skip break')
    expect(h).not.toContain('Start session')
    expect(h).not.toContain('class="presets"')
    expect(h).not.toContain('data-custom')
  })

  it('puts the break wheel before the buttons', () => {
    expect(h.indexOf('aria-label="Break minutes"')).toBeLessThan(h.indexOf('Start break'))
  })
})

describe('TimerPanel running phases (R8)', () => {
  const endsAtMs = 60_000
  for (const [name, over] of [
    ['study', { phase: 'study', endsAtMs }],
    ['study paused', { phase: 'study', paused: true, pausedRemainingSec: 100 }],
    ['break', { phase: 'break', endsAtMs }],
    ['break paused', { phase: 'break', paused: true, pausedRemainingSec: 30 }],
  ] as const) {
    it(`shows no wheel while ${name}, even with initialCustom`, () => {
      const h = html({ ...over }, true)
      expect(listboxes(h)).toBe(0)
      expect(h).not.toContain('data-custom')
      expect(h).not.toContain('class="presets"')
    })
  }

  it('shows pause and stop buttons while studying', () => {
    const h = html({ phase: 'study', endsAtMs }, true)
    expect(h).toContain('Pause session')
    expect(h).toContain('Stop session')
  })

  it('keeps the stop dialog in the markup', () => {
    expect(html({ phase: 'study', endsAtMs })).toContain('Stop without coins')
  })
})

describe('TimerPanel webcam note and buttons sit inside the panel (P2)', () => {
  const NOTE = 'The webcam is optional. It checks whether you are focused while you study. No video is sent or saved.'
  const webcam = createElement(
    'div',
    { className: 'webcam-host' },
    createElement('p', null, NOTE),
    createElement('button', null, 'Set up webcam'),
    createElement('button', null, 'Start without webcam'),
  )
  function withWebcam(over: Partial<TimerState> = {}, custom?: boolean): string {
    const timer = { ...initTimer(25, 5), ...over }
    const controller = { timer, dispatch: () => {}, nowMs: 0, remainingSec: 1500, finishCount: 0 } as TimerController
    return renderToStaticMarkup(createElement(TimerPanel, { timer: controller, initialCustom: custom, webcam }))
  }
  const inPanel = (h: string) => h.slice(h.indexOf('<section'), h.lastIndexOf('</section>'))

  for (const custom of [false, true]) {
    it(`puts the note and both buttons inside the panel right after Start session (custom=${custom})`, () => {
      const h = withWebcam({}, custom)
      const panel = inPanel(h)
      const start = panel.indexOf('Start session')
      expect(start).toBeGreaterThan(-1)
      for (const t of [NOTE, 'Set up webcam', 'Start without webcam']) {
        expect(panel.indexOf(t), t).toBeGreaterThan(start)
      }
      // Nothing but the start button's own wrapper sits between Start session and the webcam block.
      const between = panel.slice(start, panel.indexOf('webcam-host'))
      expect(between).not.toContain('listbox')
      expect(between).not.toContain('<h2')
    })
  }

  it('keeps the webcam block still visible while a session runs', () => {
    expect(inPanel(withWebcam({ phase: 'study', endsAtMs: 60_000 }))).toContain('Start without webcam')
  })

  it('renders fine with no webcam prop', () => {
    expect(html()).toContain('Start session')
  })
})

describe('Home wires the webcam into the timer panel (P2)', () => {
  const read = (f: string) => readFileSync(fileURLToPath(new URL(f, import.meta.url)), 'utf8')
  const home = read('./Home.tsx')

  it('passes WebcamHost to TimerPanel as the webcam prop', () => {
    expect(home).toMatch(/<TimerPanel[^>]*webcam=\{<WebcamHost host=\{webcamHost\} \/>\}/)
  })

  it('does not render a second WebcamHost outside the panel unless editing', () => {
    expect(home.match(/<WebcamHost/g)).toHaveLength(2)
    expect(home).toContain('{editing && <WebcamHost host={webcamHost} />}')
  })

  it('keeps the note wording and both button labels', () => {
    const parts = read('./HomeParts.tsx')
    expect(parts).toContain('The webcam is optional. It checks whether you are focused while you study. No video is sent or saved.')
    const cam = read('../room/WebcamPanel.tsx')
    expect(cam).toContain('Set up webcam')
    expect(cam).toContain('Start without webcam')
  })
})

describe('TimerPanel focus music wheel (W1)', () => {
  const h = rawHtml({}, false)

  it('shows a visible label above a compact Focus music listbox, default Off, and no select', () => {
    expect(h).toContain('>Focus music</span>')
    expect(h).toContain('aria-label="Focus music"')
    expect(h).toContain('aria-activedescendant="music-wheel-off"')
    expect(h).not.toContain('<select')
    expect(h.indexOf('>Focus music</span>')).toBeLessThan(h.indexOf('aria-label="Focus music"'))
    expect(h.replace(MUSIC_WHEEL, '')).not.toContain('Focus music')
  })
})

describe('TimerPanel ids (R7)', () => {
  const h = html({}, true)
  const ids = [...h.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])

  it('has no duplicate ids', () => {
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('prefixes option ids per wheel', () => {
    expect(ids).toContain('study-wheel-25')
    expect(ids).toContain('break-wheel-5')
  })

  it('points each aria-activedescendant at exactly one option', () => {
    const refs = [...h.matchAll(/aria-activedescendant="([^"]+)"/g)].map((m) => m[1])
    expect(refs).toEqual(['study-wheel-25', 'break-wheel-5'])
    for (const r of refs) expect(ids.filter((i) => i === r)).toHaveLength(1)
  })

  it('study wheel ids stay unique at the limits', () => {
    const e = html({}, true, 120, 60)
    const all = [...e.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])
    expect(new Set(all).size).toBe(all.length)
    expect(e).toContain('aria-activedescendant="study-wheel-120"')
    expect(e).toContain('aria-activedescendant="break-wheel-60"')
  })
})
