import { app, Menu, nativeImage, Tray } from 'electron'
import type { MenuItemConstructorOptions } from 'electron'
import * as path from 'node:path'
import type { PetState } from '../../src/core/petState'

export const DEFAULT_TOOLTIP = 'Study Slime'

export function trayIcon() {
  const icon = nativeImage.createFromPath(path.join(__dirname, '..', 'assets', 'tray.png'))
  return process.platform === 'darwin' ? icon.resize({ width: 18, height: 18 }) : icon
}

export interface CompanionTrayModel {
  overlayVisible: boolean
  roamWhileStudying: boolean
  /** Connection status line, for example "Website not connected". */
  status: string
  timerAvailable: boolean
  /** Show the Demo submenu (development builds only). */
  demo: boolean
}

export interface CompanionTrayActions {
  showTimer(): void
  openWebsite(): void
  sendHome(): void
  bringOut(): void
  setRoamWhileStudying(value: boolean): void
  forgetWebsites(): void
  demoState(state: PetState): void
  quit(): void
}

const DEMO_STATES: { label: string; state: PetState }[] = [
  { label: 'Roam', state: 'walk' },
  { label: 'Study (sit by the room)', state: 'study' },
  { label: 'Rest (sleep in the room)', state: 'rest' },
  { label: 'Angry (march to the centre)', state: 'angry' },
  { label: 'Sad', state: 'sad' },
  { label: 'Dizzy', state: 'dizzy' },
  { label: 'Happy', state: 'happy' },
]

export function companionMenu(m: CompanionTrayModel, a: CompanionTrayActions): Menu {
  const items: MenuItemConstructorOptions[] = [
    { label: 'Show timer', enabled: m.timerAvailable, click: a.showTimer },
    { label: 'Open website', click: a.openWebsite },
    { label: 'Send slime home', enabled: m.overlayVisible, click: a.sendHome },
    { label: 'Bring slime out', enabled: !m.overlayVisible, click: a.bringOut },
    {
      label: 'Roam while studying',
      type: 'checkbox',
      checked: m.roamWhileStudying,
      click: (item) => a.setRoamWhileStudying(item.checked),
    },
    { type: 'separator' },
    { label: m.status, enabled: false },
    { label: 'Forget allowed websites', click: a.forgetWebsites },
  ]
  if (m.demo) {
    items.push({
      label: 'Demo state (development only)',
      submenu: DEMO_STATES.map((d) => ({ label: d.label, enabled: m.overlayVisible, click: () => a.demoState(d.state) })),
    })
  }
  items.push({ type: 'separator' }, { label: 'Quit', click: a.quit })
  return Menu.buildFromTemplate(items)
}

export function createTray(tooltip = DEFAULT_TOOLTIP): Tray {
  const tray = new Tray(trayIcon())
  tray.setToolTip(tooltip)
  return tray
}

export { app }
