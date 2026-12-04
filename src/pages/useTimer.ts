import { useCallback, useEffect, useReducer, useState } from 'react'
import { displaySeconds, initTimer, timerReducer } from '../core/timer'
import type { TimerAction } from '../core/timer'
import { DEMO_SPEED, scaledNow } from '../core/demo'
import { DEMO } from './demoMode'

const ORIGIN = Date.now()
const now = () => scaledNow(Date.now(), ORIGIN, DEMO ? DEMO_SPEED : 1)

/** An action as the UI sends it. The hook adds the current time to the ones that need it. */
type Distribute<A> = A extends { nowMs: number } ? Omit<A, 'nowMs'> : A
export type TimerUserAction = Distribute<TimerAction>

/**
 * Runs the pure timer reducer. The state stores when the phase ends (`endsAtMs`), so the time
 * left is always worked out from the clock. The 250ms interval only refreshes the display and
 * notices the end; a throttled background tab just notices it a little later, never wrongly.
 */
export function useTimer() {
  const [timer, rawDispatch] = useReducer(timerReducer, undefined, () => initTimer())
  const [nowMs, setNowMs] = useState(() => now())
  const ticking = timer.phase !== 'idle' && !timer.paused

  useEffect(() => {
    if (!ticking) return
    const tick = () => {
      const n = now()
      setNowMs(n)
      rawDispatch({ type: 'tick', nowMs: n })
    }
    const id = setInterval(tick, 250)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [ticking])

  const dispatch = useCallback((action: TimerUserAction) => {
    const n = now()
    setNowMs(n)
    rawDispatch({ ...action, nowMs: n } as TimerAction)
  }, [])

  return { timer, dispatch, nowMs, remainingSec: displaySeconds(timer, nowMs), finishCount: timer.finishedCount }
}

export type TimerController = ReturnType<typeof useTimer>
