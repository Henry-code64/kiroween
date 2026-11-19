/** Pet state shared by the main window (source of truth), the main process and the pet window. */

export const PET_STATES = ['idle', 'walk', 'study', 'sleep', 'happy', 'angry', 'sad', 'dizzy', 'held'] as const
export type PetState = (typeof PET_STATES)[number]

export const PET_MOODS = ['low', 'ok', 'good'] as const
export type PetMood = (typeof PET_MOODS)[number]

export const PET_EVENTS = [
  'clicked',
  'rapidClick',
  'pickedUp',
  'dropped',
  'returnRequested',
  'openAppRequested',
] as const
export type PetEvent = (typeof PET_EVENTS)[number]

export interface PetBubble {
  text: string
  /** time: shown briefly after a click. done: session finished, stays until dismissed. */
  kind: 'time' | 'done'
  /** Changes for every new bubble, so an identical text still counts as new. */
  id: number
}

export interface PetSnapshot {
  state: PetState
  colour: string
  /** Equipped outfit item ids. */
  outfit: string[]
  mood: PetMood
  bubble?: PetBubble
  /** Gentle mode. The jumpscare is never played while this is true. */
  gentle: boolean
  /** Increases by one each time the main window wants a jumpscare. */
  jumpscareSeq: number
}

export const DEFAULT_SNAPSHOT: PetSnapshot = {
  state: 'idle',
  colour: 'green',
  outfit: [],
  mood: 'ok',
  gentle: true,
  jumpscareSeq: 0,
}

const MAX_OUTFIT = 12
const MAX_ID_LENGTH = 64
const MAX_BUBBLE_LENGTH = 120

function isOneOf<T extends readonly string[]>(list: T, value: unknown): value is T[number] {
  return typeof value === 'string' && (list as readonly string[]).includes(value)
}

/** Validates data from another process. Returns a clean copy, or null when anything is wrong. */
export function parsePetSnapshot(input: unknown): PetSnapshot | null {
  if (typeof input !== 'object' || input === null) return null
  const o = input as Record<string, unknown>

  if (!isOneOf(PET_STATES, o.state)) return null
  if (!isOneOf(PET_MOODS, o.mood)) return null
  if (typeof o.colour !== 'string' || !/^[a-z0-9-]{1,32}$/i.test(o.colour)) return null
  if (typeof o.gentle !== 'boolean') return null
  if (!Number.isInteger(o.jumpscareSeq) || (o.jumpscareSeq as number) < 0) return null
  if (!Array.isArray(o.outfit) || o.outfit.length > MAX_OUTFIT) return null
  if (!o.outfit.every((id) => typeof id === 'string' && id.length > 0 && id.length <= MAX_ID_LENGTH)) return null

  const snapshot: PetSnapshot = {
    state: o.state,
    colour: o.colour,
    outfit: [...(o.outfit as string[])],
    mood: o.mood,
    gentle: o.gentle,
    jumpscareSeq: o.jumpscareSeq as number,
  }

  if (o.bubble !== undefined) {
    const b = o.bubble as Record<string, unknown> | null
    if (typeof b !== 'object' || b === null) return null
    if (typeof b.text !== 'string' || b.text.length > MAX_BUBBLE_LENGTH) return null
    if (b.kind !== 'time' && b.kind !== 'done') return null
    if (!Number.isInteger(b.id)) return null
    snapshot.bubble = { text: b.text, kind: b.kind, id: b.id as number }
  }
  return snapshot
}

export function isPetEvent(value: unknown): value is PetEvent {
  return isOneOf(PET_EVENTS, value)
}

/** True when nothing a viewer could notice differs. */
export function snapshotsEqual(a: PetSnapshot, b: PetSnapshot): boolean {
  return (
    a.state === b.state &&
    a.colour === b.colour &&
    a.mood === b.mood &&
    a.gentle === b.gentle &&
    a.jumpscareSeq === b.jumpscareSeq &&
    a.outfit.length === b.outfit.length &&
    a.outfit.every((id, i) => id === b.outfit[i]) &&
    a.bubble?.id === b.bubble?.id &&
    a.bubble?.text === b.bubble?.text &&
    a.bubble?.kind === b.bubble?.kind
  )
}
