import { useEffect, useReducer, useRef, useState } from 'react'
import { initTimer, timerReducer } from '../core/timer'

/**
 * Runs the pure timer reducer and feeds it whole elapsed seconds while running.
 * finishCount goes up by one each time a running session counts down to zero
 * (not when it is stopped by hand). The reducer itself is unchanged.
 */
export function useTimer(initialMinutes = 25) {
  const [timer, dispatch] = useReducer(timerReducer, initialMinutes, initTimer)
  const [finishCount, setFinishCount] = useState(0)
  const latest = useRef(timer)
  const running = timer.status === 'running'

  useEffect(() => {
    latest.current = timer
  }, [timer])

  useEffect(() => {
    if (!running) return
    let last = Date.now()
    const id = setInterval(() => {
      const seconds = Math.floor((Date.now() - last) / 1000)
      if (seconds >= 1) {
        last += seconds * 1000
        const t = latest.current
        if (t.status === 'running' && t.remainingSec <= seconds) setFinishCount((n) => n + 1)
        dispatch({ type: 'tick', seconds })
      }
    }, 250)
    return () => clearInterval(id)
  }, [running])

  return { timer, dispatch, finishCount }
}

export type TimerController = ReturnType<typeof useTimer>
