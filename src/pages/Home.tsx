import { useEffect, useRef, useState } from 'react'
import { AWAY_MS, DEMO_AWAY_MS, initAway, stepAway } from '../core/welcomeBack'
import { WelcomeBack } from './WelcomeBack'
import { CandyGame } from './CandyGame'
import { DEMO_LIGHTS_OUT_MS, LIGHTS_OUT_MS, lampsOff } from '../core/lightsOut'

// More than any room holds, so lamps keep going off one per second until all are off.
const LAMP_MAX = 8
import { createPortal } from 'react-dom'
import { REACTION_MS, slimeMood, trackDistraction } from '../core/slime'
import { STOPPED_EARLY } from '../core/funnyText'
import { catalogItem } from '../core/game'
import { distractionTickMs } from '../core/demo'
import { DEMO } from './demoMode'
import type { FocusReading } from '../core/slime'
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
import { HeroBar, HeroStatus, WebcamHost, WebcamSlot, isFirstVisit } from './HomeParts'
import type { SessionReward } from './useSessionReward'
import type { TimerController } from './useTimer'
import { useRift } from './useRift'
import { useAngryAlert } from './useAngryAlert'

export interface HomeProps {
  /** Called when the camera's focus reading or the angry mood changes, for the desktop slime. */
  onFocusReport?: (focus: FocusReading, angry: boolean) => void
  timer: TimerController
  store: GameStore
  reward: SessionReward
  desktop: DesktopLink
  onLaunchDesktop: () => void
  consentOpen: boolean
  onConsentOpenChange: (open: boolean) => void
  onConsent: (answer: Exclude<WebcamConsent, 'unknown'>) => void
}

