import * as z from 'zod/mini'
import { PET_STATES } from './petState'
import type { PetState } from './petState'
import { displaySeconds, MAX_BREAK_MINUTES, MAX_MINUTES, MIN_BREAK_MINUTES, MIN_MINUTES } from './timer'
import type { TimerState } from './timer'

/**
 * The link between the website (the brain) and the desktop companion. Pure code only:
 * message schemas, the connection state machine, backoff, the snapshot builder and the focus rule.
 * The WebSocket itself lives in src/desktop (website side) and desktop/src (Electron side).
 */
export const PROTOCOL_VERSION = 1
/** Messages larger than this are rejected before parsing. */
export const MAX_MESSAGE_BYTES = 64 * 1024
/** Local ports the desktop app listens on. The website tries them in order. */
export const LINK_PORTS = [47821, 47822, 47823, 47824, 47825] as const

// ---------- snapshot ----------
const MAX_PLACED = 64
export const FOCUS_STATUSES = ['focused', 'lookingAway', 'away', 'noCamera', 'stale'] as const
export type FocusStatus = (typeof FOCUS_STATUSES)[number]

const timerSchema = z.strictObject({
  phase: z.enum(['idle', 'study', 'break']),
  /** When the running phase ends (epoch ms). The desktop counts down from its own clock. */
  endsAtMs: z.nullable(z.int().check(z.minimum(0))),
  studyMinutes: z.int().check(z.minimum(MIN_MINUTES), z.maximum(MAX_MINUTES)),
  breakMinutes: z.int().check(z.minimum(MIN_BREAK_MINUTES), z.maximum(MAX_BREAK_MINUTES)),
  paused: z.boolean(),
  pausedRemainingSeconds: z.nullable(z.int().check(z.minimum(0), z.maximum(MAX_MINUTES * 60))),
  /** A study session just ended and the break is waiting to be started or skipped. */
  breakPending: z.boolean(),
})

/** The website room: wall, floor and placed items. */
export const roomSchema = z.strictObject({
  wallStyle: z.string().check(z.minLength(1), z.maxLength(64)),
  floorStyle: z.string().check(z.minLength(1), z.maxLength(64)),
  placed: z
    .array(
      z.strictObject({
        id: z.string().check(z.minLength(1), z.maxLength(64)),
        x: z.int(),
        y: z.int(),
        rot: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
      }),
    )
    .check(z.maxLength(MAX_PLACED)),
})

export const snapshotSchema = z.strictObject({
  timer: timerSchema,
  focus: z.strictObject({ status: z.enum(FOCUS_STATUSES), updatedAtMs: z.int().check(z.minimum(0)) }),
  pet: z.strictObject({
    state: z.enum(PET_STATES),
    mood: z.enum(['low', 'ok', 'good']),
    energy: z.int().check(z.minimum(0), z.maximum(100)),
    colour: z.string().check(z.regex(/^[a-z0-9-]{1,32}$/i)),
    outfit: z.array(z.string().check(z.minLength(1), z.maxLength(64))).check(z.maxLength(12)),
    bubbleText: z.optional(z.string().check(z.maxLength(120))),
  }),
  economy: z.strictObject({
    coins: z.int().check(z.minimum(0)),
    level: z.int().check(z.minimum(1)),
    expProgress: z.number().check(z.minimum(0), z.maximum(1)),
  }),
  room: roomSchema,
  settings: z.strictObject({ gentleMode: z.boolean(), roamWhileStudying: z.boolean() }),
  consent: z.strictObject({ webcam: z.enum(['unknown', 'granted', 'declined']) }),
})
export type Snapshot = z.infer<typeof snapshotSchema>

/** Reads a room the desktop saved earlier. Null for anything missing, broken or not in the schema. Never throws. */
export function parseSavedRoom(text: string | null): Snapshot['room'] | null {
  if (!text || text.length > MAX_MESSAGE_BYTES) return null
  try {
    const r = roomSchema.safeParse(JSON.parse(text))
    return r.success ? r.data : null
  } catch {
    return null
  }
}
export type SnapshotTimer = Snapshot['timer']

// ---------- messages ----------
const TOKEN = z.string().check(z.regex(/^[A-Za-z0-9_-]{16,128}$/))

/** Website to desktop. */
export const clientMessageSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('hello'), v: z.literal(PROTOCOL_VERSION), token: z.optional(TOKEN) }),
  z.strictObject({ type: z.literal('snapshot'), v: z.literal(PROTOCOL_VERSION), snapshot: snapshotSchema }),
  /** "Call slime back": the slime walks into the room miniature and the overlay hides. */
  z.strictObject({ type: z.literal('sendHome'), v: z.literal(PROTOCOL_VERSION) }),
  /** "Let slime out": show the overlay again. */
  z.strictObject({ type: z.literal('bringOut'), v: z.literal(PROTOCOL_VERSION) }),
])
export type ClientMessage = z.infer<typeof clientMessageSchema>

