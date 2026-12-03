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
