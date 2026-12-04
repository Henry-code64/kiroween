import { graveText } from '../core/graveyard'
import type { Grave } from '../core/graveyard'

/** Tombstones for quit sessions. An overlay in the room box; styling keeps it click-through. */
export function Graves({ graves }: { graves?: readonly Grave[] }) {
  if (!graves || graves.length === 0) return null
  return (
    <ul className="graves" aria-label="Quit sessions">
      {graves.map((g, i) => (
        <li className="grave" key={`${g.at}-${i}`} title={graveText(g)}>
          <span className="visually-hidden">{graveText(g)}</span>
        </li>
      ))}
    </ul>
  )
}
