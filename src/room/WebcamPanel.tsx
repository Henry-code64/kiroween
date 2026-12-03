import { useEffect, useRef, useState } from 'react'
import { Button } from '../components/Button'
import { Panel } from '../components/Panel'
import type { FocusState } from '../core/focus'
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
              ? 'Loading focus check...'
              : detection === 'failed'
                ? 'Focus check could not load. You can keep studying.'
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
      <Button aria-expanded={open} onClick={() => onOpenChange(!open)}>
        Set up webcam
      </Button>
      {open && (
        <Panel className="webcam__panel" role="dialog" aria-label="Webcam focus check">
          <p className="small">
            Study Slime can use your camera to tell if you are focused. Video is analysed on your
            device only. It is never recorded, saved or sent anywhere.
          </p>
          {status === 'error' && (
            <p className="small" role="alert">
              Camera unavailable or blocked. You can still study without it.
            </p>
          )}
          <div className="webcam__actions">
            <Button variant="primary" onClick={allow} disabled={status === 'asking'}>
              Allow camera
            </Button>
            <Button onClick={turnOff}>Start without webcam</Button>
          </div>
        </Panel>
      )}
    </div>
  )
}
