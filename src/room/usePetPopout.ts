import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { isDesktop, onPetEvent, onTrayCommand, popOut as bridgePopOut, returnPet, updatePet } from '../core/desktopBridge'
import { DEFAULT_SNAPSHOT, snapshotsEqual } from '../core/petSnapshot'
import type { PetBubble, PetEvent, PetSnapshot, PetState } from '../core/petSnapshot'
import { formatTrayTooltip } from '../core/trayTooltip'
import type { TimerController } from '../pages/useTimer'
import { playChime } from './chime'

const HAPPY_MS = 1500
const DIZZY_MS = 2000
const TIME_BUBBLE_MS = 3000
const DONE_TEXT = 'Session done. Take a break?'

/**
 * Main-window side of the pet pop-out. This window is the source of truth: it builds the pet
 * snapshot, sends it only when something changed, and applies events from the pet window.
 * Everything here is a no-op on the plain web app (no window.desktop).
 * Clicking the pet never touches stitches or EXP.
 */
export function usePetPopout({ timer, finishCount }: TimerController) {
  const available = isDesktop()
  const running = timer.status === 'running'

  const [out, setOut] = useState(false)
  const [held, setHeld] = useState(false)
  const [reaction, setReaction] = useState<'happy' | 'dizzy' | null>(null)
  const [bubble, setBubble] = useState<PetBubble | undefined>()

  const bubbleId = useRef(0)
  const reactionTimer = useRef<number | undefined>(undefined)
  const bubbleTimer = useRef<number | undefined>(undefined)
  const dizzyUntil = useRef(0)
  const remaining = useRef(timer.remainingSec)
  const runningRef = useRef(running)
  const lastSent = useRef<PetSnapshot | null>(null)

  useEffect(() => {
    remaining.current = timer.remainingSec
    runningRef.current = running
  }, [timer.remainingSec, running])

  const clearDone = useCallback(() => setBubble((b) => (b?.kind === 'done' ? undefined : b)), [])

  const showBubble = useCallback((text: string, kind: PetBubble['kind']) => {
    window.clearTimeout(bubbleTimer.current)
    setBubble({ text, kind, id: ++bubbleId.current })
    if (kind === 'time') {
      bubbleTimer.current = window.setTimeout(() => setBubble((b) => (b?.kind === 'time' ? undefined : b)), TIME_BUBBLE_MS)
    }
  }, [])

  const react = useCallback((kind: 'happy' | 'dizzy', ms: number) => {
    window.clearTimeout(reactionTimer.current)
    if (kind === 'dizzy') dizzyUntil.current = Date.now() + ms
    setReaction(kind)
    reactionTimer.current = window.setTimeout(() => setReaction(null), ms)
  }, [])

  // Events from the pet window.
  useEffect(() => {
    if (!available) return
    return onPetEvent((event: PetEvent) => {
      switch (event) {
        case 'clicked':
          if (Date.now() >= dizzyUntil.current) react('happy', HAPPY_MS)
          showBubble(runningRef.current ? formatTrayTooltip(remaining.current) : 'No session running', 'time')
          break
        case 'rapidClick':
          react('dizzy', DIZZY_MS)
          break
        case 'pickedUp':
          setHeld(true)
          break
        case 'dropped':
          setHeld(false)
          break
        case 'openAppRequested':
          setBubble(undefined)
          break
        case 'returnRequested':
          break // handled by the main process
      }
    })
  }, [available, react, showBubble])

  // The main process tells us when the slime is back in the room (tray, pet menu, error).
  useEffect(() => {
    if (!available) return
    return onTrayCommand((command) => {
      if (command === 'return-slime') setOut(false)
    })
  }, [available])

  // Session finished: chime and a "done" bubble. The main process adds the system notification.
  useEffect(() => {
    if (!available || finishCount === 0) return
    playChime()
    showBubble(DONE_TEXT, 'done')
  }, [available, finishCount, showBubble])

  // The "done" bubble goes away once the player is back.
  useEffect(() => {
    if (running) clearDone()
  }, [running, clearDone])
  useEffect(() => {
    if (!available) return
    window.addEventListener('focus', clearDone)
    return () => window.removeEventListener('focus', clearDone)
  }, [available, clearDone])

  const state: PetState = held ? 'held' : (reaction ?? (running ? 'study' : 'walk'))

  const snapshot = useMemo<PetSnapshot>(
    () => ({
      ...DEFAULT_SNAPSHOT,
      state,
      bubble,
      // Gentle mode and the focus/escalation logic do not exist yet. Stay safe: gentle, no jumpscare.
      gentle: true,
      jumpscareSeq: 0,
    }),
    [state, bubble],
  )

  // Send only when a field changed.
  useEffect(() => {
    if (!available) return
    if (lastSent.current && snapshotsEqual(lastSent.current, snapshot)) return
    lastSent.current = snapshot
    updatePet(snapshot)
  }, [available, snapshot])

  const popOut = useCallback(() => {
    clearDone()
    setOut(true)
    bridgePopOut()
  }, [clearDone])

  const callBack = useCallback(() => {
    setOut(false)
    returnPet()
  }, [])

  return { available, out, popOut, callBack }
}

export type PetPopout = ReturnType<typeof usePetPopout>
