import { useEffect, useReducer } from 'react'
import { gameReducer } from '../core/game'
import { SAVE_KEY, parseSave, serializeSave } from '../core/save'

function load() {
  try {
    return parseSave(window.localStorage.getItem(SAVE_KEY))
  } catch {
    return parseSave(null) // storage blocked: play with a fresh save
  }
}

/** The one game store: owned items, the room and stitches. Saved to localStorage on every change. */
export function useGame() {
  const [game, dispatch] = useReducer(gameReducer, undefined, load)
  useEffect(() => {
    try {
      window.localStorage.setItem(SAVE_KEY, serializeSave(game))
    } catch {
      // Storage full or blocked: keep playing; progress is not saved this visit.
    }
  }, [game])
  return { game, dispatch }
}

export type GameStore = ReturnType<typeof useGame>
