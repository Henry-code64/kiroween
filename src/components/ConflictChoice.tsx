import type { SaveData } from '../core/save'
import type { CloudChoice, CloudPick } from '../pages/useCloud'
import { Button } from './Button'

/** "2026-12-03 00:00 UTC" from the database text, or the text itself when it is not a date. */
export function formatChange(updatedAt: string): string {
  const time = Date.parse(updatedAt)
  return Number.isNaN(time) ? updatedAt : `${new Date(time).toISOString().slice(0, 16).replace('T', ' ')} UTC`
}

function Facts({ save, change }: { save: SaveData; change: string }) {
  return (
    <ul className="account__facts">
      <li>Coins: {save.coins}</li>
      <li>Level: {save.level}</li>
      <li>Last change: {change}</li>
    </ul>
  )
}

interface ConflictProps {
  device: SaveData
  online: SaveData
  updatedAt: string
  /** The device progress came from another account (R16). */
  otherAccount: boolean
  onChoose: (pick: CloudPick) => void
}

/** The player picks which save to keep. The other one is backed up first. Neither button is primary. */
export function ConflictChoice({ device, online, updatedAt, otherAccount, onChoose }: ConflictProps) {
  return (
    <>
      {otherAccount && (
        <p className="account__note">
          The progress on this device came from another account. Using it replaces this account's online save.
        </p>
      )}
      <p className="account__note">The save you do not pick is kept as a backup on this device.</p>
      <div className="account__choices">
        <div className="account__choice">
          <h3 className="account__choice-title">This device</h3>
          <Facts save={device} change="not recorded" />
          <Button variant="secondary" onClick={() => onChoose('device')}>Use this device's save</Button>
        </div>
        <div className="account__choice">
          <h3 className="account__choice-title">Online save</h3>
          <Facts save={online} change={formatChange(updatedAt)} />
          <Button variant="secondary" onClick={() => onChoose('online')}>Use online save</Button>
        </div>
      </div>
    </>
  )
}

/** Another account used this device and this account has no online save yet (R16). */
export function OwnerChoice({ onChoose }: { onChoose: (pick: CloudPick) => void }) {
  return (
    <div className="account__actions">
      <Button variant="secondary" onClick={() => onChoose('device')}>Use this device's progress</Button>
      <Button variant="secondary" onClick={() => onChoose('fresh')}>Start fresh</Button>
    </div>
  )
}

/** Shows the right question for a choice. */
export function CloudChoiceView({ choice, device, onChoose }: { choice: CloudChoice; device: SaveData; onChoose: (pick: CloudPick) => void }) {
  return choice.kind === 'conflict' ? (
    <ConflictChoice device={device} online={choice.online} updatedAt={choice.updatedAt} otherAccount={choice.otherAccount} onChoose={onChoose} />
  ) : (
    <OwnerChoice onChoose={onChoose} />
  )
}
