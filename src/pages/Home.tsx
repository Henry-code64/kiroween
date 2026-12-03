import { useEffect, useRef, useState } from 'react'
import { REACTION_MS, becameAngry, slimeMood, trackDistraction } from '../core/slime'
import { catalogItem, coinsForSession, rewardFor } from '../core/game'
import type { FocusReading, Mood } from '../core/slime'
import { playAngrySound, prepareAngrySound } from '../room/angrySound'
import { Button } from '../components/Button'
import { RoomEditor, runEditCommand } from '../room/RoomEditor'
import type { EditCommand } from '../room/RoomEditor'
import type { GameStore } from './useGame'
import { formatTime } from '../core/timer'
import { DesktopLinkControls } from '../desktop/DesktopLinkControls'
import type { DesktopLink } from '../desktop/useDesktopLink'
import { RoomCanvas } from '../room/RoomCanvas'
import { WebcamPanel } from '../room/WebcamPanel'
import type { WebcamConsent } from '../desktop/useDesktopLink'
import { TimerPanel } from './TimerPanel'
import type { TimerController } from './useTimer'

/** Matches the .shake animation in motion.css. */
const SHAKE_MS = 400

export interface HomeProps {
  timer: TimerController
  store: GameStore
  desktop: DesktopLink
  onLaunchDesktop: () => void
  consentOpen: boolean
  onConsentOpenChange: (open: boolean) => void
  onConsent: (answer: Exclude<WebcamConsent, 'unknown'>) => void
}

export function Home({ timer, store, desktop, onLaunchDesktop, consentOpen, onConsentOpenChange, onConsent }: HomeProps) {
  const { game, dispatch } = store
  const [editing, setEditing] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const select = (id: string | null) => {
    setSelectedId(id)
    setMessage(null)
  }
  const command = (cmd: EditCommand) => {
    if (!selectedId) return
    setMessage(runEditCommand(game, dispatch, selectedId, cmd))
    if ('remove' in cmd) setSelectedId(null)
  }
  const toggleEditing = () => {
    setEditing((e) => !e)
    select(null)
  }
  // Slime mood: a gift when a study session finishes, sad when one is stopped early, angry after
  // two minutes of looking away while studying, happy while focused.
  const [focus, setFocus] = useState<FocusReading>(null)
  const [distractedMs, setDistractedMs] = useState(0)
  // `n` makes each reaction a new value, so a repeat (sad twice) still restarts its 6 s.
  const [reaction, setReaction] = useState<{ kind: 'gifting' | 'sad'; n: number } | null>(null)
  const [unlocked, setUnlocked] = useState<string | null>(null)
  const [earned, setEarned] = useState(0)
  const studying = timer.timer.phase === 'study' && !timer.timer.paused
  const timerRunning = timer.timer.phase !== 'idle' && !timer.timer.paused
  const prev = useRef(timer.timer)
  useEffect(() => {
    const before = prev.current
    prev.current = timer.timer
    if (before.phase !== 'study' || timer.timer.phase !== 'idle') return
    const finished = timer.timer.finishedCount > before.finishedCount
    setReaction((r) => ({ kind: finished ? 'gifting' : 'sad', n: (r?.n ?? 0) + 1 }))
    if (finished) {
      // Finishing a study session is the only way to unlock an accessory.
      const roll = Math.random()
      setUnlocked(rewardFor(game, roll))
      setEarned(coinsForSession(before.studyMinutes))
      dispatch({ type: 'finishStudy', minutes: before.studyMinutes, roll })
    }
    // Stopped early (the Stop button asks first): the slime is sad and nothing is awarded.
  }, [timer.timer, game, dispatch])
  // The reaction ends on its own timer, so other timer updates cannot cancel it.
  useEffect(() => {
    if (!reaction) return
    const id = setTimeout(() => {
      setReaction(null)
      setUnlocked(null)
    }, REACTION_MS)
    return () => clearTimeout(id)
  }, [reaction])
  useEffect(() => {
    if (!studying) {
      setDistractedMs(0)
      return
    }
    const id = setInterval(() => setDistractedMs((d) => trackDistraction(d, true, focus, 1000)), 1000)
    return () => clearInterval(id)
  }, [studying, focus])
  const mood = slimeMood({ reaction: reaction?.kind ?? null, studying, focus, distractedMs })
  // Turning angry (2 minutes distracted while studying) shakes the room once and growls.
  const [shaking, setShaking] = useState(false)
  const prevMood = useRef<Mood>(mood)
  useEffect(() => prepareAngrySound(), [])
  useEffect(() => {
    const before = prevMood.current
    prevMood.current = mood
    if (!becameAngry(before, mood)) return
    setShaking(true)
    playAngrySound()
  }, [mood])
  // Clear the class after the 400ms shake (also with reduced motion, where no animation runs).
  useEffect(() => {
    if (!shaking) return
    const id = setTimeout(() => setShaking(false), SHAKE_MS)
    return () => clearTimeout(id)
  }, [shaking])

  const time = formatTime(timer.remainingSec)
  const { phase, paused } = timer.timer
  const label = phase === 'idle' ? 'not started' : paused ? 'paused' : phase === 'break' ? 'on a break' : 'studying'
  return (
    <main>
      <section
        className={shaking ? 'hero shake' : 'hero'}
        aria-label="Your slime's room"
      >
        <div className="hero__top">
          <div className="timer-pill" role="timer" aria-label={`Timer ${time}, ${label}`}>
            <span className="dot" aria-hidden="true" />
            <span aria-hidden="true">{time}</span>
          </div>
          <div className="hero__actions">
            <DesktopLinkControls link={desktop} onLaunch={onLaunchDesktop} />
            <Button variant={editing ? 'primary' : undefined} aria-pressed={editing} onClick={toggleEditing}>
              {editing ? 'Finish editing' : 'Edit room'}
            </Button>
          </div>
        </div>
        <RoomCanvas
          game={game}
          editing={editing}
          selectedId={selectedId}
          onSelect={select}
          onMoveTo={(id, x, y) => dispatch({ type: 'moveTo', id, x, y })}
          onKeyCommand={command}
          mood={mood}
          walking={timerRunning}
          slimeOut={desktop.slimeOut}
          onCallBack={desktop.callBack}
        />
        {reaction?.kind === 'gifting' && (
          <p className="room-reward" role="status">
            {`Session done! +${earned} ${earned === 1 ? 'coin' : 'coins'}. `}
            {unlocked ? `You unlocked: ${catalogItem(unlocked)?.name ?? unlocked}.` : 'You have every accessory.'}
          </p>
        )}
        <div className="hero__bottom">
          <WebcamPanel open={consentOpen} onOpenChange={onConsentOpenChange} onConsent={onConsent} onFocusChange={setFocus} />
        </div>
        <div className="hero__timer">
          {/* While editing, the editor takes the timer's place. The timer keeps running and shows in the pill. */}
          {editing ? (
            <RoomEditor game={game} dispatch={dispatch} selectedId={selectedId} onSelect={select} message={message} />
          ) : (
            <TimerPanel timer={timer} />
          )}
        </div>
      </section>
    </main>
  )
}
