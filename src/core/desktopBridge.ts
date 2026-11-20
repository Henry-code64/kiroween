/**
 * Typed access to the standalone desktop window (Electron preload, see /desktop, --standalone).
 * Every function is a no-op on the plain web app, where window.desktop does not exist.
 * In companion mode the website is not loaded by Electron at all; it talks to the desktop app
 * through src/core/desktopLink.ts instead. This is the only file in src/core that touches `window`
 * for the bridge, by design; keep rules out of it.
 */
export type TrayCommand = 'return-slime'

export interface DesktopBridge {
  isDesktop: true
  /** Non-empty text while a session runs; empty text when no session is running. */
  setTrayTooltip(text: string): void
  /** Returns a function that removes the listener. */
  onTrayCommand(callback: (command: TrayCommand) => void): () => void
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
