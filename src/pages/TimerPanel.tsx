import { useRef } from 'react'
import { Button } from '../components/Button'
import { Panel } from '../components/Panel'
import { formatTime } from '../core/timer'
import { MinutesWheel } from './MinutesWheel'
import type { TimerController } from './useTimer'

const PRESETS = [
  { study: 25, rest: 5 },
  { study: 55, rest: 15 },
]

/** Study timer. Start and stop work; break step and focus rewards come later. */
export function TimerPanel({ timer: { timer, dispatch } }: { timer: TimerController }) {
  const listRef = useRef<HTMLDivElement>(null)
  const running = timer.status === 'running'
  const minutes = timer.durationSec / 60
  const isPreset = PRESETS.some((p) => p.study === minutes)

  return (
    <Panel as="section" className="timer" aria-labelledby="timer-title">
      <div className="timer__main">
        <h2 id="timer-title">Study timer</h2>
        <p className="timer__readout">{formatTime(timer.remainingSec)}</p>
        <div className="presets" role="group" aria-label="Presets">
          {PRESETS.map((p) => (
            <Button
              key={p.study}
              aria-pressed={minutes === p.study}
              disabled={running}
              onClick={() => dispatch({ type: 'setMinutes', minutes: p.study })}
            >
              <span>{p.study} / {p.rest}</span>
              <span className="preset__sub">study / break</span>
            </Button>
          ))}
          <Button aria-pressed={!isPreset} disabled={running} onClick={() => listRef.current?.focus()}>
            Custom
          </Button>
        </div>
        <p className="small muted">
          {running ? 'Stop the session to change the time.' : 'Pick a preset, or scroll the minutes to adjust.'}
        </p>
      </div>
      <div className="timer__side">
        <MinutesWheel
          value={minutes}
          disabled={running}
          onChange={(m) => dispatch({ type: 'setMinutes', minutes: m })}
          listRef={listRef}
        />
        <div className="timer__start">
          <Button variant="primary" onClick={() => dispatch({ type: running ? 'stop' : 'start' })}>
            {running ? 'Stop session' : 'Start session'}
          </Button>
          <p className="small muted">Your video stays on your device.</p>
        </div>
      </div>
    </Panel>
  )
}
