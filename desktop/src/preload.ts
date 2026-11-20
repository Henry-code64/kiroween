// Sandboxed preload for --standalone mode: it may only require('electron').
import { contextBridge, ipcRenderer } from 'electron'
import type { IpcRendererEvent } from 'electron'

type TrayCommand = 'return-slime'
const COMMANDS: readonly string[] = ['return-slime']

// The ONLY thing exposed to the web page in standalone mode. Keep it to these three members.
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
})
