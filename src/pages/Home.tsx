import { Button } from '../components/Button'
import { RoomCanvas } from '../room/RoomCanvas'
import { WebcamPanel } from '../room/WebcamPanel'
import { TimerPanel } from './TimerPanel'

export function Home() {
  return (
    <main className="page">
      <section className="hero" aria-label="Your slime's room">
        <div className="hero__top">
          <div className="timer-pill" role="timer" aria-label="Timer 25:00, not started">
            <span className="dot" aria-hidden="true" />
            <span aria-hidden="true">25:00</span>
          </div>
          <Button>Edit room</Button>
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
      <TimerPanel />
    </main>
  )
}
