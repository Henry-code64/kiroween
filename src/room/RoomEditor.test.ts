import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { defaultSave } from '../core/save'

// shopIcons draws on a canvas at import time, which node does not have.
vi.mock('./shopIcons', () => ({ useShopIcon: () => null }))

const { RoomEditor } = await import('./RoomEditor')

// The default save already has the armchair placed in the room.
function render(selectedId: string | null) {
  return renderToStaticMarkup(
    createElement(RoomEditor, { game: defaultSave(), dispatch: () => {}, selectedId, onSelect: () => {}, message: null, onDone: () => {} }),
  )
}

describe('RoomEditor', () => {
  it('shows the select text with nothing selected', () => {
    expect(render(null)).toContain('Select an item in the room, or pick one below.')
  })

  it('shows the drag text with an item selected', () => {
    const html = render('armchair')
    expect(html).toContain('Drag it, or use the arrow keys. Use the buttons above it to put away, place or rotate.')
  })

  it('ends with a primary Finish editing button', () => {
    const html = render(null)
    const last = html.lastIndexOf('<button')
    expect(html.slice(last)).toContain('Finish editing')
    expect(html.slice(last)).toContain('btn--primary')
  })
})
