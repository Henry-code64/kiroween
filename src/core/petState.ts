/** Pet states shared by the overlay and (from M2) the website snapshot. */
export const PET_STATES = [
  'idle',
  'walk',
  'study',
  'rest',
  'sleep',
  'happy',
  'angry',
  'sad',
  'dizzy',
  'held',
] as const
export type PetState = (typeof PET_STATES)[number]

/** Wants to be in the room (walk in, shrink, sleep in the rest corner). */
export function wantsRoom(state: PetState): boolean {
  return state === 'rest' || state === 'sleep'
}
