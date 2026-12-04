import { useEffect, useState } from 'react'
import { RIFT_CLEANUP_MS, clearRiftState, initialRiftState, nextRiftState } from '../core/rift'
import type { TimerPhase } from '../core/timer'

export function useRift(phase: TimerPhase): { riftKey: number; clearRift: () => void } {
  const [state, setState] = useState(() => initialRiftState(phase))

  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    setState((s) => nextRiftState(s, phase, reduced))
  }, [phase])

  const clearRift = () => setState(clearRiftState)

  useEffect(() => {
    if (state.key <= 0) return
    const id = setTimeout(() => setState(clearRiftState), RIFT_CLEANUP_MS)
    return () => clearTimeout(id)
  }, [state.key])

  return { riftKey: state.key, clearRift }
}
