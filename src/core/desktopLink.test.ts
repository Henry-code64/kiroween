import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import {
  parseSavedRoom,
  backoffDelay,
  BACKOFF_CAP_MS,
  buildSnapshot,
  canTriggerReaction,
  desktopLinkSupported,
  FOCUS_STATUSES,
  focusStatus,
  initialLinkState,
  launchUrl,
  linkReducer,
  makeLaunchToken,
  MAX_MESSAGE_BYTES,
  parseClientMessage,
  parseServerMessage,
  petStateForTimer,
  slimeIsOut,
  snapshotRemainingSeconds,
} from './desktopLink'
import type { FocusStatus, LinkEvent, LinkState } from './desktopLink'
import { initTimer, timerReducer } from './timer'
import type { TimerState } from './timer'

const T0 = 1_700_000_000_000
const extras = { focus: { status: 'noCamera' as const, updatedAtMs: T0 }, webcam: 'declined' as const }
const snap = () => buildSnapshot(initTimer(), extras)

describe('message parsing', () => {
  it('accepts valid messages', () => {
    expect(parseClientMessage(JSON.stringify({ type: 'hello', v: 1 }))).toEqual({ type: 'hello', v: 1 })
    expect(parseClientMessage(JSON.stringify({ type: 'hello', v: 1, token: 'abcdefghijklmnop1234' }))).toMatchObject({ token: 'abcdefghijklmnop1234' })
    expect(parseClientMessage(JSON.stringify({ type: 'snapshot', v: 1, snapshot: snap() }))).not.toBeNull()
    expect(parseClientMessage(JSON.stringify({ type: 'sendHome', v: 1 }))).not.toBeNull()
    expect(parseServerMessage(JSON.stringify({ type: 'welcome', v: 1, overlayVisible: true }))).not.toBeNull()
    expect(parseServerMessage(JSON.stringify({ type: 'replaced', v: 1 }))).not.toBeNull()
  })

  it('rejects unknown types, wrong versions, extra keys and bad tokens', () => {
    for (const bad of [
      { type: 'nope', v: 1 },
      { type: 'hello', v: 2 },
      { type: 'hello', v: 1, extra: true },
      { type: 'hello', v: 1, token: 'short' },
      { type: 'hello', v: 1, token: 'has spaces in it, not allowed' },
      { type: 'snapshot', v: 1, snapshot: { ...snap(), timer: { ...snap().timer, studyMinutes: 9999 } } },
      { type: 'snapshot', v: 1, snapshot: { ...snap(), pet: { ...snap().pet, state: 'fly' } } },
      { type: 'snapshot', v: 1, snapshot: { ...snap(), evil: 1 } },
      { type: 'welcome', v: 1 },
    ]) {
      expect(parseClientMessage(JSON.stringify(bad))).toBeNull()
    }
    expect(parseServerMessage(JSON.stringify({ type: 'hello', v: 1 }))).toBeNull()
  })

  it('rejects oversized messages without parsing them', () => {
    const big = JSON.stringify({ type: 'hello', v: 1, token: 'a'.repeat(MAX_MESSAGE_BYTES + 10) })
    expect(parseClientMessage(big)).toBeNull()
  })

  it('never throws, and never accepts, random garbage', () => {
    fc.assert(fc.property(fc.anything(), (x) => parseClientMessage(x) === null && parseServerMessage(x) === null))
    fc.assert(fc.property(fc.string({ maxLength: 2000 }), (s) => parseClientMessage(s) === null || s.includes('"type"')))
    fc.assert(fc.property(fc.json(), (j) => { parseClientMessage(j); parseServerMessage(j); return true }))
  })
})

