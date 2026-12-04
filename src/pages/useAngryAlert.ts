import { useEffect, useRef, useState } from 'react'
import {
  SHAKE_MS,
  initialAlertState,
  shouldShake,
  stepAlert,
  type AlertState,
} from '../core/angryAlert'
import { playAngryTone } from './angrySound'

const TICK_MS = 250

/** Plays the angry alert (shake + tone) when the slime turns angry, and once more after 10 s. */
export function useAngryAlert(angry: boolean, studying: boolean): { shaking: boolean } {
  const [shaking, setShaking] = useState(false)
  const stateRef = useRef<AlertState>(initialAlertState)
  const stopToneRef = useRef<(() => void) | null>(null)
  const shakeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    const active = angry && studying

    const tick = () => {
      const result = stepAlert(stateRef.current, { nowMs: Date.now(), angry, studying })
      stateRef.current = result.state
      if (!result.play) return
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
      if (shouldShake(true, reduced)) {
        setShaking(true)
        if (shakeTimerRef.current !== null) clearTimeout(shakeTimerRef.current)
        shakeTimerRef.current = setTimeout(() => {
          shakeTimerRef.current = null
          setShaking(false)
        }, SHAKE_MS)
      }
      stopToneRef.current?.()
      stopToneRef.current = playAngryTone()
    }

    const endRun = () => {
      stateRef.current = initialAlertState
      stopToneRef.current?.()
      stopToneRef.current = null
      if (shakeTimerRef.current !== null) {
        clearTimeout(shakeTimerRef.current)
        shakeTimerRef.current = null
      }
      setShaking(false)
    }

    if (!active) {
      endRun()
      return
    }

    tick()
    const id = setInterval(tick, TICK_MS)
    return () => {
      clearInterval(id)
      endRun()
    }
  }, [angry, studying])

  return { shaking }
}
