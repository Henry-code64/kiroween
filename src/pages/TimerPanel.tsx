import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Button } from '../components/Button'
import { Panel } from '../components/Panel'
import { formatTime, MAX_BREAK_MINUTES, MAX_MINUTES, MIN_BREAK_MINUTES, MIN_MINUTES } from '../core/timer'
import { ChoiceWheel } from './ChoiceWheel'
import { MinutesWheel } from './MinutesWheel'
import { MUSIC_CHOICES, playMusic } from './focusMusic'
import type { MusicChoice } from './focusMusic'
import type { TimerController } from './useTimer'

const PRESETS = [
  { study: 25, rest: 5 },
  { study: 55, rest: 15 },
]

function statusWord(phase: string, paused: boolean): string {
  if (paused) return 'Paused'
  return phase === 'break' ? 'Break' : 'Studying'
}

function statusLine(phase: string, paused: boolean, breakPending: boolean, firstVisit: boolean): string {
  if (breakPending) return 'Session done. Choose your break time.'
  if (phase === 'idle') {
    return firstVisit
      ? 'Study for a set time to earn coins. Spend them in the Shop on things for your slime.'
      : 'Pick a preset or scroll the minutes.'
  }
  if (paused) return 'Paused. Resume to carry on, or stop to change the time.'
  return phase === 'break' ? 'Break time. Stop the break to change the time.' : 'Studying. Pause or stop the session to change the time.'
}

