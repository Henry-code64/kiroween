import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react'
import {
  backoffDelay,
  buildSnapshot,
  clientMessageSchema,
  desktopLinkSupported,
  initialLinkState,
  LINK_PORTS,
  launchUrl,
  linkReducer,
  makeLaunchToken,
  parseServerMessage,
  PROTOCOL_VERSION,
  slimeIsOut,
  snapshotKey,
} from '../core/desktopLink'
import type { ClientMessage, Snapshot } from '../core/desktopLink'
import type { TimerState } from '../core/timer'
import type { FocusReading } from '../core/slime'

export type WebcamConsent = 'unknown' | 'granted' | 'declined'
type Extras = import('../core/desktopLink').SnapshotExtras

/*
 * Chrome slows down WebSocket connections after many failed attempts in a row (a guard against
 * port scanning): after about 20 failures each new attempt can wait seconds. So this code keeps
 * failed attempts low: one scan of all ports, then only the main port while waiting for the app
 * to start, and it never gives up on an attempt that Chrome is merely delaying.
 */
const SOCKET_OPEN_MS = 6000 // generous: a delayed attempt that is cut short just counts as another failure
const ANSWER_MS = 60_000 // the desktop may be showing a question; give the user time
const LAUNCH_WAIT_MS = 5000 // after opening studyslime://, keep trying this long
const RETRY_EVERY_MS = 1000
const MAX_RECONNECTS = 8 // after a lost link, then stop (about 2 minutes)
const MIN_SEND_GAP_MS = 250 // at most 4 snapshots a second

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

type Opened = { kind: 'ok'; ws: WebSocket } | { kind: 'none' }

function openSocket(port: number): Promise<Opened> {
  return new Promise((resolve) => {
    let done = false
    let ws: WebSocket
    const finish = (r: Opened) => {
      if (done) return
      done = true
      clearTimeout(timer)
      if (r.kind === 'none') {
        try {
          ws?.close()
        } catch {
          /* already closed */
        }
      }
      resolve(r)
    }
    const timer = setTimeout(() => finish({ kind: 'none' }), SOCKET_OPEN_MS)
    try {
      ws = new WebSocket(`ws://127.0.0.1:${port}`)
    } catch {
      return finish({ kind: 'none' })
    }
    ws.onopen = () => finish({ kind: 'ok', ws })
    ws.onerror = () => finish({ kind: 'none' })
  })
}

type Answer = { kind: 'welcome'; overlayVisible: boolean } | { kind: 'denied' } | { kind: 'fail' }

/** Sends hello and waits for the desktop's answer. */
function handshake(ws: WebSocket, token?: string): Promise<Answer> {
  return new Promise((resolve) => {
    const finish = (a: Answer) => {
      clearTimeout(timer)
      ws.removeEventListener('message', onMessage)
      ws.removeEventListener('close', onClose)
      resolve(a)
    }
    const onMessage = (e: MessageEvent) => {
      const m = parseServerMessage(e.data)
      if (m?.type === 'welcome') finish({ kind: 'welcome', overlayVisible: m.overlayVisible })
      else if (m?.type === 'denied') finish({ kind: 'denied' })
    }
    const onClose = () => finish({ kind: 'fail' })
    const timer = setTimeout(() => finish({ kind: 'fail' }), ANSWER_MS)
    ws.addEventListener('message', onMessage)
    ws.addEventListener('close', onClose)
    const hello: ClientMessage = token ? { type: 'hello', v: PROTOCOL_VERSION, token } : { type: 'hello', v: PROTOCOL_VERSION }
    ws.send(JSON.stringify(hello))
  })
}

type ConnectResult = 'connected' | 'denied' | 'none'

/**
 * The website's side of the link to the desktop companion. The website stays the brain: this hook
 * only sends the timer and pet state out (when it changes, at most 4 a second) and shows the state
 * of the connection. It does nothing at all unless the user presses the launch button.
 */
/** Website focus reading to the desktop's focus status. */
const FOCUS_STATUS = { focused: 'focused', 'looking away': 'lookingAway', away: 'away' } as const

