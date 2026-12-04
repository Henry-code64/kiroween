import { useLayoutEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { CoinPill } from '../components/CoinPill'
import type { SaveData } from '../core/save'
import type { TimerState } from '../core/timer'

/** The timer pill shows only while a session or break exists. */
export const showTimerPill = (phase: TimerState['phase']) => phase !== 'idle'

/** True until the player has earned any EXP. */
export const isFirstVisit = (game: SaveData) => game.exp === 0

export function HeroBar({ actions, status }: { actions: ReactNode; status: ReactNode }) {
  return (
    <div className="hero__bar">
      <div className="hero__actions">{actions}</div>
      <div className="hero__status">{status}</div>
    </div>
  )
}

interface StatusProps {
  phase: TimerState['phase']
  time: string
  label: string
  coins: number
  /** Set only while the slime is gifting after a finished session. */
  gift: { earned: number } | null
}

export function HeroStatus({ phase, time, label, coins, gift }: StatusProps) {
  return (
    <>
      {showTimerPill(phase) && (
        <div className="timer-pill" role="timer" aria-label={`Timer ${time}, ${label}`}>
          <span className="dot" aria-hidden="true" />
          <span aria-hidden="true">{time}</span>
        </div>
      )}
      <CoinPill amount={coins} />
      {gift && <span className="coin-pop">+{gift.earned}</span>}
    </>
  )
}

/**
 * Shows an existing DOM node (`host`) here. The webcam box lives in a portal into that node, so it
 * stays mounted (and the camera stays on) when the host moves between the timer panel and the editor.
 */
export function WebcamHost({ host }: { host: HTMLElement }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    ref.current?.appendChild(host)
  }, [host])
  return <div ref={ref} className="webcam-host" style={{ gridColumn: '1 / -1' }} />
}

export function WebcamSlot({ children }: { children?: ReactNode }) {
  return (
    <div className="webcam-slot">
      <p className="small muted">
        The webcam is optional. It checks whether you are focused while you study. No video is sent or saved.
      </p>
      {children}
    </div>
  )
}
