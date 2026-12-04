import { useCallback, useEffect, useState } from 'react'
import type { FocusReading } from './core/slime'
import { LOST_PATH, isUnknownPath } from './core/funnyText'
import { setTrayTooltip } from './core/desktopBridge'
import { formatTrayTooltip } from './core/trayTooltip'
import { NavBar, pageTitle } from './components/NavBar'
import { DemoLabel } from './components/DemoLabel'
import { DEMO } from './pages/demoMode'
import { useDesktopLink } from './desktop/useDesktopLink'
import type { WebcamConsent } from './desktop/useDesktopLink'
import type { PageId } from './components/NavBar'
import { Home } from './pages/Home'
import { Shop } from './pages/Shop'
import { Flashlight } from './pages/Flashlight'
import { useGame } from './pages/useGame'
import { Account } from './pages/Account'
import { useCloudSave } from './pages/useCloudSave'
import { useSessionReward } from './pages/useSessionReward'
import { useTimer } from './pages/useTimer'

export function App() {
  const [page, setPage] = useState<PageId>('home')
  const timer = useTimer() // lives here so the countdown keeps running on the Shop page
  const store = useGame() // the one game store, shared by Home and Shop
  const cloud = useCloudSave(store)
  const reward = useSessionReward(timer.timer, store)

  // Camera consent lives here (not inside the webcam panel) so the desktop launch can wait for it.
  const [webcam, setWebcam] = useState<WebcamConsent>('unknown')
  const [consentOpen, setConsentOpen] = useState(false)
  const [launchWanted, setLaunchWanted] = useState(false)
  const [focusReport, setFocusReport] = useState<{ focus: FocusReading; angry: boolean }>({ focus: null, angry: false })
  const onFocusReport = useCallback((focus: FocusReading, angry: boolean) => setFocusReport({ focus, angry }), [])
  const desktop = useDesktopLink(timer.timer, webcam, store.game.wallStyle, store.game.floorStyle, store.game.placedItems, focusReport.focus, focusReport.angry)
  const { launch } = desktop

  /** Launching needs the camera question answered first (granted or "Start without webcam"). */
  const requestLaunch = () => {
    if (webcam === 'unknown') {
      setLaunchWanted(true)
      setConsentOpen(true)
    } else void launch()
  }
  useEffect(() => {
    if (launchWanted && webcam !== 'unknown') {
      setLaunchWanted(false)
      void launch()
    }
  }, [launchWanted, webcam, launch])
  // Closed without answering the camera question: cancel the pending launch. (An answer closes the
  // panel and sets the consent in the same update, so this does not fire for it.)
  useEffect(() => {
    if (!consentOpen && webcam === 'unknown') setLaunchWanted(false)
  }, [consentOpen, webcam])

  // Desktop wrapper only (no-op on the web): tooltip while a session runs, empty when it does not.
  const running = timer.timer.phase !== 'idle' // a session or break is in progress (paused counts)
  const remaining = timer.remainingSec
  useEffect(() => {
    setTrayTooltip(running ? formatTrayTooltip(remaining) : '')
  }, [running, remaining])

  useEffect(() => {
    document.title = pageTitle(page)
  }, [page])

  const lost = isUnknownPath(location.pathname, import.meta.env.BASE_URL)

  return (
    <>
      <NavBar page={page} onNavigate={setPage} account={<Account cloud={cloud} />} />
      {DEMO && <DemoLabel />}
      <Flashlight />
      {lost ? (
        <main id="main">
          <h1>{LOST_PATH}</h1>
          <a href={import.meta.env.BASE_URL}>Back to the room</a>
        </main>
      ) : page === 'home' ? (
        <Home
          timer={timer}
          store={store}
          reward={reward}
          desktop={desktop}
          onLaunchDesktop={requestLaunch}
          consentOpen={consentOpen}
          onConsentOpenChange={setConsentOpen}
          onConsent={setWebcam}
          onFocusReport={onFocusReport}
        />
      ) : <Shop store={store} onNavigate={setPage} />}
    </>
  )
}
