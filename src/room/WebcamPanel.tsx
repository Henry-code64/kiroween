import { useEffect, useId, useRef, useState } from 'react'
import { Button } from '../components/Button'
import { Panel } from '../components/Panel'
import type { FocusState } from '../core/focus'
import { CAMERA_DENIED } from '../core/funnyText'
import { startFocusDetector } from './focusDetector'

type Status = 'idle' | 'asking' | 'on' | 'off' | 'error'
type Detection = 'loading' | 'running' | 'failed'

const FOCUS_TEXT: Record<FocusState, string> = {
  focused: 'Focused',
  'looking away': 'Looking away',
  away: 'Away from desk',
}

/**
 * Consent-first webcam box. The explanation dialog closes once the player answers.
 * With the camera on, a small live preview sits in this slot (bottom right of the hero).
 * Video stays in the <video> element; nothing is recorded or sent.
 */
interface Props {
  open: boolean
  /** A study session or break is in progress (paused counts). The camera turns off when it ends. */
  timerActive: boolean
  onOpenChange: (open: boolean) => void
  /** Called when the player answers: camera on, or "Start without webcam" / camera off. */
  onConsent: (answer: 'granted' | 'declined') => void
  /** The focus state read by the model, or null while unknown or with the camera off. */
  onFocusChange?: (state: FocusState | null) => void
}

export function WebcamPanel({ open, timerActive, onOpenChange, onConsent, onFocusChange }: Props) {
  const [status, setStatus] = useState<Status>('idle')
  const [detection, setDetection] = useState<Detection>('loading')
  const [focus, setFocus] = useState<FocusState | null>(null)
  const focusListener = useRef(onFocusChange)
  focusListener.current = onFocusChange
  const video = useRef<HTMLVideoElement>(null)
  const stream = useRef<MediaStream | null>(null)
  // Goes up on every request and every stop, so a late answer to an old camera prompt is ignored.
  const request = useRef(0)
  const headingId = useId()
  const setupButton = useRef<HTMLButtonElement>(null)
  const allowButton = useRef<HTMLButtonElement>(null)

  // Focus the main answer when the box opens.
  useEffect(() => {
    if (open) allowButton.current?.focus()
  }, [open])

  const stop = () => {
    request.current++
    stream.current?.getTracks().forEach((t) => t.stop())
    stream.current = null
  }
  useEffect(() => stop, [])

  // The cleanup runs when the session or break ends. A prompt still waiting for an answer is left alone.
  useEffect(() => {
    if (!timerActive) return
    return () => {
      if (!stream.current) return
      stop()
      setStatus('off')
    }
  }, [timerActive])

  useEffect(() => {
    if (status === 'on' && video.current) video.current.srcObject = stream.current
  }, [status])

  // Run the focus model while the camera is on. Turning the camera off stops it.
  useEffect(() => {
    const el = video.current
    if (status !== 'on' || !el) return
    let cancelled = false
    let stopDetector: (() => void) | null = null
    setDetection('loading')
    setFocus(null)
    startFocusDetector(el, (state) => {
      setFocus(state)
      focusListener.current?.(state)
    }).then(
      (detector) => {
        if (cancelled) return detector.stop()
        stopDetector = detector.stop
        setDetection('running')
      },
      (err: unknown) => {
        console.error(err)
        if (!cancelled) setDetection('failed')
      },
    )
    return () => {
      cancelled = true
      stopDetector?.()
      focusListener.current?.(null)
    }
  }, [status])

  const allow = async () => {
    const id = ++request.current
    setStatus('asking')
    try {
      const camera = await navigator.mediaDevices.getUserMedia({ video: true, audio: false })
      if (id !== request.current) return camera.getTracks().forEach((t) => t.stop())
      stream.current = camera
      setStatus('on')
      onOpenChange(false)
      onConsent('granted')
    } catch {
      if (id === request.current) setStatus('error') // keep the dialog open to explain
    }
  }
  const turnOff = () => {
    stop()
    setStatus('off')
    onOpenChange(false)
    onConsent('declined')
  }

  if (status === 'on') {
    return (
      <div className="webcam">
        <div className="webcam__live" data-focus={focus ?? 'unknown'} role="group" aria-label="Your camera preview">
          <video ref={video} autoPlay muted playsInline aria-label="Camera preview, stays on this device" />
          <p className="webcam__focus" role="status">
            {detection === 'loading'
              ? 'Loading focus check…'
              : detection === 'failed'
                ? 'Focus check could not load. Studying still works. If you are offline, reconnect and turn the camera off and on.'
                : focus === null
                  ? 'Looking for you...'
                  : FOCUS_TEXT[focus]}
          </p>
          <Button onClick={turnOff}>Turn off camera</Button>
        </div>
      </div>
    )
  }

  return (
    <div className="webcam">
      <div className="webcam__actions">
        <Button ref={setupButton} aria-expanded={open} onClick={() => onOpenChange(!open)}>
          Set up webcam
        </Button>
        {/* The open panel has its own copy of this button, so only one shows at a time. */}
        {!open && <Button onClick={turnOff}>Start without webcam</Button>}
      </div>
      {open && (
        <Panel
          className="webcam__panel"
          role="group"
          aria-labelledby={headingId}
          onKeyDown={(e) => {
            if (e.key !== 'Escape') return
            e.stopPropagation()
            onOpenChange(false)
            setupButton.current?.focus()
          }}
        >
          <h3 id={headingId}>Use your camera to check focus?</h3>
          <ul className="webcam__list">
            <li>Video is checked on this device only.</li>
            <li>Nothing is recorded, saved or sent.</li>
            <li>Only a label like "Focused" is used, and it is never kept.</li>
          </ul>
          {status === 'error' && (
            <div className="notice notice--error" role="alert">
              {CAMERA_DENIED} Camera blocked or not found. Allow it in your browser settings, or study without it.
            </div>
          )}
          <div className="webcam__actions">
            <Button ref={allowButton} variant="primary" onClick={allow} disabled={status === 'asking'}>
              {status === 'asking' ? 'Waiting for your browser…' : status === 'error' ? 'Try again' : 'Allow camera'}
            </Button>
            <Button onClick={turnOff}>Start without webcam</Button>
          </div>
        </Panel>
      )}
    </div>
  )
}