describe('snapshot builder', () => {
  it('always produces a valid snapshot, whatever the timer does', () => {
    fc.assert(
      fc.property(fc.array(fc.constantFrom('start', 'pause', 'resume', 'stop', 'tick'), { maxLength: 20 }), fc.integer({ min: 0, max: 5_000_000 }), (steps, dt) => {
        let t = initTimer()
        let now = T0
        for (const s of steps) {
          now += dt
          t = timerReducer(t, (s === 'stop' ? { type: 'stop' } : { type: s, nowMs: now }) as Parameters<typeof timerReducer>[1])
        }
        const msg = JSON.stringify({ type: 'snapshot', v: 1, snapshot: buildSnapshot(t, extras) })
        return parseClientMessage(msg) !== null
      }),
    )
  })

  it('sends Gentle mode ON and no focus detection until those features exist', () => {
    const s = snap()
    expect(s.settings.gentleMode).toBe(true)
    expect(s.focus.status).toBe('noCamera')
    expect(s.economy).toEqual({ coins: 0, level: 1, expProgress: 0 })
  })

  it('sends the wall and floor style, defaulting to the fresh save styles', () => {
    expect(snap().room).toMatchObject({ wallStyle: 'wall-sage', floorStyle: 'floor-oak' })
    const s = buildSnapshot(initTimer(), { ...extras, wallStyle: 'wall-rose', floorStyle: 'floor-pine' })
    expect(s.room).toMatchObject({ wallStyle: 'wall-rose', floorStyle: 'floor-pine' })
    const msg = (room: object) => JSON.stringify({ type: 'snapshot', v: 1, snapshot: { ...s, room } })
    expect(parseClientMessage(msg(s.room))).not.toBeNull()
    expect(parseClientMessage(msg({ ...s.room, wallStyle: '' }))).toBeNull()
    expect(parseClientMessage(msg({ ...s.room, floorStyle: 'x'.repeat(65) }))).toBeNull()
    expect(parseClientMessage(msg({ placed: [] }))).toBeNull()
  })

  it('sends the placed items with their rotation, at most 64', () => {
    expect(snap().room.placed).toEqual([])
    const placed = [{ id: 'armchair', x: 1, y: 2, rot: 3 as const }]
    const s = buildSnapshot(initTimer(), { ...extras, placed })
    expect(s.room.placed).toEqual(placed)
    const msg = (p: unknown[]) => JSON.stringify({ type: 'snapshot', v: 1, snapshot: { ...s, room: { ...s.room, placed: p } } })
    expect(parseClientMessage(msg(placed))).not.toBeNull()
    expect(parseClientMessage(msg([{ id: 'a', x: 0, y: 0, rot: 4 }]))).toBeNull()
    expect(parseClientMessage(msg([{ id: 'a', x: 0, y: 0 }]))).toBeNull()
    const many = Array.from({ length: 65 }, () => ({ id: 'a', x: 0, y: 0, rot: 0 as const }))
    expect(parseClientMessage(msg(many.slice(0, 64)))).not.toBeNull()
    expect(parseClientMessage(msg(many))).toBeNull()
    expect(buildSnapshot(initTimer(), { ...extras, placed: many }).room.placed).toHaveLength(64)
  })

  it('maps the timer to a pet state', () => {
    const base = initTimer(25, 5)
    const study = timerReducer(base, { type: 'start', nowMs: T0 })
    expect(petStateForTimer(base)).toBe('walk')
    expect(petStateForTimer(study)).toBe('study')
    expect(petStateForTimer(timerReducer(study, { type: 'pause', nowMs: T0 + 1000 }))).toBe('walk')
    const done = timerReducer(study, { type: 'tick', nowMs: T0 + 25 * 60_000 })
    expect(petStateForTimer(done)).toBe('happy')
    expect(petStateForTimer(timerReducer(done, { type: 'start', nowMs: T0 + 26 * 60_000 }))).toBe('walk')
  })

  it('the time left from a snapshot is never negative, for any phase, end time and current time', () => {
    const phase = fc.constantFrom('idle', 'study', 'break' as const)
    fc.assert(
      fc.property(phase, fc.boolean(), fc.option(fc.integer({ min: 0, max: 4e12 }), { nil: null }), fc.option(fc.integer({ min: 0, max: 7200 }), { nil: null }), fc.oneof(fc.double(), fc.integer({ min: 0, max: 4e12 })), (p, paused, endsAtMs, rem, now) => {
        const t = { ...snap().timer, phase: p, paused, endsAtMs, pausedRemainingSeconds: rem }
        const s = snapshotRemainingSeconds(t, now)
        return Number.isFinite(s) && s >= 0
      }),
    )
  })
})