/** Desktop to website. */
export const serverMessageSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('welcome'), v: z.literal(PROTOCOL_VERSION), overlayVisible: z.boolean() }),
  /** A newer tab took over. This tab must stop sending. */
  z.strictObject({ type: z.literal('replaced'), v: z.literal(PROTOCOL_VERSION) }),
  /** The user answered "Don't allow" (or the answer was remembered). */
  z.strictObject({ type: z.literal('denied'), v: z.literal(PROTOCOL_VERSION) }),
  z.strictObject({ type: z.literal('overlay'), v: z.literal(PROTOCOL_VERSION), visible: z.boolean() }),
])
export type ServerMessage = z.infer<typeof serverMessageSchema>

/** Parses a raw WebSocket message. Returns null for anything too big, not JSON, or not in the schema. Never throws. */
function parseWith<T>(schema: z.ZodMiniType<T>, raw: unknown): T | null {
  try {
    const text = typeof raw === 'string' ? raw : null
    if (text === null || text.length > MAX_MESSAGE_BYTES) return null
    const result = schema.safeParse(JSON.parse(text))
    return result.success ? result.data : null
  } catch {
    return null
  }
}
export const parseClientMessage = (raw: unknown) => parseWith<ClientMessage>(clientMessageSchema, raw)
export const parseServerMessage = (raw: unknown) => parseWith<ServerMessage>(serverMessageSchema, raw)

// ---------- snapshot builder (the selector over the website's state) ----------
/** What the pet is doing, from the timer. The website decides this; the desktop only shows it. */
export function petStateForTimer(t: TimerState): PetState {
  if (t.phase === 'study' && !t.paused) return 'study'
  if (t.phase === 'idle' && t.breakPending) return 'happy' // session done, waiting for the break
  return 'walk' // idle, on a break, or paused: free to roam
}

export function timerSnapshot(t: TimerState): SnapshotTimer {
  return {
    phase: t.phase,
    endsAtMs: t.endsAtMs,
    studyMinutes: t.studyMinutes,
    breakMinutes: t.breakMinutes,
    paused: t.paused,
    pausedRemainingSeconds: t.pausedRemainingSec,
    breakPending: t.breakPending,
  }
}

export interface SnapshotExtras {
  focus: { status: FocusStatus; updatedAtMs: number }
  webcam: 'unknown' | 'granted' | 'declined'
  /** The save's wallStyle and floorStyle. Missing means the fresh-save defaults. */
  wallStyle?: string
  floorStyle?: string
  /** The website slime is angry about looking away while studying (the same rule as Home). */
  angry?: boolean
  /** The save's placed items. Only the first 64 are sent. */
  placed?: readonly { id: string; x: number; y: number; rot: 0 | 1 | 2 | 3 }[]
}

/**
 * The snapshot sent to the desktop. The website has no coins, levels, placed decor, Gentle
 * mode setting or focus detection yet, so those are neutral defaults: Gentle mode ON (the safe
 * value, so no jumpscare can ever be sent), focus "noCamera", 0 coins at level 1, no decor.
 */
export function buildSnapshot(t: TimerState, extras: SnapshotExtras): Snapshot {
  return {
    timer: timerSnapshot(t),
    focus: extras.focus,
    pet: { state: extras.angry && t.phase === 'study' && !t.paused ? 'angry' : petStateForTimer(t), mood: 'ok', energy: 100, colour: 'green', outfit: [] },
    economy: { coins: 0, level: 1, expProgress: 0 },
    room: { wallStyle: extras.wallStyle || 'wall-sage', floorStyle: extras.floorStyle || 'floor-oak', placed: (extras.placed ?? []).slice(0, MAX_PLACED).map((p) => ({ id: p.id, x: p.x, y: p.y, rot: p.rot })) },
    settings: { gentleMode: true, roamWhileStudying: false },
    consent: { webcam: extras.webcam },
  }
}

export function snapshotKey(s: Snapshot): string {
  return JSON.stringify(s)
}

/** Seconds left from a snapshot, worked out from the clock. Never negative. */
export function snapshotRemainingSeconds(t: SnapshotTimer, nowMs: number): number {
  const state: TimerState = {
    phase: t.phase,
    studyMinutes: t.studyMinutes,
    breakMinutes: t.breakMinutes,
    paused: t.paused,
    endsAtMs: t.endsAtMs,
    pausedRemainingSec: t.pausedRemainingSeconds,
    breakPending: t.breakPending,
    finishedCount: 0,
  }
  return displaySeconds(state, nowMs)
}

// ---------- focus ----------
/** A focus sample older than this counts as "stale". */
export const FOCUS_STALE_MS = 5000

/**
 * The focus status to use right now. Inference runs about twice a second; if the last sample is
 * older than 5 seconds (a throttled tab, a stuck camera) the status is "stale". With no camera
 * there is no sample, so it is "noCamera". Both are neutral, see `canTriggerReaction`.
 */
