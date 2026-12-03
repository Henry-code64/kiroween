import { Button } from '../components/Button'
import { Panel } from '../components/Panel'
import { CATALOG, catalogItem } from '../core/game'
import type { GameAction } from '../core/game'
import { findSpot, isPlaceable, moveProblem, roomDef, rotateProblem } from '../core/room'
import type { PlaceProblem } from '../core/room'
import type { SaveData } from '../core/save'
import type { EditCommand } from './RoomCanvas'
import { useShopIcon } from './shopIcons'

export type { EditCommand }

const PROBLEM_TEXT: Record<PlaceProblem, string> = {
  outside: 'That is the edge of the room.',
  blocked: 'Something is already there.',
  'no-surface': 'Table add-ons need a table top under them.',
  unknown: 'That item cannot go in the room.',
}

const nameOf = (id: string) => catalogItem(id)?.name ?? id

/**
 * Runs an edit command on the selected item. Returns a message for the player when the room
 * refuses it (nothing changes in that case), or null when it was done.
 */
export function runEditCommand(game: SaveData, dispatch: (a: GameAction) => void, id: string, cmd: EditCommand): string | null {
  if ('move' in cmd) {
    const [dx, dy] = cmd.move
    const problem = moveProblem(game.placedItems, id, dx, dy)
    if (problem) return PROBLEM_TEXT[problem]
    dispatch({ type: 'move', id, dx, dy })
    return null
  }
  if ('rotate' in cmd) {
    const problem = rotateProblem(game.placedItems, id)
    if (problem) return problem === 'unknown' ? PROBLEM_TEXT.unknown : 'There is no room to turn it here.'
    dispatch({ type: 'rotate', id })
    return null
  }
  dispatch({ type: 'remove', id })
  return null
}

function Chip({ id, label, pressed, disabled, title, hiddenNote, onClick }: { id: string; label: string; pressed?: boolean; disabled?: boolean; title?: string; hiddenNote?: string; onClick: () => void }) {
  const icon = useShopIcon(id)
  return (
    <button type="button" className="chip" aria-pressed={pressed} disabled={disabled} title={title} onClick={onClick}>
      {icon ? <img src={icon} alt="" width={32} height={32} /> : <span className="chip__blank" aria-hidden="true" />}
      {label}
      {hiddenNote && <span className="visually-hidden"> ({hiddenNote})</span>}
    </button>
  )
}

interface Props {
  game: SaveData
  dispatch: (a: GameAction) => void
  selectedId: string | null
  onSelect: (id: string | null) => void
  message: string | null
  onDone: () => void
}

/** Edit-room panel: what is selected, the items in the room and put away, walls and floor. The selected item's buttons float above it in the room. */
export function RoomEditor({ game, dispatch, selectedId, onSelect, message, onDone }: Props) {
  const placedIds = new Set(game.placedItems.map((p) => p.id))
  const owned = CATALOG.filter((i) => game.ownedItems.includes(i.id))
  const stored = owned.filter((i) => isPlaceable(i.id) && !placedIds.has(i.id))
  const walls = owned.filter((i) => roomDef(i.id)?.kind === 'wall')
  const floors = owned.filter((i) => roomDef(i.id)?.kind === 'floor')
  const selected = selectedId && placedIds.has(selectedId) ? selectedId : null

  return (
    <Panel className="room-editor" aria-label="Edit room">
      <section className="room-editor__section" aria-label="Selected item">
        {selected ? (
          <>
            <p className="room-editor__title">{nameOf(selected)}</p>
            <p className="small muted">Drag it, or use the arrow keys. Use the buttons above it to put away, place or rotate.</p>
          </>
        ) : (
          <p className="small muted">Select an item in the room, or pick one below.</p>
        )}
        <p className="small room-editor__message" role="status">
          {message ?? ''}
        </p>
      </section>

      {game.placedItems.length > 0 && (
        <section className="room-editor__section" aria-label="In your room">
          <p className="room-editor__label">In your room</p>
          <ul className="room-editor__list">
            {game.placedItems.map((p) => (
              <li key={p.id}>
                <Chip id={p.id} label={nameOf(p.id)} pressed={p.id === selected} onClick={() => onSelect(p.id)} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="room-editor__section" aria-label="Put away">
        <p className="room-editor__label">Put away</p>
        {stored.length === 0 ? (
          <p className="small muted">Everything you own is in the room. Buy more in the Shop.</p>
        ) : (
          <ul className="room-editor__list">
            {stored.map((i) => {
              const fits = findSpot(game.placedItems, i.id) !== null
              const why = roomDef(i.id)?.kind === 'addon' ? 'needs a free table top' : 'no free space'
              return (
                <li key={i.id}>
                  <Chip
                    id={i.id}
                    label={`Add ${i.name}`}
                    disabled={!fits}
                    title={fits ? undefined : why}
                    hiddenNote={fits ? undefined : why}
                    onClick={() => {
                      dispatch({ type: 'place', id: i.id })
                      onSelect(i.id)
                    }}
                  />
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section className="room-editor__section" aria-label="Walls and floor">
        <p className="room-editor__label">Walls</p>
        <ul className="room-editor__list">
          {walls.map((i) => (
            <li key={i.id}>
              <Chip id={i.id} label={i.name} pressed={game.wallStyle === i.id} onClick={() => dispatch({ type: 'useStyle', id: i.id })} />
            </li>
          ))}
        </ul>
        <p className="room-editor__label">Floor</p>
        <ul className="room-editor__list">
          {floors.map((i) => (
            <li key={i.id}>
              <Chip id={i.id} label={i.name} pressed={game.floorStyle === i.id} onClick={() => dispatch({ type: 'useStyle', id: i.id })} />
            </li>
          ))}
        </ul>
      </section>

      <Button variant="primary" onClick={onDone}>
        Finish editing
      </Button>
    </Panel>
  )
}
