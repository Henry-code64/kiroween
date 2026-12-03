import { useState } from 'react'
import type { FormEvent } from 'react'
import type { SyncStatus } from '../core/cloudSave'
import type { SaveData } from '../core/save'
import type { CloudChoice, CloudPick, LogoutPick } from '../pages/useCloud'
import { Button } from './Button'
import { CloudChoiceView } from './ConflictChoice'
import { Panel } from './Panel'

const NOTE =
  'Sign in to keep a copy of your game progress online and use it on other devices. ' +
  'We store your game progress and the email you sign in with. ' +
  'We never send or save anything from your camera. ' +
  'You can keep playing without an account.'

const LOGOUT_QUESTION = 'Keep your progress on this device, or clear it? Your online save stays online.'
const LOGOUT_UNSYNCED =
  'Your last change is not saved online yet. Clearing this device will lose it. ' +
  'Keep progress on this device to avoid that.'

const DELETE_QUESTION =
  'This removes your online save for good. Your progress stays on this device. ' +
  'You will be signed out, and your account itself is not deleted.'

const STATUS_TEXT: Record<Exclude<SyncStatus, 'off'>, string> = {
  'signed-out': 'Not signed in. Your progress is saved on this device.',
  checking: 'Checking your online save…',
  synced: 'Saved online',
  offline: 'You are offline. Your progress is saved on this device.',
  error: 'We could not reach your online save. Your progress on this device is safe.',
  invalid: 'We could not read your online save. Your progress on this device is safe.',
  conflict: 'Your online save and this device differ. Nothing was changed.',
  'ask-owner': 'This device has progress from another account.',
}

/** The status line in words. Colour only supports it. */
export function statusText(status: SyncStatus): string {
  return status === 'off' ? '' : STATUS_TEXT[status]
}

function modifier(status: SyncStatus): string {
  switch (status) {
    case 'synced':
      return ' account__status--synced'
    case 'offline':
      return ' account__status--offline'
    case 'error':
    case 'invalid':
      return ' account__status--error'
    case 'conflict':
    case 'ask-owner':
      return ' account__status--conflict'
    default:
      return ''
  }
}

interface Props {
  status: SyncStatus
  /** Browser connectivity. Offline disables sign-in even before there is a user. */
  online: boolean
  signedIn: boolean
  email: string | null
  /** A one-off line from sign-in or sign-out (for example "Check your email"). Shown only while signed out. */
  message: string | null
  onSignIn: (email: string) => void
  onSignOut: () => void
  /** The question waiting for the player (a conflict or another account's progress). */
  choice?: CloudChoice | null
  /** This device's save, shown beside the online one. */
  device?: SaveData
  onChoose?: (pick: CloudPick) => void
  /** Set while the logout question is open. `unsynced` means the last change is not online yet. */
  logout?: { unsynced: boolean } | null
  onLogout?: (pick: LogoutPick) => void
  onCancelLogout?: () => void
  /** Opens the delete confirmation. When absent, no delete button is shown. */
  onRequestDelete?: () => void
  /** True while the player is asked to confirm deleting the online save. */
  deleteAsk?: boolean
  /** Confirms the deletion. */
  onDelete?: () => void
  onCancelDelete?: () => void
  /** Result of a failed or partial delete, shown while still signed in. */
  deleteMessage?: string | null
}

/** Online-save panel. Hidden when cloud save is not configured. Markup follows the spec's design.md note. */
export function AccountPanel({ status: syncStatus, online, signedIn, email, message, onSignIn, onSignOut, choice, device, onChoose, logout, onLogout, onCancelLogout, onRequestDelete, deleteAsk, onDelete, onCancelDelete, deleteMessage }: Props) {
  const [typed, setTyped] = useState('')
  if (syncStatus === 'off') return null
  const status: SyncStatus = syncStatus === 'signed-out' && !online ? 'offline' : syncStatus
  const offline = status === 'offline'
  const reason = offline ? 'account-status' : undefined

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!offline) onSignIn(typed)
  }

  return (
    <Panel as="section" className="account" aria-labelledby="account-title">
      <h2 className="account__title" id="account-title">Online save</h2>
      <p className="account__note">{NOTE}</p>
      {signedIn ? (
        <>
          <p className="account__user">{email ? `Signed in as ${email}` : 'Signed in'}</p>
          {logout ? (
            <>
              <p className="account__note" id="account-logout-note">
                {logout.unsynced ? LOGOUT_UNSYNCED : LOGOUT_QUESTION}
              </p>
              <div className="account__actions">
                <Button variant="secondary" onClick={() => onLogout?.('keep')}>Keep progress on this device</Button>
                <Button variant="secondary" aria-describedby="account-logout-note" onClick={() => onLogout?.('clear')}>
                  Clear this device
                </Button>
                <Button variant="secondary" onClick={onCancelLogout}>Cancel sign out</Button>
              </div>
            </>
          ) : deleteAsk ? (
            <>
              <p className="account__note" id="account-delete-note">{DELETE_QUESTION}</p>
              <div className="account__actions">
                <Button variant="secondary" aria-describedby="account-delete-note" onClick={onDelete}>
                  Delete my cloud save for good
                </Button>
                <Button variant="secondary" onClick={onCancelDelete}>Keep my cloud save</Button>
              </div>
            </>
          ) : (
            <div className="account__actions">
              <Button variant="secondary" onClick={onSignOut}>Sign out</Button>
              {onRequestDelete && <Button variant="secondary" onClick={onRequestDelete}>Delete my cloud save</Button>}
            </div>
          )}
          {deleteMessage && <p className="account__note" role="alert">{deleteMessage}</p>}
        </>
      ) : (
        <form onSubmit={submit}>
          <div className="account__field">
            <label className="account__label" htmlFor="account-email">Email address</label>
            <input
              className="account__input"
              id="account-email"
              type="email"
              autoComplete="email"
              value={typed}
              disabled={offline}
              aria-describedby={reason}
              onChange={(e) => setTyped(e.target.value)}
            />
          </div>
          <div className="account__actions">
            <Button variant="primary" type="submit" disabled={offline} aria-describedby={reason}>Send sign-in link</Button>
          </div>
        </form>
      )}
      {choice && device && onChoose && <CloudChoiceView choice={choice} device={device} onChoose={onChoose} />}
      <p className={`account__status${modifier(status)}`} id="account-status" role="status">
        {status === 'signed-out' && message ? message : statusText(status)}
      </p>
    </Panel>
  )
}
