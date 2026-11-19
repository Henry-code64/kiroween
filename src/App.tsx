import { useState } from 'react'
import { NavBar } from './components/NavBar'
import type { PageId } from './components/NavBar'
import { Home } from './pages/Home'
import { Shop } from './pages/Shop'

export function App() {
  const [page, setPage] = useState<PageId>('home')
  return (
    <>
      <NavBar page={page} onNavigate={setPage} />
      {page === 'home' ? <Home /> : <Shop />}
    </>
  )
}
