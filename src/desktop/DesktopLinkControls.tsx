import { Button } from '../components/Button'
import { Panel } from '../components/Panel'
import type { DesktopLink } from './useDesktopLink'

/** TODO: replace with the real release page and README anchor when the repo is public. */
export const RELEASES_URL = 'https://github.com/Henry-code64/kiroween/releases'
export const README_URL = 'https://github.com/Henry-code64/kiroween#connect-the-website-and-the-desktop-slime'

/**
 * The "Launch desktop slime" button and its states. Shown only in desktop Chrome or Edge on
 * Windows or macOS (the link state is "unavailable" everywhere else, and nothing renders).
 */
export function DesktopLinkControls({ link, onLaunch }: { link: DesktopLink; onLaunch: () => void }) {
  const { state } = link
  if (state.status === 'unavailable') return null

  return (
    <>
      {state.status === 'notConnected' && <Button onClick={onLaunch}>Launch desktop slime</Button>}
      {state.status === 'launching' && (
        <Button disabled aria-live="polite">
          Launching desktop slime…
        </Button>
      )}
      {state.status === 'connected' && (
        <>
          <span className="link-chip" role="status">
            Desktop slime connected
          </span>
          {!link.slimeOut && <Button onClick={link.letOut}>Let slime out</Button>}
        </>
      )}
      {state.status === 'replaced' && (
        <>
          <span className="link-chip link-chip--muted" role="status">
            Desktop slime is controlled by another tab
          </span>
          <Button onClick={onLaunch}>Take control</Button>
        </>
      )}
      {(state.notFound || state.denied) && (
        <Panel className="link-note" role="alert" aria-label="Desktop slime">
          {state.denied ? (
            <p className="small">The desktop app refused this website. Choose "Forget allowed websites" in its tray menu to be asked again.</p>
          ) : (
            <p className="small">Desktop slime not found. Install it, or run it from source.</p>
          )}
          <div className="link-note__actions">
            {state.notFound && (
              <>
                <a className="btn btn--primary" href={RELEASES_URL} target="_blank" rel="noreferrer">
                  Download
                </a>
                <a className="btn btn--secondary" href={README_URL} target="_blank" rel="noreferrer">
                  Run from source
                </a>
                <Button onClick={onLaunch}>Try again</Button>
              </>
            )}
            <Button onClick={link.dismiss}>Close</Button>
          </div>
        </Panel>
      )}
    </>
  )
}
