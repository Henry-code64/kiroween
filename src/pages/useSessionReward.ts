import { useEffect, useRef, useState } from 'react'
import { coinsForSession, rewardFor } from '../core/game'
import type { TimerState } from '../core/timer'
import type { GameStore } from './useGame'

export interface Reaction {
  kind: 'gifting' | 'sad'
  earned: number
  unlocked: string | null
}

/**
 * Pays for a finished study session and picks the slime's reaction. Lives above the pages, so a
 * session that ends on the Shop page still pays. The reaction waits until Home shows and clears it.
 */
export function useSessionReward(timer: TimerState, { game, dispatch }: GameStore) {
  const [reaction, setReaction] = useState<Reaction | null>(null)
  const prev = useRef(timer)
  useEffect(() => {
    const before = prev.current
    prev.current = timer
    if (before.phase !== 'study' || timer.phase !== 'idle') return
    if (timer.finishedCount > before.finishedCount) {
      // Finishing a study session is the only way to unlock an accessory.
      const roll = Math.random()
      setReaction({ kind: 'gifting', earned: coinsForSession(before.studyMinutes), unlocked: rewardFor(game, roll) })
      dispatch({ type: 'finishStudy', minutes: before.studyMinutes, roll })
      dispatch({ type: 'removeOldestGrave' })
    } else {
      // Stopped early (the Stop button asks first): the slime is sad and nothing is awarded.
      setReaction({ kind: 'sad', earned: 0, unlocked: null })
      dispatch({ type: 'addGrave', minutes: before.studyMinutes, at: Date.now() })
    }
  }, [timer, game, dispatch])
  return { reaction, setReaction }
}

export type SessionReward = ReturnType<typeof useSessionReward>
