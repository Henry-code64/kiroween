// Sandboxed preload: it may only require('electron'), so it cannot import other files.
import { contextBridge, ipcRenderer } from 'electron'
import type { IpcRendererEvent } from 'electron'

type TrayCommand = 'return-slime'
const COMMANDS: readonly string[] = ['return-slime']
const PET_EVENTS: readonly string[] = ['clicked', 'rapidClick', 'pickedUp', 'dropped', 'returnRequested', 'openAppRequested']

// The ONLY thing exposed to the web page. Keep it to these members.
contextBridge.exposeInMainWorld('desktop', {
  isDesktop: true,
  setTrayTooltip(text: string): void {
    ipcRenderer.send('tray:set-tooltip', String(text))
  },
  onTrayCommand(callback: (command: TrayCommand) => void): () => void {
    if (typeof callback !== 'function') return () => {}
    const handler = (_event: IpcRendererEvent, command: unknown) => {
      if (typeof command === 'string' && COMMANDS.includes(command)) callback(command as TrayCommand)
    }
    ipcRenderer.on('tray:command', handler)
    return () => {
      ipcRenderer.removeListener('tray:command', handler)
    }
  },
  popOut(): void {
    ipcRenderer.send('pet:pop-out')
  },
  returnPet(): void {
    ipcRenderer.send('pet:return')
  },
  // The main process validates the snapshot, so the preload only forwards it.
  updatePet(snapshot: unknown): void {
    ipcRenderer.send('pet:update', snapshot)
  },
  onPetEvent(callback: (event: string) => void): () => void {
    if (typeof callback !== 'function') return () => {}
    const handler = (_event: IpcRendererEvent, name: unknown) => {
      if (typeof name === 'string' && PET_EVENTS.includes(name)) callback(name)
    }
    ipcRenderer.on('pet:event', handler)
    return () => {
      ipcRenderer.removeListener('pet:event', handler)
    }
  },
})
