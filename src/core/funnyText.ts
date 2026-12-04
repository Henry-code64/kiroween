export const CAMERA_DENIED = "The slime can't see you. It has decided to trust you. Don't make it regret that."
export const PURSE_HAUNTED = 'Your purse is haunted by… nothing.'
export const STOPPED_EARLY = 'The slime will remember this.'
export const LOST_PATH = 'You wandered into the graveyard.'

/** True unless the path is the app's own page: base, base + index.html or base + pet.html. */
export function isUnknownPath(pathname: string, base: string): boolean {
  return pathname !== base && pathname !== `${base}index.html` && pathname !== `${base}pet.html`
}
