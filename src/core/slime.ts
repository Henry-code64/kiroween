import accessories from '../data/accessories.json'
import { ROOM_SIZE, cellsOf, roomDef } from './room'
import type { Cell, Placement } from './room'

/**
 * The room slime, as data: which art layers to stack for a mood, facing and frame, where it
 * walks, and which mood it shows. Pure: randomness and time are passed in.
 *
 * Art parts (src/assets/slime/<part>-<frame>.png) all share one 64x64 canvas, so layers line up.
 * Every part comes in frames 1 and 2; all layers drawn together use the same frame number.
 */
export type Frame = 1 | 2
export type Mood = 'idle' | 'happy' | 'angry' | 'sad' | 'gifting'

/**
 * Screen direction the slime faces. The art is drawn facing down-left; down-right mirrors it.
 * The two up facings show its back: no eyes, mouth or moustache.
 */
export type Facing = 'downLeft' | 'downRight' | 'upRight' | 'upLeft'

/** Random picks made when a mood starts (or every few minutes for idle). */
export interface SlimeVariant {
  idleMouth: 'happy' | 'neutral'
  angryMouth: 'neutral' | 'sad'
}


/** Idle mostly smiles: each idle mouth pick is happy this often, neutral otherwise. */
export const IDLE_HAPPY_CHANCE = 0.75

/** Picks the idle mouth, favouring happy. `rand` returns numbers in [0, 1). */
export function pickIdleMouth(rand: () => number): SlimeVariant['idleMouth'] {
  return rand() < IDLE_HAPPY_CHANCE ? 'happy' : 'neutral'
}
export const ANGRY_MOUTHS: readonly SlimeVariant['angryMouth'][] = ['neutral', 'sad']

/** Where an accessory sits. Only one accessory per slot is worn at a time. */
export type AccessorySlot = 'head' | 'ears' | 'face' | 'body'

export interface AccessoryDef {
  slot: AccessorySlot
  /** Art part name; `backArt` replaces it when the slime faces away. */
  art: string
  backArt?: string
  /** Drawn under the slime body when it faces away (a camera hanging behind it). */
  backUnderBody?: boolean
  /** Hidden when the slime faces away (it sits on the face). */
  frontOnly?: boolean
}

export const ACCESSORIES: Readonly<Record<string, AccessoryDef>> = accessories as Record<string, AccessoryDef>

export function accessoryDef(id: string): AccessoryDef | undefined {
  return Object.prototype.hasOwnProperty.call(ACCESSORIES, id) ? ACCESSORIES[id] : undefined
}

/** Accessories draw in this order, bottom to top. */
const SLOT_ORDER: readonly AccessorySlot[] = ['body', 'ears', 'face', 'head']

export const isBack = (f: Facing) => f === 'upRight' || f === 'upLeft'
export const isMirrored = (f: Facing) => f === 'downRight' || f === 'upLeft'

const EYES: Record<Mood, string> = { idle: 'neutral', happy: 'happy', angry: 'angry', sad: 'cry', gifting: 'happy' }

function mouthFor(mood: Mood, v: SlimeVariant): string {
  if (mood === 'idle') return v.idleMouth
  if (mood === 'angry') return v.angryMouth
  if (mood === 'sad') return 'sad'
  return 'happy'
}

export interface SlimeLook {
  /** Art part file names, bottom to top, e.g. "base-idle-1". */
  layers: string[]
  /** Draw the whole stack flipped left to right. */
  mirror: boolean
  /** The facing actually used (gifting always faces the player, down-left). */
  facing: Facing
}

/**
 * The layers for one frame of the slime. `holding` uses the hold body (arms out); gifting always
 * holds and always faces down-left, towards the player.
 */
export function slimeLayers(mood: Mood, facing: Facing, frame: Frame, variant: SlimeVariant, worn: readonly string[] = [], holding = false, blinking = false): SlimeLook {
  const gifting = mood === 'gifting'
  const face: Facing = gifting ? 'downLeft' : facing
  const back = isBack(face)
  const hold = holding || gifting
  const n = `-${frame}`
  const body = hold ? (back ? 'base-hold-back' : 'base-hold-front') : 'base-idle'
  const under: string[] = []
  const over: string[] = []
  const wornDefs = SLOT_ORDER.flatMap((slot) => worn.map(accessoryDef).filter((d): d is AccessoryDef => d?.slot === slot))
  for (const d of wornDefs) {
    if (back && d.frontOnly) continue
    const art = back && d.backArt ? d.backArt : d.art
    ;(back && d.backUnderBody ? under : over).push(art + n)
  }
  const eyes = blinking && canBlink(mood) ? 'closed' : EYES[mood]
  const faceParts = back ? [] : [`eye-${eyes}${n}`, `mouth-${mouthFor(mood, variant)}${n}`]
  const layers = [...under, body + n, ...faceParts, ...over]
  if (gifting) layers.push('gift' + n)
  return { layers, mirror: isMirrored(face), facing: face }
}

/** Every art part file the slime can use, for preloading. */
export function allSlimeParts(): string[] {
  const parts = ['base-idle', 'base-hold-front', 'base-hold-back', 'gift']
  for (const e of new Set(Object.values(EYES))) parts.push(`eye-${e}`)
  parts.push('eye-closed')
  for (const m of ['happy', 'neutral', 'sad']) parts.push(`mouth-${m}`)
  for (const d of Object.values(ACCESSORIES)) parts.push(d.art, ...(d.backArt ? [d.backArt] : []))
  return [...new Set(parts)].flatMap((p) => [`${p}-1`, `${p}-2`])
}

