/**
 * Typed access to the optional desktop wrapper (Electron preload, see /desktop).
 * Every function is a no-op on the plain web app, where window.desktop does not exist.
 * This file and petBridge.ts are the only files in src/core that touch `window`, by design;
 * keep rules out of them.
 */
import type { PetEvent, PetSnapshot } from './petSnapshot'

export type TrayCommand = 'return-slime'

export interface DesktopBridge {
  isDesktop: true
  /** Non-empty text while a session runs; empty text when no session is running. */
  setTrayTooltip(text: string): void
  /** Returns a function that removes the listener. */
  onTrayCommand(callback: (command: TrayCommand) => void): () => void
  /** Open the pet window and hide the main window to the tray. */
  popOut(): void
  /** Close the pet window and show the main window. */
  returnPet(): void
  /** Send the current pet snapshot. Call only when something changed. */
  updatePet(snapshot: PetSnapshot): void
  /** Events from the pet window (clicked, dropped, ...). Returns a function that removes the listener. */
  onPetEvent(callback: (event: PetEvent) => void): () => void
}

declare global {
  interface Window {
    desktop?: DesktopBridge
  }
}

function bridge(): DesktopBridge | undefined {
  return typeof window === 'undefined' ? undefined : window.desktop
}

export function isDesktop(): boolean {
  return bridge()?.isDesktop === true
}

export function setTrayTooltip(text: string): void {
  bridge()?.setTrayTooltip(text)
}

export function onTrayCommand(callback: (command: TrayCommand) => void): () => void {
  return bridge()?.onTrayCommand(callback) ?? (() => {})
}

export function popOut(): void {
  bridge()?.popOut()
}

export function returnPet(): void {
  bridge()?.returnPet()
}

export function updatePet(snapshot: PetSnapshot): void {
  bridge()?.updatePet(snapshot)
}

export function onPetEvent(callback: (event: PetEvent) => void): () => void {
  return bridge()?.onPetEvent(callback) ?? (() => {})
}