export function useDesktopLink(timer: TimerState, webcam: WebcamConsent, wallStyle?: string, floorStyle?: string, placed?: Extras['placed'], focus: FocusReading = null, angry = false) {
  const [state, dispatch] = useReducer(
    linkReducer,
    undefined,
    () => initialLinkState(typeof navigator !== 'undefined' && desktopLinkSupported(navigator.userAgent)),
  )
  const ws = useRef<WebSocket | null>(null)
  const alive = useRef(true)
  const busy = useRef(false) // a launch is running
  const wanted = useRef(false) // the user wants a connection, so reconnect when it drops
  const attempts = useRef(0)
  const retryTimer = useRef<number | undefined>(undefined)
  const sendTimer = useRef<number | undefined>(undefined)
  const lastSentAt = useRef(0)
  const lastKey = useRef('')
  const latest = useRef<Snapshot | null>(null)
  const connectedAt = useRef(0)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      wanted.current = false
      window.clearTimeout(retryTimer.current)
      window.clearTimeout(sendTimer.current)
      ws.current?.close()
    }
  }, [])

  const post = useCallback((message: ClientMessage) => {
    const socket = ws.current
    if (socket?.readyState === WebSocket.OPEN && clientMessageSchema.safeParse(message).success) socket.send(JSON.stringify(message))
  }, [])

  const sendSnapshot = useCallback(() => {
    const snap = latest.current
    if (!snap) return
    lastSentAt.current = Date.now()
    lastKey.current = snapshotKey(snap)
    post({ type: 'snapshot', v: PROTOCOL_VERSION, snapshot: snap })
  }, [post])

  // The snapshot, rebuilt when the timer or the camera answer changes. Sent only when it changed.
  const snapshot = useMemo(
    () => buildSnapshot(timer, { focus: { status: focus ? FOCUS_STATUS[focus] : 'noCamera', updatedAtMs: connectedAt.current }, webcam, wallStyle, floorStyle, placed, angry }),
    // connectedAt is only read, it never needs to trigger a rebuild
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [timer, webcam, wallStyle, floorStyle, placed, focus, angry, state.status],
  )
  useEffect(() => {
    latest.current = snapshot
    if (state.status !== 'connected' || snapshotKey(snapshot) === lastKey.current) return
    const wait = lastSentAt.current + MIN_SEND_GAP_MS - Date.now()
    window.clearTimeout(sendTimer.current)
    if (wait <= 0) sendSnapshot()
    else sendTimer.current = window.setTimeout(sendSnapshot, wait)
  }, [snapshot, state.status, sendSnapshot])

  const adopt = useCallback(
    (socket: WebSocket, overlayVisible: boolean) => {
      ws.current = socket
      attempts.current = 0
      connectedAt.current = Date.now()
      lastKey.current = ''
      socket.onmessage = (e) => {
        const m = parseServerMessage(e.data)
        if (!m || ws.current !== socket) return
        if (m.type === 'overlay') dispatch({ type: 'overlay', visible: m.visible })
        else if (m.type === 'replaced') {
          wanted.current = false // another tab owns the slime now; do not fight for it
          ws.current = null
          dispatch({ type: 'replaced' })
        }
      }
      socket.onclose = () => {
        if (ws.current !== socket) return
        ws.current = null
        dispatch({ type: 'disconnected' })
        if (wanted.current) scheduleReconnect()
      }
      dispatch({ type: 'connected', overlayVisible })
    },
    // scheduleReconnect is declared below and only used at call time
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  /** Tries the given ports in turn (all of them by default). */
  const connect = useCallback(
    async (token?: string, ports: readonly number[] = LINK_PORTS): Promise<ConnectResult> => {
      for (const port of ports) {
        const opened = await openSocket(port)
        if (!alive.current) return 'none'
        if (opened.kind === 'none') continue
        const answer = await handshake(opened.ws, token)
        if (!alive.current) return 'none'
        if (answer.kind === 'welcome') {
          adopt(opened.ws, answer.overlayVisible)
          if (!answer.overlayVisible) post({ type: 'bringOut', v: PROTOCOL_VERSION })
          return 'connected'
        }
        opened.ws.close()
        if (answer.kind === 'denied') return 'denied'
      }
      return 'none'
    },
    [adopt, post],
  )

  function scheduleReconnect(): void {
    if (attempts.current >= MAX_RECONNECTS) return
    const delay = backoffDelay(attempts.current++)
    window.clearTimeout(retryTimer.current)
    retryTimer.current = window.setTimeout(async () => {
      if (!alive.current || !wanted.current || ws.current) return
      const r = await connect(undefined, [LINK_PORTS[0]])
      if (r === 'denied') wanted.current = false
      else if (r === 'none' && wanted.current && alive.current) scheduleReconnect()
    }, delay)
  }

  /** Connect if the app is running, otherwise start it with studyslime:// and keep trying for a few seconds. */
  const launch = useCallback(async () => {
    if (busy.current || !alive.current) return
    busy.current = true
    window.clearTimeout(retryTimer.current)
    wanted.current = true
    dispatch({ type: 'launch' })
    try {
      let r = await connect()
      if (r === 'none') {
        const token = makeLaunchToken(crypto.getRandomValues(new Uint8Array(24)))
        window.location.assign(launchUrl(token))
        // The app takes the first port unless another program has it, so poll only that one,
        // then scan all of them once more at the end.
        const deadline = Date.now() + LAUNCH_WAIT_MS
        while (r === 'none' && Date.now() < deadline && alive.current) {
          await sleep(RETRY_EVERY_MS)
          r = await connect(token, [LINK_PORTS[0]])
        }
        if (r === 'none' && alive.current) r = await connect(token)
      }
      if (!alive.current) return
      if (r === 'denied') {
        wanted.current = false
        dispatch({ type: 'denied' })
      } else if (r === 'none') {
        wanted.current = false
        dispatch({ type: 'notFound' })
      }
    } finally {
      busy.current = false
    }
  }, [connect])

  const callBack = useCallback(() => post({ type: 'sendHome', v: PROTOCOL_VERSION }), [post])
  const letOut = useCallback(() => post({ type: 'bringOut', v: PROTOCOL_VERSION }), [post])
  const dismiss = useCallback(() => dispatch({ type: 'dismiss' }), [])

  return { state, slimeOut: slimeIsOut(state), launch, callBack, letOut, dismiss }
}

export type DesktopLink = ReturnType<typeof useDesktopLink>
