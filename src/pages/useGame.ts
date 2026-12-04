import { useCallback, useEffect, useReducer, useRef } from 'react'
import { gameReducer } from '../core/game'
import type { GameAction } from '../core/game'
import { saveKeysFor } from '../core/demo'
import { parseSave, readSave, serializeSave } from '../core/save'
import type { SaveData } from '../core/save'
import { DEMO } from './demoMode'

/** Copies an unreadable save to the first free key. The same text is never copied twice. */
function keepDamaged(raw: string, damagedKey: string) {
  const storage = window.localStorage
  let n = 1
  for (let old = storage.getItem(damagedKey + n); old !== null && old !== raw; old = storage.getItem(damagedKey + n)) n++
  storage.setItem(damagedKey + n, raw)
}

export function load(demo = DEMO) {
  try {
    const keys = saveKeysFor(demo)
    const raw = window.localStorage.getItem(keys.save)
    // shortcut: if storage is too full for the copy, the damaged save is still replaced; upgrade if saves grow large.
    if (raw !== null && !readSave(raw)) keepDamaged(raw, keys.damaged)
    return parseSave(raw)
  } catch {
    return parseSave(null) // storage blocked: play with a fresh save
  }
}

export function persist(game: SaveData, demo = DEMO) {
  try {
    window.localStorage.setItem(saveKeysFor(demo).save, serializeSave(game))
  } catch {
    // Storage full or blocked: keep playing; progress is not saved this visit.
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
    persist(game)
  }, [game])
  return { game, dispatch, getLatest }
}

export type GameStore = ReturnType<typeof useGame>
