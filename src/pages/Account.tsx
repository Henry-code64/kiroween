import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Button } from '../components/Button'
import type { CloudSave } from './useCloudSave'
import { DEMO } from './demoMode'

type Mode = 'signIn' | 'signUp' | 'reset' | 'newPassword'

const TITLES: Record<Mode, string> = {
  signIn: 'Sign in',
  signUp: 'Create account',
  reset: 'Reset password',
  newPassword: 'Choose a new password',
}
const SUBMIT: Record<Mode, string> = {
  signIn: 'Sign in',
  signUp: 'Create account',
  reset: 'Send reset link',
  newPassword: 'Save password',
}

/** Sign-in controls in the navigation bar. Renders nothing when Supabase is not configured. */
export function Account({ cloud }: { cloud: CloudSave }) {
  const [open, setOpen] = useState<Mode | null>(null)
  if (!cloud.enabled) return null
  const mode = cloud.recovering ? 'newPassword' : open
  const close = () => {
    setOpen(null)
    cloud.endRecovery()
  }
  return (
    <>
      <button type="button" className="nav__link" title={cloud.user?.email} onClick={() => (cloud.user ? void cloud.signOut() : setOpen('signIn'))}>
        {cloud.user ? 'Sign out' : 'Sign in'}
      </button>
      <span role="status">{cloud.error}</span>
      {/* A signed-in player only ever needs the new-password form. */}
      {mode && (!cloud.user || mode === 'newPassword') && <AccountDialog key={mode} mode={mode} cloud={cloud} onMode={setOpen} onClose={close} />}
    </>
  )
}

interface DialogProps {
  mode: Mode
  cloud: CloudSave
  onMode: (mode: Mode) => void
  onClose: () => void
}

function AccountDialog({ mode, cloud, onMode, onClose }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal()
  }, [])

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const email = String(form.get('email') ?? '')
    const password = String(form.get('password') ?? '')
    setBusy(true)
    setMessage('')
    const result = await (mode === 'signIn'
      ? cloud.signIn(email, password)
      : mode === 'signUp'
        ? cloud.signUp(email, password)
        : mode === 'reset'
          ? cloud.sendReset(email)
          : cloud.setPassword(password)
    ).catch(() => 'Could not reach the server. Try again.')
    setBusy(false)
    setMessage(result)
    if (!result) onClose()
  }

  return (
    <dialog ref={ref} className="confirm" aria-labelledby="account-title" onClose={onClose}>
      <form className="account-form" onSubmit={(e) => void submit(e)}>
        <h2 id="account-title">{TITLES[mode]}</h2>
        {(mode === 'signIn' || mode === 'signUp') && (
          <p className="small muted">Optional. We store your progress and your sign-in email. We never send or save anything from your camera.</p>
        )}
        {mode !== 'newPassword' && (
          <label>
            Email
            <input name="email" type="email" autoComplete="email" required />
          </label>
        )}
        {mode !== 'reset' && (
          <label>
            Password
            <input
              name="password"
              type="password"
              autoComplete={mode === 'signIn' ? 'current-password' : 'new-password'}
              minLength={mode === 'signIn' ? undefined : 8}
              required
            />
          </label>
        )}
        <p role="status">{message}</p>
        <div className="confirm__actions">
          <Button type="submit" variant="primary" disabled={busy}>{SUBMIT[mode]}</Button>
          {mode === 'signIn' && <Button onClick={() => onMode('signUp')}>New account</Button>}
          {mode === 'signIn' && <Button onClick={() => onMode('reset')}>Forgot password</Button>}
          {(mode === 'signUp' || mode === 'reset') && <Button onClick={() => onMode('signIn')}>Back to sign in</Button>}
          <Button onClick={onClose}>Cancel</Button>
        </div>
        {(mode === 'signIn' || mode === 'signUp') && !DEMO && (
          <button type="button" className="nav__link" onClick={() => location.assign(location.pathname + '?demo')}>
            Try the demo, no account needed
          </button>
        )}
      </form>
    </dialog>
  )
}