/** Wears an accessory, taking off whatever was in its slot. Wearing it again takes it off. */
export function toggleWorn(worn: readonly string[], id: string): string[] {
  const def = accessoryDef(id)
  if (!def) return worn.slice()
  if (worn.includes(id)) return worn.filter((w) => w !== id)
  return [...worn.filter((w) => accessoryDef(w)?.slot !== def.slot), id]
}

// ---------- Blinking ----------

/** The slime blinks every 3 to 6 seconds, eyes shut for 150 ms. */
export const BLINK_WAIT_MIN_MS = 3000
export const BLINK_WAIT_MAX_MS = 6000
export const BLINK_HOLD_MS = 150

/** Wait before the next blink, in [3000, 6000). `rand` returns numbers in [0, 1). */
export function nextBlinkDelay(rand: () => number): number {
  const r = rand()
  const safe = Number.isFinite(r) ? r : 0
  return BLINK_WAIT_MIN_MS + Math.min(0.999999, Math.max(0, safe)) * (BLINK_WAIT_MAX_MS - BLINK_WAIT_MIN_MS)
}

/** Blinks happen only while idle or happy. */
export function canBlink(mood: Mood): boolean {
  return mood === 'idle' || mood === 'happy'
}

// ---------- Walking ----------

/** One-tile steps on the floor grid, and the way the slime faces while taking them. */
export const STEPS: Readonly<Record<Facing, Cell>> = {
  downLeft: [0, 1],
  downRight: [1, 0],
  upRight: [0, -1],
  upLeft: [-1, 0],
}

export function facingFor(dx: number, dy: number): Facing | null {
  for (const [f, [sx, sy]] of Object.entries(STEPS) as [Facing, Cell][]) if (sx === dx && sy === dy) return f
  return null
}

/** Floor cells the slime may stand on: inside the room and not under furniture (rugs are fine). */
export function walkable(placements: readonly Placement[], cell: Cell): boolean {
  const [x, y] = cell
  if (x < 0 || y < 0 || x >= ROOM_SIZE || y >= ROOM_SIZE) return false
  return !placements.some((p) => roomDef(p.id)?.kind === 'furniture' && cellsOf(p).some((c) => c[0] === x && c[1] === y))
}

/** The slime stands still for a random 1 to 2 minutes between walks. */
export const WALK_WAIT_MIN_MS = 60 * 1000
export const WALK_WAIT_MAX_MS = 2 * 60 * 1000
/** Each walk is this many one-tile steps, each in a random direction. */
export const WALK_STEPS = 4

/** How long to wait before the next walk. `rand` returns numbers in [0, 1). */
export function nextWalkDelay(rand: () => number): number {
  return WALK_WAIT_MIN_MS + Math.min(0.999999, Math.max(0, rand())) * (WALK_WAIT_MAX_MS - WALK_WAIT_MIN_MS)
}

const OPPOSITE: Readonly<Record<Facing, Facing>> = { downLeft: 'upRight', upRight: 'downLeft', downRight: 'upLeft', upLeft: 'downRight' }
const opposite = (f: Facing): Facing => OPPOSITE[f]

/**
 * A walk of up to WALK_STEPS one-tile steps from `cell`, each in a random open direction (so it
 * wanders instead of going in a straight line). It avoids stepping straight back when it has
 * another choice, and stops early if it is boxed in. `rand` returns numbers in [0, 1).
 */
export function planWalk(placements: readonly Placement[], cell: Cell, rand: () => number, steps = WALK_STEPS): Facing[] {
  const path: Facing[] = []
  let [x, y] = cell
  for (let i = 0; i < steps; i++) {
    const open = (Object.keys(STEPS) as Facing[]).filter((f) => walkable(placements, [x + STEPS[f][0], y + STEPS[f][1]]))
    const last = path[path.length - 1]
    const choices = open.length > 1 && last ? open.filter((f) => f !== opposite(last)) : open
    if (choices.length === 0) break
    const r = rand()
    const f = choices[Math.min(choices.length - 1, Math.floor((Number.isFinite(r) && r > 0 ? r : 0) * choices.length))]
    path.push(f)
    x += STEPS[f][0]
    y += STEPS[f][1]
  }
  return path
}

// ---------- Mood ----------

/** Looking away or away from the desk this long while studying makes the slime angry. */
export const ANGRY_AFTER_MS = 2 * 60 * 1000
/** How long the gift (session finished) and sad (session stopped early) reactions last. */
export const REACTION_MS = 6000

export type FocusReading = 'focused' | 'looking away' | 'away' | null

/**
 * Adds `dtMs` of distraction while studying and not focused. Focus resets it; no reading
 * (camera off) keeps it as it was; outside a study session it is 0.
 */
export function trackDistraction(distractedMs: number, studying: boolean, focus: FocusReading, dtMs: number): number {
  if (!studying) return 0
  if (focus === 'focused') return 0
  if (focus === null) return distractedMs
  return distractedMs + Math.max(0, Number.isFinite(dtMs) ? dtMs : 0)
}

export interface MoodInput {
  /** A reaction that is still playing, if any. */
  reaction: 'gifting' | 'sad' | null
  studying: boolean
  focus: FocusReading
  distractedMs: number
}

export function slimeMood(input: MoodInput): Mood {
  if (input.reaction) return input.reaction
  if (input.studying && input.distractedMs >= ANGRY_AFTER_MS) return 'angry'
  if (input.studying && input.focus === 'focused') return 'happy'
  return 'idle'
}