/** Study timer: start, pause, resume, stop, and the break step after a session. */
export function TimerPanel({
  timer: { timer, dispatch, remainingSec },
  firstVisit = false,
  initialCustom,
  webcam,
}: {
  timer: TimerController
  firstVisit?: boolean
  initialCustom?: boolean
  /** Webcam note and buttons, shown in the panel right under the start button. */
  webcam?: ReactNode
}) {
  const studyRef = useRef<HTMLDivElement>(null)
  const breakRef = useRef<HTMLDivElement>(null)
  const focusStudy = useRef(false)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [confirming, setConfirming] = useState(false)
  const [music, setMusic] = useState<MusicChoice>('off')
  // Off by default and not saved. Stops when changed or when the panel unmounts.
  useEffect(() => playMusic(music), [music])
  const resumeOnCancel = useRef(false)
  const idle = timer.phase === 'idle'
  const onBreak = timer.phase === 'break'
  const showPresets = idle && !timer.breakPending
  const noun = onBreak ? 'break' : 'session'
  const isPreset = PRESETS.some((p) => p.study === timer.studyMinutes && p.rest === timer.breakMinutes)
  const [custom, setCustom] = useState(initialCustom ?? !isPreset)
  const showCustom = showPresets && custom
  // The study wheel is a new element when Custom opens, so focus it after the render.
  useEffect(() => {
    if (custom && focusStudy.current) {
      focusStudy.current = false
      studyRef.current?.focus()
    }
  }, [custom])
  const openCustom = () => {
    if (showCustom) {
      studyRef.current?.focus()
      return
    }
    focusStudy.current = true
    setCustom(true)
  }

  const studying = timer.phase === 'study'
  const stopRef = useRef<HTMLButtonElement>(null)
  const startRef = useRef<HTMLButtonElement>(null)
  // Native <dialog>: showModal traps focus and closes on Escape. Where showModal is missing or
  // fails, the dialog is opened as a plain popup instead, so Stop always shows the question.
  useEffect(() => {
    const el = dialogRef.current
    if (!el) return
    if (confirming && studying && !el.open) {
      try {
        el.showModal()
      } catch {
        el.setAttribute('open', '')
      }
      el.querySelector<HTMLButtonElement>('button')?.focus()
    }
    if ((!confirming || !studying) && el.open) {
      el.close?.()
      el.removeAttribute('open')
      // Back to Stop after "Keep studying"; to Start once the session has stopped.
      ;(stopRef.current ?? startRef.current)?.focus()
    }
  }, [confirming, studying])
  // The session ended some other way while the dialog was open.
  useEffect(() => {
    if (!studying) setConfirming(false)
  }, [studying])
  const askToStop = () => {
    resumeOnCancel.current = !timer.paused
    if (!timer.paused) dispatch({ type: 'pause' })
    setConfirming(true)
  }
  const keepStudying = () => {
    setConfirming(false)
    if (resumeOnCancel.current) dispatch({ type: 'resume' })
  }
  const stopSession = () => {
    setConfirming(false)
    dispatch({ type: 'stop' })
  }
  const startBlock = (
    <>
    <div className="timer__start">
      {idle ? (
        <>
          <Button ref={startRef} variant="primary" onClick={() => dispatch({ type: 'start' })}>
            {timer.breakPending ? 'Start break' : 'Start session'}
          </Button>
          {timer.breakPending && <Button onClick={() => dispatch({ type: 'stop' })}>Skip break</Button>}
        </>
      ) : (
        <>
          <Button variant="primary" onClick={() => dispatch({ type: timer.paused ? 'resume' : 'pause' })}>
            {timer.paused ? `Resume ${noun}` : `Pause ${noun}`}
          </Button>
          <Button ref={stopRef} onClick={studying ? askToStop : () => dispatch({ type: 'stop' })}>{`Stop ${noun}`}</Button>
        </>
      )}
    </div>
    {webcam}
    </>
  )
  return (
    <Panel
      as="section"
      className="timer"
      aria-labelledby="timer-title"
      data-phase={timer.phase}
      data-paused={timer.paused ? '' : undefined}
    >
      <div className="timer__main">
        <h2 id="timer-title">Study timer</h2>
        {!idle && (
          <p className="timer__status" role="status">
            {statusWord(timer.phase, timer.paused)}
          </p>
        )}
        <p className="timer__readout">{formatTime(remainingSec)}</p>
        {showPresets && (
          <div className="presets" role="group" aria-label="Presets">
            {PRESETS.map((p) => (
              <Button
                key={p.study}
                aria-pressed={!custom && timer.studyMinutes === p.study && timer.breakMinutes === p.rest}
                onClick={() => {
                  setCustom(false)
                  dispatch({ type: 'preset', studyMinutes: p.study, breakMinutes: p.rest })
                }}
              >
                <span>{p.study} / {p.rest}</span>
                <span className="preset__sub">study / break</span>
              </Button>
            ))}
            <Button aria-pressed={custom || !isPreset} onClick={openCustom}>
              <span>Custom</span>
              <span className="preset__sub">set study and break</span>
            </Button>
          </div>
        )}
      </div>
      <div className="timer__side" data-custom={showCustom ? '' : undefined}>
        {timer.breakPending ? (
          <MinutesWheel
            key="break"
            value={timer.breakMinutes}
            min={MIN_BREAK_MINUTES}
            max={MAX_BREAK_MINUTES}
            label="Break minutes"
            onChange={(m) => dispatch({ type: 'setBreakMinutes', minutes: m })}
            listRef={breakRef}
          />
        ) : showPresets && !custom && (
          <>
            <span className="timer__wheel-label" aria-hidden="true">Minutes</span>
            <p className="small muted">Scroll the wheel to set minutes</p>
            <MinutesWheel
              key="study"
              value={timer.studyMinutes}
              min={MIN_MINUTES}
              max={MAX_MINUTES}
              label="Study minutes"
              disabled={!idle}
              onChange={(m) => dispatch({ type: 'setStudyMinutes', minutes: m })}
              listRef={studyRef}
            />
          </>
        )}
        {showCustom && startBlock}
        {showCustom && (
          <div className="timer__wheels">
            <div className="timer__wheel">
              <span className="timer__wheel-label" aria-hidden="true">Study minutes</span>
              <MinutesWheel
                key="custom-study"
                value={timer.studyMinutes}
                min={MIN_MINUTES}
                max={MAX_MINUTES}
                label="Study minutes"
                idPrefix="study-wheel"
                compact
                onChange={(m) => dispatch({ type: 'setStudyMinutes', minutes: m })}
                listRef={studyRef}
              />
            </div>
            <div className="timer__wheel">
              <span className="timer__wheel-label" aria-hidden="true">Break minutes</span>
              <MinutesWheel
                key="custom-break"
                value={timer.breakMinutes}
                min={MIN_BREAK_MINUTES}
                max={MAX_BREAK_MINUTES}
                label="Break minutes"
                idPrefix="break-wheel"
                compact
                onChange={(m) => dispatch({ type: 'setBreakMinutes', minutes: m })}
                listRef={breakRef}
              />
            </div>
          </div>
        )}
        {!showCustom && startBlock}
        <div className="timer__wheel">
          <span className="timer__wheel-label" aria-hidden="true">Focus music</span>
          <ChoiceWheel
            options={MUSIC_CHOICES}
            value={music}
            label="Focus music"
            idPrefix="music-wheel"
            onChange={(v) => setMusic(v as MusicChoice)}
          />
        </div>
        <p className="small muted">
          {showCustom ? 'Scroll each wheel to set study and break minutes.' : statusLine(timer.phase, timer.paused, timer.breakPending, firstVisit)}
        </p>
      </div>
      <dialog
        ref={dialogRef}
        className="confirm"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-text"
        onCancel={(e) => {
          e.preventDefault() // Escape means "keep studying"
          keepStudying()
        }}
        onKeyDown={(e) => {
          // The plain-popup fallback gets no cancel event, so handle Escape here too.
          if (e.key === 'Escape') {
            e.preventDefault()
            keepStudying()
          }
        }}
      >
        <h2 id="confirm-title">Stop session?</h2>
        <p id="confirm-text">A session stopped midway won't award you any coins.</p>
        <div className="confirm__actions">
          <Button variant="primary" onClick={keepStudying}>Keep studying</Button>
          <Button onClick={stopSession}>Stop without coins</Button>
        </div>
      </dialog>
    </Panel>
  )
}
