import { useCallback, useEffect, useReducer, useRef } from 'react'
import { gameReducer } from '../core/game'
import type { GameAction } from '../core/game'
import { DAMAGED_KEY, SAVE_KEY, parseSave, readSave, serializeSave } from '../core/save'

/** Copies an unreadable save to the first free key. The same text is never copied twice. */
function keepDamaged(raw: string) {
  const storage = window.localStorage
  let n = 1
  for (let old = storage.getItem(DAMAGED_KEY + n); old !== null && old !== raw; old = storage.getItem(DAMAGED_KEY + n)) n++
  storage.setItem(DAMAGED_KEY + n, raw)
}

export function load() {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY)
    // shortcut: if storage is too full for the copy, the damaged save is still replaced; upgrade if saves grow large.
    if (raw !== null && !readSave(raw)) keepDamaged(raw)
    return parseSave(raw)
  } catch {
    return parseSave(null) // storage blocked: play with a fresh save
  }
}

/** The one game store: owned items, the room and coins. Saved to localStorage on every change. */
export function useGame() {
  const [game, rawDispatch] = useReducer(gameReducer, undefined, load)
  // The state after every dispatch so far, rendered or not. The reducer is pure, so this matches
  // what React will render. Cloud sync reads it so a payout not yet rendered is never overwritten.
  const latest = useRef(game)
  const dispatch = useCallback((action: GameAction) => {
    latest.current = gameReducer(latest.current, action)
    rawDispatch(action)
  }, [])
  const getLatest = useCallback(() => latest.current, [])
  useEffect(() => {
    try {
      window.localStorage.setItem(SAVE_KEY, serializeSave(game))
    } catch {
      // Storage full or blocked: keep playing; progress is not saved this visit.
    }
  }, [game])
  return { game, dispatch, getLatest }
}

export type GameStore = ReturnType<typeof useGame>