export function Home({ timer, store, reward: { reaction, setReaction }, desktop, onLaunchDesktop, consentOpen, onConsentOpenChange, onConsent, onFocusReport }: HomeProps) {
  const { game, dispatch } = store
  // One DOM node that holds the webcam box, so the camera survives moving it around.
  const [webcamHost] = useState(() => document.createElement('div'))
  const { riftKey, clearRift } = useRift(timer.timer.phase)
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
  const studying = timer.timer.phase === 'study' && !timer.timer.paused
  // The reaction ends on its own timer, so other timer updates cannot cancel it.
  useEffect(() => {
    if (!reaction) return
    const id = setTimeout(() => setReaction(null), REACTION_MS)
    return () => clearTimeout(id)
  }, [reaction, setReaction])
  useEffect(() => {
    if (!studying) {
      setDistractedMs(0)
      return
    }
    const id = setInterval(() => setDistractedMs((d) => trackDistraction(d, true, focus, distractionTickMs(1000, DEMO))), 1000)
    return () => clearInterval(id)
  }, [studying, focus])
  const [welcome, setWelcome] = useState(false)
  const awayRef = useRef(initAway())
  const focusRef = useRef(focus)
  focusRef.current = focus
  useEffect(() => {
    const id = setInterval(() => {
      const r = stepAway(awayRef.current, focusRef.current, Date.now(), DEMO ? DEMO_AWAY_MS : AWAY_MS)
      awayRef.current = r.state
      if (r.show) setWelcome(true)
    }, 1000)
    return () => clearInterval(id)
  }, [])
  useEffect(() => {
    if (!welcome) return
    const id = setTimeout(() => setWelcome(false), 1500)
    return () => clearTimeout(id)
  }, [welcome])
  const mood = slimeMood({ reaction: reaction?.kind ?? null, studying, focus, distractedMs })
  const { shaking } = useAngryAlert(mood === 'angry', studying)
  // Lights out: lamps go off after a while of angry looking-away. Ticks each second while angry.
  const [angrySince, setAngrySince] = useState<number | null>(null)
  const [nowMs, setNowMs] = useState(() => Date.now())
  const isAngry = mood === 'angry' && focus !== 'focused'
  useEffect(() => {
    if (!isAngry) {
      setAngrySince(null)
      return
    }
    const start = Date.now()
    setAngrySince((s) => s ?? start)
    setNowMs(start)
    const id = setInterval(() => setNowMs(Date.now()), 1000)
    return () => clearInterval(id)
  }, [isAngry])
  const reduced = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const lamps = lampsOff(angrySince, nowMs, LAMP_MAX, DEMO ? DEMO_LIGHTS_OUT_MS : LIGHTS_OUT_MS, reduced)
  // The desktop slime follows the camera too.
  useEffect(() => onFocusReport?.(focus, mood === 'angry'), [focus, mood, onFocusReport])

  const time = formatTime(timer.remainingSec)
  const { phase, paused } = timer.timer
  // Candy catch: only during a break. Bonus coins reset when a new break starts.
  const [candyOpen, setCandyOpen] = useState(false)
  const [candyAwarded, setCandyAwarded] = useState(0)
  const onBreak = phase === 'break'
  useEffect(() => {
    setCandyAwarded(0)
    if (!onBreak) setCandyOpen(false)
  }, [onBreak])
  const label = phase === 'idle' ? 'not started' : paused ? 'paused' : phase === 'break' ? 'on a break' : 'studying'
  return (
    <main id="main" className="home" data-shake={shaking ? '' : undefined}>
      <h1 className="visually-hidden">Your slime's room</h1>
      {welcome && <WelcomeBack />}
      <section className="hero" aria-label="Your slime's room">
        <HeroBar
          actions={
            <>
              {!DEMO && <DesktopLinkControls link={desktop} onLaunch={onLaunchDesktop} />}
              <Button variant={editing ? 'primary' : undefined} aria-pressed={editing} onClick={toggleEditing}>
                {editing ? 'Finish editing' : 'Edit room'}
              </Button>
            </>
          }
          status={<HeroStatus phase={phase} time={time} label={label} coins={game.coins} gift={reaction?.kind === 'gifting' ? { earned: reaction.earned } : null} />}
        />
        <RoomCanvas
          game={game}
          editing={editing}
          selectedId={selectedId}
          onSelect={select}
          onMoveTo={(id, x, y) => dispatch({ type: 'moveTo', id, x, y })}
          onKeyCommand={command}
          mood={mood}
          walking={mood !== 'sad'}

          slimeOut={desktop.slimeOut}
          onCallBack={desktop.callBack}
          riftKey={riftKey}
          onRiftEnd={clearRift}
          lampsOff={lamps}
        />
        <div className="hero__timer">
          {reaction?.kind === 'gifting' && (
            <p className="room-reward" role="status">
              {`Session done! +${reaction.earned} ${reaction.earned === 1 ? 'coin' : 'coins'}. `}
              {reaction.unlocked ? `You unlocked: ${catalogItem(reaction.unlocked)?.name ?? reaction.unlocked}.` : 'You have every accessory.'}
            </p>
          )}
          {reaction?.kind === 'sad' && (
            <p className="room-reward" role="status">
              {STOPPED_EARLY}
            </p>
          )}
          {/* While editing, the editor takes the timer's place. The timer keeps running and shows in the pill. */}
          {editing ? (
            <RoomEditor game={game} dispatch={dispatch} selectedId={selectedId} onSelect={select} message={message} onDone={toggleEditing} />
          ) : (
            <TimerPanel timer={timer} firstVisit={isFirstVisit(game)} webcam={<WebcamHost host={webcamHost} />} />
          )}
          {onBreak && !candyOpen && <Button onClick={() => setCandyOpen(true)}>Play</Button>}
          {onBreak && candyOpen && (
            <CandyGame
              paused={paused}
              reduced={reduced}
              awarded={candyAwarded}
              onCoins={(n) => {
                setCandyAwarded((a) => a + n)
                dispatch({ type: 'grantCoins', amount: n })
              }}
              onClose={() => setCandyOpen(false)}
            />
          )}
          {editing && <WebcamHost host={webcamHost} />}
          {createPortal(
            <WebcamSlot>
              <WebcamPanel open={consentOpen} timerActive={phase !== 'idle'} onOpenChange={onConsentOpenChange} onConsent={onConsent} onFocusChange={setFocus} />
            </WebcamSlot>,
            webcamHost,
          )}
        </div>
      </section>
    </main>
  )
}