describe('focusStatus', () => {
  it('passes a fresh label through', () => {
    expect(focusStatus(T0, T0 + 400, 'lookingAway')).toBe('lookingAway')
    expect(focusStatus(T0, T0 + 5000, 'focused')).toBe('focused')
  })
  it('is stale after more than 5 seconds, noCamera with no sample', () => {
    expect(focusStatus(T0, T0 + 5001, 'away')).toBe('stale')
    expect(focusStatus(null, T0, null)).toBe('noCamera')
    expect(focusStatus(T0, T0, 'noCamera')).toBe('noCamera')
  })
  it('a stale or noCamera reading never returns a label that could anger the pet, whisper, jumpscare or reset the streak', () => {
    const label = fc.constantFrom<FocusStatus | null>(...FOCUS_STATUSES, null)
    fc.assert(
      fc.property(fc.option(fc.integer({ min: 0, max: 4e12 }), { nil: null }), fc.integer({ min: 0, max: 4e12 }), label, (last, now, l) => {
        const s = focusStatus(last, now, l)
        const old = last === null || now - last > 5000
        return !old || !canTriggerReaction(s)
      }),
    )
    expect(canTriggerReaction('stale')).toBe(false)
    expect(canTriggerReaction('noCamera')).toBe(false)
    expect(canTriggerReaction('focused')).toBe(false)
    expect(canTriggerReaction('lookingAway')).toBe(true)
  })
})

describe('backoffDelay', () => {
  it('doubles from 1s and is capped', () => {
    expect([0, 1, 2, 3, 4].map(backoffDelay)).toEqual([1000, 2000, 4000, 8000, 16000])
    expect(backoffDelay(5)).toBe(BACKOFF_CAP_MS)
  })
  it('never decreases and never exceeds the cap', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 5000 }), (n) => backoffDelay(n + 1) >= backoffDelay(n) && backoffDelay(n) <= BACKOFF_CAP_MS && backoffDelay(n) >= 1000),
    )
    expect(backoffDelay(NaN)).toBe(1000)
    expect(backoffDelay(Infinity)).toBe(1000)
  })
})

describe('link state machine', () => {
  const run = (s: LinkState, ...e: LinkEvent[]) => e.reduce(linkReducer, s)
  const start = initialLinkState(true)

  it('starts unavailable or not connected', () => {
    expect(initialLinkState(false).status).toBe('unavailable')
    expect(start.status).toBe('notConnected')
  })
  it('unavailable never changes', () => {
    const u = initialLinkState(false)
    expect(run(u, { type: 'launch' }, { type: 'connected', overlayVisible: true })).toBe(u)
  })
  it('launch, then connected, then the slime is out or home', () => {
    let s = run(start, { type: 'launch' })
    expect(s.status).toBe('launching')
    s = run(s, { type: 'connected', overlayVisible: true })
    expect(s.status).toBe('connected')
    expect(slimeIsOut(s)).toBe(true)
    s = run(s, { type: 'overlay', visible: false })
    expect(slimeIsOut(s)).toBe(false)
  })
  it('a failed launch shows "not found" until dismissed', () => {
    let s = run(start, { type: 'launch' }, { type: 'notFound' })
    expect(s).toMatchObject({ status: 'notConnected', notFound: true })
    s = run(s, { type: 'dismiss' })
    expect(s.notFound).toBe(false)
    expect(run(start, { type: 'notFound' }).notFound).toBe(false) // only after a launch
  })
  it('closing the connection goes back to not connected and empties the room note', () => {
    const s = run(start, { type: 'launch' }, { type: 'connected', overlayVisible: true }, { type: 'disconnected' })
    expect(s.status).toBe('notConnected')
    expect(slimeIsOut(s)).toBe(false)
  })
  it('replaced stays replaced until a new launch', () => {
    let s = run(start, { type: 'launch' }, { type: 'connected', overlayVisible: true }, { type: 'replaced' })
    expect(s.status).toBe('replaced')
    expect(run(s, { type: 'disconnected' }).status).toBe('replaced')
    s = run(s, { type: 'launch' })
    expect(s.status).toBe('launching')
  })
  it('a refusal returns to not connected with a note', () => {
    expect(run(start, { type: 'launch' }, { type: 'denied' })).toMatchObject({ status: 'notConnected', denied: true })
  })
  it('only says the slime is out while connected', () => {
    const events: fc.Arbitrary<LinkEvent> = fc.oneof(
      fc.constant({ type: 'launch' } as LinkEvent), fc.boolean().map((v) => ({ type: 'connected', overlayVisible: v }) as LinkEvent),
      fc.boolean().map((v) => ({ type: 'overlay', visible: v }) as LinkEvent), fc.constant({ type: 'disconnected' } as LinkEvent),
      fc.constant({ type: 'notFound' } as LinkEvent), fc.constant({ type: 'replaced' } as LinkEvent), fc.constant({ type: 'denied' } as LinkEvent), fc.constant({ type: 'dismiss' } as LinkEvent),
    )
    fc.assert(fc.property(fc.array(events, { maxLength: 40 }), (list) => {
      const s = list.reduce(linkReducer, start)
      return !slimeIsOut(s) || s.status === 'connected'
    }))
  })
})

