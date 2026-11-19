/** Types for window.petBridge, exposed by desktop/src/pet-preload.ts to the pet window only. */
import type { PetEvent, PetSnapshot } from './petSnapshot'

/** What the pet window draws: the snapshot plus flags that only the main process knows. */
export interface PetView extends PetSnapshot {
  /** The window is actually moving right now (walking, not paused). */
  moving: boolean
  /** Play the 400ms lunge. */
  lunge: boolean
  /** The window currently covers the display (jumpscare). */
  fullscreen: boolean
}

export interface PetBridge {
  onSnapshot(callback: (view: PetView) => void): () => void
  sendEvent(event: PetEvent): void
  startDrag(screenX: number, screenY: number): void
  dragMove(screenX: number, screenY: number): void
  endDrag(): void
}

declare global {
  interface Window {
    petBridge?: PetBridge
  }
}

export const DEFAULT_VIEW: PetView = {
  state: 'walk',
  colour: 'green',
  outfit: [],
  mood: 'ok',
  gentle: true,
  jumpscareSeq: 0,
  moving: false,
  lunge: false,
  fullscreen: false,
}

export function petBridge(): PetBridge | undefined {
  return typeof window === 'undefined' ? undefined : window.petBridge
}
