import type { PetState } from './petState'
import { slimeLayers } from './slime'
import type { Facing as SlimeFacing, Frame, Mood, SlimeLook, SlimeVariant } from './slime'

/** Which face the desktop slime shows. `closed` is the sleeping face. */
export type FaceKind = 'idle' | 'happy' | 'angry' | 'sad' | 'closed'

/** Fixed mouths: the overlay does not pick random variants. */
const VARIANT: SlimeVariant = { idleMouth: 'happy', angryMouth: 'neutral' }

export function faceFor(state: PetState): FaceKind {
  switch (state) {
    case 'sleep':
      return 'closed'
    case 'happy':
    case 'angry':
    case 'sad':
      return state
    default:
      return 'idle'
  }
}

/** The art layers for one frame of the desktop slime. No accessories. */
export function overlayLook(face: FaceKind, facing: SlimeFacing, frame: Frame, opts: { held: boolean; blinking: boolean }): SlimeLook {
  const mood: Mood = face === 'closed' ? 'idle' : face
  const blinking = face === 'closed' ? true : opts.blinking
  return slimeLayers(mood, facing, frame, VARIANT, [], opts.held, blinking)
}
