import { useEffect, useState } from 'react'
import { setTrayTooltip } from './core/desktopBridge'
import { formatTrayTooltip } from './core/trayTooltip'
import { NavBar } from './components/NavBar'
import type { PageId } from './components/NavBar'
import { Home } from './pages/Home'
import { Shop } from './pages/Shop'
import { useTimer } from './pages/useTimer'
import { usePetPopout } from './room/usePetPopout'

export function App() {
  const [page, setPage] = useState<PageId>('home')
  const timer = useTimer() // lives here so the countdown keeps running on the Shop page

  const pet = usePetPopout(timer) // no-op on the web (needs window.desktop)

  // Desktop wrapper only (no-op on the web): tooltip while a session runs, empty when it does not.
  const running = timer.timer.status === 'running'
  const remaining = timer.timer.remainingSec
  useEffect(() => {
    setTrayTooltip(running ? formatTrayTooltip(remaining) : '')
  }, [running, remaining])

  return (
    <>
      <NavBar page={page} onNavigate={setPage} />
      {page === 'home' ? <Home timer={timer} pet={pet} /> : <Shop />}
    </>
  )
}
