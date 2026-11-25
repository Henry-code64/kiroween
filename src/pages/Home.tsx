import { useState } from 'react'
import { Button } from '../components/Button'
import { RoomEditor, runEditCommand } from '../room/RoomEditor'
import type { EditCommand } from '../room/RoomEditor'
import type { GameStore } from './useGame'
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
  store: GameStore
  desktop: DesktopLink
  onLaunchDesktop: () => void
  consentOpen: boolean
  onConsentOpenChange: (open: boolean) => void
  onConsent: (answer: Exclude<WebcamConsent, 'unknown'>) => void
}

export function Home({ timer, store, desktop, onLaunchDesktop, consentOpen, onConsentOpenChange, onConsent }: HomeProps) {
  const { game, dispatch } = store
  const [editing, setEditing] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const select = (id: string | null) => {
    setSelectedId(id)
    setMessage(null)
  }
  const command = (cmd: EditCommand) => {
    if (!selectedId) return
    setMessage(runEditCommand(game, dispatch, selectedId, cmd))
    if ('remove' in cmd) setSelectedId(null)
  }
  const toggleEditing = () => {
    setEditing((e) => !e)
    select(null)
  }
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
            <Button variant={editing ? 'primary' : undefined} aria-pressed={editing} onClick={toggleEditing}>
              {editing ? 'Finish editing' : 'Edit room'}
            </Button>
          </div>
        </div>
        <RoomCanvas
          game={game}
          editing={editing}
          selectedId={selectedId}
          onSelect={select}
          onMoveTo={(id, x, y) => dispatch({ type: 'moveTo', id, x, y })}
          onKeyCommand={command}
          slimeOut={desktop.slimeOut}
          onCallBack={desktop.callBack}
        />
        <div className="hero__bottom">
          <WebcamPanel open={consentOpen} onOpenChange={onConsentOpenChange} onConsent={onConsent} />
        </div>
        <div className="hero__timer">
          {/* While editing, the editor takes the timer's place. The timer keeps running and shows in the pill. */}
          {editing ? (
            <RoomEditor game={game} dispatch={dispatch} selectedId={selectedId} onSelect={select} message={message} onCommand={command} />
          ) : (
            <TimerPanel timer={timer} />
          )}
        </div>
      </section>
    </main>
  )
}
