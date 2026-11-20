import { dialog } from 'electron'
import { WebSocketServer } from 'ws'
import type { RawData, WebSocket } from 'ws'
import { LINK_PORTS, MAX_MESSAGE_BYTES, parseClientMessage, PROTOCOL_VERSION, serverMessageSchema } from '../../src/core/desktopLink'
import type { ServerMessage, Snapshot } from '../../src/core/desktopLink'
import { allowedOrigins, WS_HOST } from './config'
import { ClientSlot, INITIAL_RATE, isOriginAllowed, rateStep } from './linkLogic'
import type { OneTimeToken, RateState } from './linkLogic'

const HELLO_TIMEOUT_MS = 5000

export interface LinkHost {
  isPackaged: boolean
  token: OneTimeToken
  /** true: remembered "Allow", false: remembered "Don't allow", undefined: never asked. */
  remembered(origin: string): boolean | undefined
  remember(origin: string, allowed: boolean): void
  overlayVisible(): boolean
  onConnected(origin: string): void
  onDisconnected(): void
  onSnapshot(snapshot: Snapshot): void
  onSendHome(): void
  onBringOut(): void
}

export interface LinkServer {
  /** The port in use, or null when every port was taken. */
  port: number | null
  setOverlayVisible(visible: boolean): void
  close(): void
}

function send(ws: WebSocket, message: ServerMessage): void {
  // Every outgoing message is checked against the schema too.
  if (ws.readyState === ws.OPEN && serverMessageSchema.safeParse(message).success) ws.send(JSON.stringify(message))
}

function listen(port: number, host: LinkHost): Promise<WebSocketServer | null> {
  const origins = allowedOrigins(host.isPackaged)
  return new Promise((resolve) => {
    const wss = new WebSocketServer({
      host: WS_HOST, // this computer only
      port,
      maxPayload: MAX_MESSAGE_BYTES,
      // Only our own website may connect. Any other Origin, or none, is refused before the handshake.
      verifyClient: (info, done) => (isOriginAllowed(info.origin, origins) ? done(true) : done(false, 403, 'Forbidden')),
    })
    wss.once('listening', () => resolve(wss))
    wss.once('error', () => {
      wss.close()
      resolve(null) // port in use: try the next one
    })
  })
}

/** Starts the local WebSocket server on the first free port from 47821 to 47825. */
export async function startLinkServer(host: LinkHost): Promise<LinkServer> {
  let wss: WebSocketServer | null = null
  let port: number | null = null
  for (const p of LINK_PORTS) {
    wss = await listen(p, host)
    if (wss) {
      port = p
      break
    }
  }
  if (!wss) {
    console.warn(`Study Slime: ports ${LINK_PORTS[0]}-${LINK_PORTS.at(-1)} are all in use. The website link is off.`)
    return { port: null, setOverlayVisible() {}, close() {} }
  }
  const server = wss
  const slot = new ClientSlot<WebSocket>()
  const asking = new Map<string, Promise<boolean>>()

  /** Token from a launch link, a remembered answer, or a native question. */
  async function authorize(origin: string, token: string | undefined): Promise<boolean> {
    if (token !== undefined && host.token.consume(token)) return true
    const known = host.remembered(origin)
    if (known !== undefined) return known
    let pending = asking.get(origin)
    if (!pending) {
      pending = dialog
        .showMessageBox({
          type: 'question',
          title: 'Study Slime',
          message: `${origin} wants to control your desktop slime. Allow?`,
          detail: 'It can show your timer and make the slime react. It cannot see your camera or your files.',
          buttons: ['Allow', "Don't allow"],
          defaultId: 1,
          cancelId: 1,
          noLink: true,
        })
        .then((r) => {
          const allowed = r.response === 0
          host.remember(origin, allowed)
          return allowed
        })
        .finally(() => asking.delete(origin))
      asking.set(origin, pending)
    }
    return pending
  }

  server.on('connection', (ws, req) => {
    const origin = String(req.headers.origin ?? '')
    let phase: 'new' | 'pending' | 'active' = 'new'
    let rate: RateState = INITIAL_RATE
    const helloTimer = setTimeout(() => {
      if (phase === 'new') ws.close(4408, 'no hello')
    }, HELLO_TIMEOUT_MS)

    ws.on('error', () => {})
    ws.on('close', () => {
      clearTimeout(helloTimer)
      if (slot.isActive(ws)) {
        slot.release(ws)
        host.onDisconnected()
      }
    })

    ws.on('message', (data: RawData, isBinary: boolean) => {
      const r = rateStep(rate, Date.now())
      rate = r.state
      if (!r.ok) return ws.close(1008, 'too many messages')
      if (isBinary) return ws.close(1003, 'text only')
      const msg = parseClientMessage(Array.isArray(data) ? Buffer.concat(data).toString('utf8') : Buffer.from(data as Buffer).toString('utf8'))
      if (!msg) return ws.close(1007, 'bad message') // malformed or unknown: refuse, never throw

      if (phase === 'new') {
        if (msg.type !== 'hello') return ws.close(4401, 'hello first')
        phase = 'pending'
        void authorize(origin, msg.token).then((allowed) => {
          if (ws.readyState !== ws.OPEN) return
          if (!allowed) {
            send(ws, { type: 'denied', v: PROTOCOL_VERSION })
            return ws.close(4403, 'denied')
          }
          phase = 'active'
          const older = slot.authenticate(ws)
          if (older) {
            send(older, { type: 'replaced', v: PROTOCOL_VERSION })
            older.close(4409, 'replaced')
          }
          send(ws, { type: 'welcome', v: PROTOCOL_VERSION, overlayVisible: host.overlayVisible() })
          host.onConnected(origin)
        })
        return
      }
      if (phase !== 'active' || !slot.isActive(ws)) return // waiting for an answer, or replaced
      switch (msg.type) {
        case 'snapshot':
          host.onSnapshot(msg.snapshot)
          break
        case 'sendHome':
          host.onSendHome()
          break
        case 'bringOut':
          host.onBringOut()
          break
        case 'hello':
          break // already connected
      }
    })
  })

  return {
    port,
    setOverlayVisible(visible) {
      const ws = slot.get()
      if (ws) send(ws, { type: 'overlay', v: PROTOCOL_VERSION, visible })
    },
    close() {
      for (const c of server.clients) c.close(1001, 'app closing')
      server.close()
    },
  }
}
