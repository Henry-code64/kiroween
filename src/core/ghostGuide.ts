export const GUIDE_LINES: readonly string[] = [
  'Pick a time…',
  'Press Start…',
  'Now look at your notes, not me.',
]

export const GUIDE_KEY = 'studySlime.guideDone'

/** True in demo, otherwise when the done flag is absent. Storage errors count as absent. */
export function shouldShowGuide(demo: boolean, storage: Pick<Storage, 'getItem'>): boolean {
  if (demo) return true
  try {
    return storage.getItem(GUIDE_KEY) === null
  } catch {
    return true
  }
}

/** Next line index, wrapping to 0 after the last. */
export function nextGuideStep(i: number): number {
  return (i + 1) % GUIDE_LINES.length
}