export function focusStatus(lastSampleAtMs: number | null, nowMs: number, lastLabel: FocusStatus | null): FocusStatus {
  if (lastSampleAtMs === null || lastLabel === null || lastLabel === 'noCamera') return 'noCamera'
  if (!Number.isFinite(lastSampleAtMs) || !Number.isFinite(nowMs)) return 'stale'
  if (nowMs - lastSampleAtMs > FOCUS_STALE_MS) return 'stale'
  return lastLabel === 'stale' ? 'stale' : lastLabel
}

/**
 * Only a real "looking away" or "away" reading may anger the pet, play the whisper or the
 * jumpscare, or reset the focus streak. "stale" and "noCamera" are neutral and never do.
 */
export function canTriggerReaction(status: FocusStatus): boolean {
  return status === 'lookingAway' || status === 'away'
}

// ---------- reconnect ----------
export const BACKOFF_BASE_MS = 1000
export const BACKOFF_CAP_MS = 30_000

/** Delay before reconnect attempt number `attempt` (0 is the first): 1s, 2s, 4s ... capped at 30s. */
export function backoffDelay(attempt: number): number {
  const n = Number.isFinite(attempt) ? Math.max(0, Math.floor(attempt)) : 0
  return Math.min(BACKOFF_CAP_MS, BACKOFF_BASE_MS * 2 ** Math.min(n, 30))
}

// ---------- connection state machine ----------
export type LinkStatus = 'unavailable' | 'notConnected' | 'launching' | 'connected' | 'replaced'

export interface LinkState {
  status: LinkStatus
  /** The slime overlay is showing on the desktop (only meaningful while connected). */
  overlayVisible: boolean
  /** A launch was tried and the desktop app was not found. */
  notFound: boolean
  /** The user pressed "Don't allow" in the desktop dialog. */
  denied: boolean
}

export type LinkEvent =
  | { type: 'launch' }
  | { type: 'connected'; overlayVisible: boolean }
  | { type: 'overlay'; visible: boolean }
  | { type: 'disconnected' }
  | { type: 'notFound' }
  | { type: 'replaced' }
  | { type: 'denied' }
  | { type: 'dismiss' }

export function initialLinkState(supported: boolean): LinkState {
  return { status: supported ? 'notConnected' : 'unavailable', overlayVisible: false, notFound: false, denied: false }
}

export function linkReducer(s: LinkState, e: LinkEvent): LinkState {
  if (s.status === 'unavailable') return s
  switch (e.type) {
    case 'launch':
      return s.status === 'launching' ? s : { status: 'launching', overlayVisible: false, notFound: false, denied: false }
    case 'connected':
      return { status: 'connected', overlayVisible: e.overlayVisible, notFound: false, denied: false }
    case 'overlay':
      return s.status === 'connected' ? { ...s, overlayVisible: e.visible } : s
    case 'disconnected':
      // A lost link while "replaced" stays replaced: the other tab owns the slime.
      return s.status === 'connected' ? { ...s, status: 'notConnected', overlayVisible: false } : s
    case 'notFound':
      return s.status === 'launching' ? { ...s, status: 'notConnected', notFound: true } : s
    case 'replaced':
      return { status: 'replaced', overlayVisible: false, notFound: false, denied: false }
    case 'denied':
      return { status: 'notConnected', overlayVisible: false, notFound: false, denied: true }
    case 'dismiss':
      return { ...s, notFound: false, denied: false }
  }
}

/** True when the slime is out on the desktop, so the hero room should be empty. */
export function slimeIsOut(s: LinkState): boolean {
  return s.status === 'connected' && s.overlayVisible
}

// ---------- who may see the button ----------
/**
 * "Launch desktop slime" is shown only in desktop Chrome or Edge on Windows or macOS.
 * It is hidden on phones, tablets, Linux and in other browsers.
 */
export function desktopLinkSupported(userAgent: string): boolean {
  const ua = typeof userAgent === 'string' ? userAgent : ''
  if (/Mobi|Android|iPhone|iPad|iPod|CrOS|Linux(?!.*Android)/i.test(ua) && !/Macintosh|Windows/i.test(ua)) return false
  if (!/Windows NT|Macintosh/.test(ua)) return false
  if (/Firefox\/|FxiOS|OPR\/|Opera|SamsungBrowser/.test(ua)) return false
  return /Chrome\//.test(ua) || /Edg\//.test(ua) // Edge also says "Chrome/"
}

// ---------- launch token ----------
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'

/** A URL-safe one-time token from random bytes (the caller supplies them from crypto). */
export function makeLaunchToken(bytes: ArrayLike<number>): string {
  let out = ''
  for (let i = 0; i < bytes.length; i++) out += B64[(bytes[i] ?? 0) & 63]
  return out
}

export function launchUrl(token: string): string {
  return `studyslime://launch?token=${token}`
}
