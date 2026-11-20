// Sandboxed preload for the overlay window. Exposes ONLY window.overlayBridge.
import { contextBridge, ipcRenderer } from 'electron'
import type { IpcRendererEvent } from 'electron'

contextBridge.exposeInMainWorld('overlayBridge', {
  onMessage(callback: (message: unknown) => void): () => void {
    if (typeof callback !== 'function') return () => {}
    const handler = (_event: IpcRendererEvent, message: unknown) => callback(message)
    ipcRenderer.on('overlay:message', handler)
    ipcRenderer.send('overlay:ready') // the main process answers with an init message
    return () => {
      ipcRenderer.removeListener('overlay:message', handler)
    }
  },
  setInteractive(interactive: boolean): void {
    ipcRenderer.send('overlay:interactive', interactive === true)
  },
  showContextMenu(target: string): void {
    if (target === 'slime' || target === 'room') ipcRenderer.send('overlay:context', target)
  },
  homeReached(): void {
    ipcRenderer.send('overlay:home-reached')
  },
  openWebsite(): void {
    ipcRenderer.send('overlay:open-website')
  },
  showTimer(): void {
    ipcRenderer.send('overlay:show-timer')
  },
})
