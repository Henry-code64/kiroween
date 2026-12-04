import { useState } from 'react'
import { GUIDE_KEY, GUIDE_LINES, nextGuideStep, shouldShowGuide } from '../core/ghostGuide'

function isDemo(): boolean {
  if (typeof window === 'undefined') return false
  return new URLSearchParams(window.location.search).has('demo')
}

export function GhostGuide() {
  const [demo] = useState(isDemo)
  const [open, setOpen] = useState(() => {
    if (typeof window === 'undefined') return false
    try {
      return shouldShowGuide(isDemo(), window.localStorage)
    } catch {
      return true
    }
  })
  const [step, setStep] = useState(0)

  if (!open) return null

  const dismiss = () => {
    setOpen(false)
    if (!demo) {
      try {
        window.localStorage.setItem(GUIDE_KEY, '1')
      } catch {
        // storage unavailable: the guide may show again next visit
      }
    }
  }

  return (
    <>
      <button
        type="button"
        className="ghost-guide"
        aria-label="Next tip from the ghost"
        onClick={() => setStep(nextGuideStep(step))}
      >
        <span className="ghost-guide__ghost" aria-hidden="true" />
      </button>
      <p className="bubble ghost-guide__bubble" role="status">
        {GUIDE_LINES[step]}
        <button type="button" className="btn ghost-guide__close" aria-label="Dismiss guide" onClick={dismiss}>
          ×
        </button>
      </p>
    </>
  )
}
