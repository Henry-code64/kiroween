import type { PetState } from './petState'

/** Messages from the main process to the overlay page. M2 adds snapshot messages. */
export type OverlayMessage =
  | { type: 'init'; work: { w: number; h: number }; debug: boolean; demo: boolean; roamWhileStudying: boolean }
  | { type: 'work'; work: { w: number; h: number } }
  /** What the slime should be doing. From the website snapshot in M2; from the Demo menu in M1. */
  | { type: 'view'; state: PetState }
  | { type: 'settings'; roamWhileStudying: boolean }
  /** Walk back into the room miniature, then report `homeReached`. */
  | { type: 'sendHome' }
  /** Walk out of the room again (after a launch while it was home). */
  | { type: 'comeOut' }
  | { type: 'bubble'; text: string; ms: number }

export type ContextTarget = 'slime' | 'room'

/** What the overlay page may ask of the main process. Nothing else is exposed. */
export interface OverlayBridge {
  onMessage(callback: (message: OverlayMessage) => void): () => void
  setInteractive(interactive: boolean): void
  showContextMenu(target: ContextTarget): void
  homeReached(): void
  openWebsite(): void
  showTimer(): void
}

declare global {
  interface Window {
    overlayBridge?: OverlayBridge
  }
}
