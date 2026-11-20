import { Button } from '../components/Button'
import { formatTime } from '../core/timer'
import { RoomCanvas } from '../room/RoomCanvas'
import { WebcamPanel } from '../room/WebcamPanel'
import { TimerPanel } from './TimerPanel'
import type { TimerController } from './useTimer'

export function Home({ timer }: { timer: TimerController }) {
  const time = formatTime(timer.remainingSec)
  const { phase, paused } = timer.timer
  const label = phase === 'idle' ? 'not started' : paused ? 'paused' : phase === 'break' ? 'on a break' : 'studying'
  return (
    <main>
      <section className="hero" aria-label="Your slime's room">
        <div className="hero__top">
          <div className="timer-pill" role="timer" aria-label={`Timer ${time}, ${label}`}>
            <span className="dot" aria-hidden="true" />
            <span aria-hidden="true">{time}</span>
          </div>
          <div className="hero__actions">
            <Button>Edit room</Button>
          </div>
        </div>
        <RoomCanvas />
        <div className="hero__bottom">
          <div className="tray" role="group" aria-label="Decor tray, empty">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="tray__slot" />
            ))}
          </div>
          <WebcamPanel />
        </div>
      </section>
      <div className="page page--below-hero">
        <TimerPanel timer={timer} />
      </div>
    </main>
  )
}
