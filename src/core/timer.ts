import { clamp } from './math'

export const MIN_MINUTES = 1
export const MAX_MINUTES = 120
export const MIN_BREAK_MINUTES = 1
export const MAX_BREAK_MINUTES = 60
export const DEFAULT_STUDY_MINUTES = 25
export const DEFAULT_BREAK_MINUTES = 5

export type TimerPhase = 'idle' | 'study' | 'break'

/**
 * The timer stores WHEN a phase ends (`endsAtMs`, epoch milliseconds), never a count of ticks.
 * The time left is worked out from the clock whenever it is needed, so a browser tab whose
 * timers are throttled in the background still shows the right time.
 */
export interface TimerState {
  phase: TimerPhase
  studyMinutes: number
  breakMinutes: number
  paused: boolean
  /** When the running phase ends. Null while idle or paused. */
  endsAtMs: number | null
  /** Seconds left while paused. Null otherwise. */
  pausedRemainingSec: number | null
  /** A study session just ended: the player chooses the break time, then starts or skips it. */
  breakPending: boolean
  /** Goes up by one each time a phase runs out by itself (not when stopped by hand). */
  finishedCount: number
}

export type TimerAction =
  | { type: 'setStudyMinutes'; minutes: number }
  | { type: 'setBreakMinutes'; minutes: number }
  | { type: 'preset'; studyMinutes: number; breakMinutes: number }
  /** Starts a study session, or the break when one is pending. */
  | { type: 'start'; nowMs: number }
  | { type: 'pause'; nowMs: number }
  | { type: 'resume'; nowMs: number }
  /** Stops the running phase, or skips a pending break. */
  | { type: 'stop' }
  | { type: 'tick'; nowMs: number }

const whole = (n: number, fallback: number) => Math.round(Number.isFinite(n) ? n : fallback)

export function studyMinutesIn(n: number): number {
  return clamp(whole(n, DEFAULT_STUDY_MINUTES), MIN_MINUTES, MAX_MINUTES)
}

export function breakMinutesIn(n: number): number {
  return clamp(whole(n, DEFAULT_BREAK_MINUTES), MIN_BREAK_MINUTES, MAX_BREAK_MINUTES)
}

export function initTimer(studyMinutes = DEFAULT_STUDY_MINUTES, breakMinutes = DEFAULT_BREAK_MINUTES): TimerState {
  return {
    phase: 'idle',
    studyMinutes: studyMinutesIn(studyMinutes),
    breakMinutes: breakMinutesIn(breakMinutes),
    paused: false,
    endsAtMs: null,
    pausedRemainingSec: null,
    breakPending: false,
    finishedCount: 0,
  }
}

const IDLE_FIELDS = { phase: 'idle', paused: false, endsAtMs: null, pausedRemainingSec: null } as const

function phaseSeconds(state: TimerState): number {
  return (state.phase === 'break' ? state.breakMinutes : state.studyMinutes) * 60
}

/** Seconds left to show. Never negative, never more than the phase length. */
export function displaySeconds(state: TimerState, nowMs: number): number {
  if (state.phase === 'idle') return (state.breakPending ? state.breakMinutes : state.studyMinutes) * 60
  const total = phaseSeconds(state)
  if (state.paused) return clamp(state.pausedRemainingSec ?? 0, 0, total)
  if (state.endsAtMs === null || !Number.isFinite(nowMs)) return total
  return clamp(Math.ceil((state.endsAtMs - nowMs) / 1000), 0, total)
}

/** True while a study session or a break is in progress (paused counts as in progress). */
export function isActive(state: TimerState): boolean {
  return state.phase !== 'idle'
}

/**
 * Pure timer reducer. Time comes in as `nowMs` on the actions that need it, never from a clock.
 * A tick after a long gap (a throttled background tab) ends the phase exactly once.
 */
export function timerReducer(state: TimerState, action: TimerAction): TimerState {
  switch (action.type) {
    case 'setStudyMinutes': {
      const minutes = studyMinutesIn(action.minutes)
      return state.phase !== 'idle' || minutes === state.studyMinutes ? state : { ...state, studyMinutes: minutes }
    }
    case 'setBreakMinutes': {
      const minutes = breakMinutesIn(action.minutes)
      return state.phase !== 'idle' || minutes === state.breakMinutes ? state : { ...state, breakMinutes: minutes }
    }
    case 'preset': {
      if (state.phase !== 'idle') return state
      const studyMinutes = studyMinutesIn(action.studyMinutes)
      const breakMinutes = breakMinutesIn(action.breakMinutes)
      return studyMinutes === state.studyMinutes && breakMinutes === state.breakMinutes ? state : { ...state, studyMinutes, breakMinutes }
    }
    case 'start': {
      if (state.phase !== 'idle' || !Number.isFinite(action.nowMs)) return state
      const phase = state.breakPending ? 'break' : 'study'
      const seconds = (phase === 'break' ? state.breakMinutes : state.studyMinutes) * 60
      return { ...state, phase, paused: false, endsAtMs: action.nowMs + seconds * 1000, pausedRemainingSec: null, breakPending: false }
    }
    case 'pause': {
      if (state.phase === 'idle' || state.paused || state.endsAtMs === null || !Number.isFinite(action.nowMs)) return state
      if (action.nowMs >= state.endsAtMs) return timerReducer(state, { type: 'tick', nowMs: action.nowMs })
      return { ...state, paused: true, endsAtMs: null, pausedRemainingSec: displaySeconds(state, action.nowMs) }
    }
    case 'resume': {
      if (state.phase === 'idle' || !state.paused || !Number.isFinite(action.nowMs)) return state
      return { ...state, paused: false, endsAtMs: action.nowMs + (state.pausedRemainingSec ?? 0) * 1000, pausedRemainingSec: null }
    }
    case 'stop':
      return state.phase === 'idle' && !state.breakPending ? state : { ...state, ...IDLE_FIELDS, breakPending: false }
    case 'tick': {
      if (state.phase === 'idle' || state.paused || state.endsAtMs === null || !Number.isFinite(action.nowMs)) return state
      if (action.nowMs < state.endsAtMs) return state
      return {
        ...state,
        ...IDLE_FIELDS,
        breakPending: state.phase === 'study', // a finished study session leads to the break step
        finishedCount: state.finishedCount + 1,
      }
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
