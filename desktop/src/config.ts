/** Settings for the companion app. Change PRODUCTION_ORIGIN when the website has a real address. */
export const PROTOCOL = 'studyslime'

/** TODO: placeholder until the site is deployed. */
export const PRODUCTION_ORIGIN = 'https://study-slime.example'
/** Vite dev server for the website (development builds only). */
export const DEV_ORIGIN = 'http://localhost:5173'

/** WebSocket ports the website tries in order (M2). */
export const WS_HOST = '127.0.0.1'
export const WS_PORTS = [47821, 47822, 47823, 47824, 47825] as const

/** Origins allowed to connect (M2). The dev origin is only allowed in development builds. */
export function allowedOrigins(isPackaged: boolean): string[] {
  return isPackaged ? [PRODUCTION_ORIGIN] : [PRODUCTION_ORIGIN, DEV_ORIGIN]
}

/** Where "Open website" goes. */
export function websiteUrl(isPackaged: boolean): string {
  return isPackaged ? PRODUCTION_ORIGIN : DEV_ORIGIN
}
