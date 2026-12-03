import { useEffect, useState } from 'react'
import { setTrayTooltip } from './core/desktopBridge'
import { formatTrayTooltip } from './core/trayTooltip'
import { NavBar } from './components/NavBar'
import { useDesktopLink } from './desktop/useDesktopLink'
import type { WebcamConsent } from './desktop/useDesktopLink'
import type { PageId } from './components/NavBar'
import { Home } from './pages/Home'
import { Shop } from './pages/Shop'
import { readCloudConfig } from './cloud/config'
import { AccountPanel } from './components/AccountPanel'
import { useCloud, useCloudAccount, useOnline } from './pages/useCloud'
import { useGame } from './pages/useGame'
import { useSessionReward } from './pages/useSessionReward'
import { useTimer } from './pages/useTimer'

// Read once. With no config the account hook loads nothing and the panel stays hidden.
const CLOUD_CONFIG = readCloudConfig(import.meta.env)

export function App() {
  const [page, setPage] = useState<PageId>('home')
  const timer = useTimer() // lives here so the countdown keeps running on the Shop page
  const store = useGame() // the one game store, shared by Home and Shop
  const reward = useSessionReward(timer.timer, store)
  const account = useCloudAccount(CLOUD_CONFIG)
  const sync = useCloud(store, account.cloud)
  const online = useOnline()

  // Camera consent lives here (not inside the webcam panel) so the desktop launch can wait for it.
  const [webcam, setWebcam] = useState<WebcamConsent>('unknown')
  const [consentOpen, setConsentOpen] = useState(false)
  const [launchWanted, setLaunchWanted] = useState(false)
  const desktop = useDesktopLink(timer.timer, webcam)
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

  return (
    <>
      <NavBar page={page} onNavigate={setPage} />
      {page === 'home' ? (
        <Home
          timer={timer}
          store={store}
          reward={reward}
          desktop={desktop}
          onLaunchDesktop={requestLaunch}
          consentOpen={consentOpen}
          onConsentOpenChange={setConsentOpen}
          onConsent={setWebcam}
        />
      ) : <Shop store={store} />}
      <AccountPanel
        status={sync.status}
        online={online}
        signedIn={sync.userId !== null}
        email={account.email}
        message={account.message ?? sync.deleteMessage}
        onSignIn={(email) => {
          sync.clearDeleteMessage()
          account.signIn(email)
        }}
        onSignOut={sync.requestLogout}
        onRequestDelete={sync.canDelete ? sync.requestDelete : undefined}
        deleteAsk={sync.deleteAsk}
        onDelete={sync.confirmDelete}
        onCancelDelete={sync.cancelDelete}
        deleteMessage={sync.userId !== null ? sync.deleteMessage : null}
        choice={sync.choice}
        device={store.game}
        onChoose={sync.choose}
        logout={sync.logoutAsk}
        onLogout={sync.finishLogout}
        onCancelLogout={sync.cancelLogout}
      />
    </>
  )
}
