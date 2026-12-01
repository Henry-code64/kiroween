import { useEffect, useRef, useState } from 'react'
import { Button } from '../components/Button'
import { Panel } from '../components/Panel'
import { formatTime, MAX_BREAK_MINUTES, MAX_MINUTES, MIN_BREAK_MINUTES, MIN_MINUTES } from '../core/timer'
import { MinutesWheel } from './MinutesWheel'
import type { TimerController } from './useTimer'

const PRESETS = [
  { study: 25, rest: 5 },
  { study: 55, rest: 15 },
]

function statusLine(phase: string, paused: boolean, breakPending: boolean): string {
  if (breakPending) return 'Session done. Choose your break time, then start the break or skip it.'
  if (phase === 'idle') return 'Pick a preset, or scroll the minutes to adjust.'
  if (paused) return 'Paused. Resume to carry on, or stop to change the time.'
  return phase === 'break' ? 'Break time. Stop the break to change the time.' : 'Studying. Pause or stop the session to change the time.'
}

/** Study timer: start, pause, resume, stop, and the break step after a session. */
export function TimerPanel({ timer: { timer, dispatch, remainingSec } }: { timer: TimerController }) {
  const listRef = useRef<HTMLDivElement>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [confirming, setConfirming] = useState(false)
  const resumeOnCancel = useRef(false)
  const idle = timer.phase === 'idle'
  const onBreak = timer.phase === 'break'
  const noun = onBreak ? 'break' : 'session'
  const isPreset = PRESETS.some((p) => p.study === timer.studyMinutes && p.rest === timer.breakMinutes)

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
  return (
    <Panel as="section" className="timer" aria-labelledby="timer-title">
      <div className="timer__main">
        <h2 id="timer-title">Study timer</h2>
        <p className="timer__readout">{formatTime(remainingSec)}</p>
        <div className="presets" role="group" aria-label="Presets">
          {PRESETS.map((p) => (
            <Button
              key={p.study}
              aria-pressed={timer.studyMinutes === p.study && timer.breakMinutes === p.rest}
              disabled={!idle}
              onClick={() => dispatch({ type: 'preset', studyMinutes: p.study, breakMinutes: p.rest })}
            >
              <span>{p.study} / {p.rest}</span>
              <span className="preset__sub">study / break</span>
            </Button>
          ))}
          <Button aria-pressed={!isPreset} disabled={!idle} onClick={() => listRef.current?.focus()}>
            Custom
          </Button>
        </div>
        <p className="small muted" role="status">
          {statusLine(timer.phase, timer.paused, timer.breakPending)}
        </p>
      </div>
      <div className="timer__side">
        {timer.breakPending ? (
          <MinutesWheel
            key="break"
            value={timer.breakMinutes}
            min={MIN_BREAK_MINUTES}
            max={MAX_BREAK_MINUTES}
            label="Break minutes"
            onChange={(m) => dispatch({ type: 'setBreakMinutes', minutes: m })}
            listRef={listRef}
          />
        ) : (
          <MinutesWheel
            key="study"
            value={timer.studyMinutes}
            min={MIN_MINUTES}
            max={MAX_MINUTES}
            label="Study minutes"
            disabled={!idle}
            onChange={(m) => dispatch({ type: 'setStudyMinutes', minutes: m })}
            listRef={listRef}
          />
        )}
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
