import { Button } from '../components/Button'
import { formatTime } from '../core/timer'
import { DesktopLinkControls } from '../desktop/DesktopLinkControls'
import type { DesktopLink } from '../desktop/useDesktopLink'
import { RoomCanvas } from '../room/RoomCanvas'
import { WebcamPanel } from '../room/WebcamPanel'
import type { WebcamConsent } from '../desktop/useDesktopLink'
import { TimerPanel } from './TimerPanel'
import type { TimerController } from './useTimer'

export interface HomeProps {
  timer: TimerController
  desktop: DesktopLink
  onLaunchDesktop: () => void
  consentOpen: boolean
  onConsentOpenChange: (open: boolean) => void
  onConsent: (answer: Exclude<WebcamConsent, 'unknown'>) => void
}

export function Home({ timer, desktop, onLaunchDesktop, consentOpen, onConsentOpenChange, onConsent }: HomeProps) {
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
            <DesktopLinkControls link={desktop} onLaunch={onLaunchDesktop} />
            <Button>Edit room</Button>
          </div>
        </div>
        <RoomCanvas slimeOut={desktop.slimeOut} onCallBack={desktop.callBack} />
        <div className="hero__bottom">
          <div className="tray" role="group" aria-label="Decor tray, empty">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="tray__slot" />
            ))}
          </div>
          <WebcamPanel open={consentOpen} onOpenChange={onConsentOpenChange} onConsent={onConsent} />
        </div>
        <div className="hero__timer">
          <TimerPanel timer={timer} />
        </div>
      </section>
    </main>
  )
}
