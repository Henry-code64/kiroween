import type { ReactNode } from 'react'

export type PageId = 'home' | 'shop'

const LINKS: { id: PageId; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'shop', label: 'Shop' },
]

interface Props {
  page: PageId
  onNavigate: (page: PageId) => void
  account?: ReactNode
}

export function NavBar({ page, onNavigate, account }: Props) {
  return (
    <header className="nav">
      <nav className="nav__inner" aria-label="Main">
        <span className="nav__brand">Study Slime</span>
        <div className="nav__links">
          {LINKS.map((l) => (
            <button
              key={l.id}
              type="button"
              className="nav__link"
              aria-current={page === l.id ? 'page' : undefined}
              onClick={() => onNavigate(l.id)}
            >
              {l.label}
            </button>
          ))}
          {account}
        </div>
      </nav>
    </header>
  )
}
