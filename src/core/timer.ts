import { clamp } from './math'

export const MIN_MINUTES = 1
export const MAX_MINUTES = 120

export type TimerStatus = 'idle' | 'running'

export interface TimerState {
  status: TimerStatus
  durationSec: number
  /** Seconds left. Equals durationSec while idle. */
  remainingSec: number
}

export type TimerAction =
  | { type: 'setMinutes'; minutes: number }
  | { type: 'start' }
  | { type: 'stop' }
  | { type: 'tick'; seconds: number }

export function initTimer(minutes: number): TimerState {
  const durationSec = clamp(Math.round(minutes), MIN_MINUTES, MAX_MINUTES) * 60
  return { status: 'idle', durationSec, remainingSec: durationSec }
}

/**
 * Pure timer reducer. Time is passed in as whole elapsed seconds, never read from a clock.
 * Stopping, or running down to zero, returns to idle with the full duration.
 */
export function timerReducer(state: TimerState, action: TimerAction): TimerState {
  switch (action.type) {
    case 'setMinutes':
      return state.status === 'idle' ? initTimer(action.minutes) : state
    case 'start':
      return state.status === 'idle' ? { ...state, status: 'running' } : state
    case 'stop':
      return { ...state, status: 'idle', remainingSec: state.durationSec }
    case 'tick': {
      const seconds = Math.floor(action.seconds)
      if (state.status !== 'running' || !(seconds > 0)) return state
      const remainingSec = Math.max(0, state.remainingSec - seconds)
      if (remainingSec === 0) return { ...state, status: 'idle', remainingSec: state.durationSec }
      return { ...state, remainingSec }
    }
  }
}

/** mm:ss, minutes padded to 2 digits. */
export function formatTime(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec))
  const mm = String(Math.floor(s / 60)).padStart(2, '0')
  const ss = String(s % 60).padStart(2, '0')
  return `${mm}:${ss}`
}
