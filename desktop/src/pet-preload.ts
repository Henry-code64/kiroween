// Sandboxed preload for the pet window. Exposes ONLY window.petBridge.
import { contextBridge, ipcRenderer } from 'electron'
import type { IpcRendererEvent } from 'electron'

const EVENTS: readonly string[] = ['clicked', 'rapidClick', 'pickedUp', 'dropped', 'returnRequested', 'openAppRequested']

const num = (n: unknown): number => (typeof n === 'number' && Number.isFinite(n) ? n : 0)

contextBridge.exposeInMainWorld('petBridge', {
  onSnapshot(callback: (view: unknown) => void): () => void {
    if (typeof callback !== 'function') return () => {}
    const handler = (_event: IpcRendererEvent, view: unknown) => callback(view)
    ipcRenderer.on('pet:snapshot', handler)
    return () => {
      ipcRenderer.removeListener('pet:snapshot', handler)
    }
  },
  sendEvent(event: string): void {
    if (EVENTS.includes(event)) ipcRenderer.send('pet:event', event)
  },
  startDrag(screenX: number, screenY: number): void {
    ipcRenderer.send('pet:drag-start', num(screenX), num(screenY))
  },
  dragMove(screenX: number, screenY: number): void {
    ipcRenderer.send('pet:drag-move', num(screenX), num(screenY))
  },
  endDrag(): void {
    ipcRenderer.send('pet:drag-end')
  },
})