describe('desktopLinkSupported', () => {
  const chromeMac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'
  const chromeWin = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'
  const edgeWin = chromeWin + ' Edg/126.0.0.0'
  it('is on for desktop Chrome and Edge on macOS and Windows', () => {
    expect(desktopLinkSupported(chromeMac)).toBe(true)
    expect(desktopLinkSupported(chromeWin)).toBe(true)
    expect(desktopLinkSupported(edgeWin)).toBe(true)
  })
  it('is off for phones, tablets, Linux, Safari and Firefox', () => {
    for (const ua of [
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0.0.0 Mobile Safari/537.36',
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0 Mobile/15E148 Safari/604.1',
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15',
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:127.0) Gecko/20100101 Firefox/127.0',
      'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36',
    ]) expect(desktopLinkSupported(ua)).toBe(false)
    expect(desktopLinkSupported('')).toBe(false)
  })
})

describe('launch token', () => {
  it('is URL safe and long enough for any random bytes', () => {
    fc.assert(
      fc.property(fc.uint8Array({ minLength: 24, maxLength: 64 }), (bytes) => {
        const t = makeLaunchToken(bytes)
        return /^[A-Za-z0-9_-]{24,64}$/.test(t) && parseClientMessage(JSON.stringify({ type: 'hello', v: 1, token: t })) !== null
      }),
    )
    expect(launchUrl('abc')).toBe('studyslime://launch?token=abc')
  })
})

// keep the import used even if the schema file changes
void (null as TimerState | null)

describe('parseSavedRoom', () => {
  it('reads a saved room and rejects anything broken', () => {
    const room = { wallStyle: 'wall-sage', floorStyle: 'floor-oak', placed: [{ id: 'armchair', x: 1, y: 0, rot: 2 }] }
    expect(parseSavedRoom(JSON.stringify(room))).toEqual(room)
    expect(parseSavedRoom(null)).toBeNull()
    expect(parseSavedRoom('{not json')).toBeNull()
    expect(parseSavedRoom(JSON.stringify({ ...room, placed: [{ id: 'x', x: 0, y: 0, rot: 5 }] }))).toBeNull()
  })
})

describe('angry from the camera', () => {
  const base = { focus: { status: 'lookingAway' as const, updatedAtMs: 0 }, webcam: 'granted' as const }
  it('sends angry only while studying', () => {
    const studying = { ...initTimer(), phase: 'study' as const, endsAtMs: 1_000_000, paused: false }
    expect(buildSnapshot(studying, { ...base, angry: true }).pet.state).toBe('angry')
    expect(buildSnapshot(studying, { ...base, angry: false }).pet.state).toBe('study')
    expect(buildSnapshot(initTimer(), { ...base, angry: true }).pet.state).not.toBe('angry')
  })
})
