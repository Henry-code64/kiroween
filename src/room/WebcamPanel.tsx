import { useEffect, useRef, useState } from 'react'
import { Button } from '../components/Button'
import { Panel } from '../components/Panel'

type Status = 'idle' | 'asking' | 'on' | 'off' | 'error'

/** Consent-first webcam box. Video stays in this element; nothing is recorded or sent. */
export function WebcamPanel() {
  const [open, setOpen] = useState(false)
  const [status, setStatus] = useState<Status>('idle')
  const video = useRef<HTMLVideoElement>(null)
  const stream = useRef<MediaStream | null>(null)

  const stop = () => {
    stream.current?.getTracks().forEach((t) => t.stop())
    stream.current = null
  }
  useEffect(() => stop, [])

  useEffect(() => {
    if (status === 'on' && video.current) video.current.srcObject = stream.current
  }, [status])

  const allow = async () => {
    setStatus('asking')
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ video: true, audio: false })
      setStatus('on')
    } catch {
      setStatus('error')
    }
  }
  const skip = () => {
    stop()
    setStatus('off')
  }

  return (
    <div className="webcam">
      <Button aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        Set up webcam
      </Button>
      {open && (
        <Panel className="webcam__panel" role="dialog" aria-label="Webcam focus check">
          <p className="small">
            Study Slime can use your camera to tell if you are focused. Video is analysed on your
            device only. It is never recorded, saved or sent anywhere.
          </p>
          {status === 'on' && <video ref={video} autoPlay muted playsInline className="webcam__video" />}
          {status === 'error' && (
            <p className="small" role="alert">
              Camera unavailable or blocked. You can still study without it.
            </p>
          )}
          {status === 'off' && <p className="small">Studying without webcam.</p>}
          <div className="webcam__actions">
            {status === 'on' ? (
              <Button onClick={skip}>Turn off camera</Button>
            ) : (
              <Button variant="primary" onClick={allow} disabled={status === 'asking'}>
                Allow camera
              </Button>
            )}
            <Button onClick={skip}>Start without webcam</Button>
          </div>
        </Panel>
      )}
    </div>
  )
}
