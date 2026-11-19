import { formatTime } from './timer'

export type FocusLabel = 'focused' | 'looking away' | 'away'

/** Tray tooltip text, for example "24:10 left, focused". Bad input is treated as 0 seconds. */
export function formatTrayTooltip(remainingSec: number, focus?: FocusLabel): string {
  const safe = Number.isFinite(remainingSec) ? Math.max(0, remainingSec) : 0
  const time = formatTime(safe)
  return focus ? `${time} left, ${focus}` : `${time} left`
}
