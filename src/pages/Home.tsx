import { Button } from '../components/Button'
import { formatTime } from '../core/timer'
import { RoomCanvas } from '../room/RoomCanvas'
import type { PetPopout } from '../room/usePetPopout'
import { WebcamPanel } from '../room/WebcamPanel'
import { TimerPanel } from './TimerPanel'
import type { TimerController } from './useTimer'

export function Home({ timer, pet }: { timer: TimerController; pet: PetPopout }) {
  const time = formatTime(timer.timer.remainingSec)
  const running = timer.timer.status === 'running'
  return (
    <main>
      <section className="hero" aria-label="Your slime's room">
        <div className="hero__top">
          <div className="timer-pill" role="timer" aria-label={`Timer ${time}, ${running ? 'running' : 'not started'}`}>
            <span className="dot" aria-hidden="true" />
            <span aria-hidden="true">{time}</span>
          </div>
          <div className="hero__actions">
            {pet.available && !pet.out && <Button onClick={pet.popOut}>Pop out</Button>}
            <Button>Edit room</Button>
          </div>
        </div>
        <RoomCanvas slimeOut={pet.out} onCallBack={pet.callBack} />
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
