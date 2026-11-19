import { useRef, useState } from 'react'
import { Button } from '../components/Button'
import { Panel } from '../components/Panel'
import { MinutesWheel } from './MinutesWheel'

const PRESETS = [
  { study: 25, rest: 5 },
  { study: 55, rest: 15 },
]

/** Placeholder timer UI. No countdown or session logic yet. */
export function TimerPanel() {
  const [minutes, setMinutes] = useState(25)
  const listRef = useRef<HTMLDivElement>(null)
  const isPreset = PRESETS.some((p) => p.study === minutes)

  return (
    <Panel as="section" className="timer" aria-labelledby="timer-title">
      <div className="timer__main">
        <h2 id="timer-title">Study timer</h2>
        <p className="timer__readout">{String(minutes).padStart(2, '0')}:00</p>
        <div className="presets" role="group" aria-label="Presets">
          {PRESETS.map((p) => (
            <Button key={p.study} aria-pressed={minutes === p.study} onClick={() => setMinutes(p.study)}>
              <span>{p.study} / {p.rest}</span>
              <span className="preset__sub">study / break</span>
            </Button>
          ))}
          <Button aria-pressed={!isPreset} onClick={() => listRef.current?.focus()}>
            Custom
          </Button>
        </div>
        <p className="small muted">Pick a preset, or scroll the minutes to adjust.</p>
      </div>
      <div className="timer__side">
        <MinutesWheel value={minutes} onChange={setMinutes} listRef={listRef} />
        <div className="timer__start">
          <Button variant="primary">Start session</Button>
          <p className="small muted">Your video stays on your device.</p>
        </div>
      </div>
    </Panel>
  )
}
