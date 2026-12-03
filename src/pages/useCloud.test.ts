import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { toCloudPayload } from '../core/cloudSave'
import type { SyncStatus } from '../core/cloudSave'
import { defaultSave } from '../core/save'
import type { SaveData } from '../core/save'
import type { SavesClient, SavesError, SavesInsert, SavesRow } from '../cloud/saves'
import { runCloudStep, useCloud } from './useCloud'
import type { CloudDeps, CloudInput } from './useCloud'
import type { GameStore } from './useGame'

function hookResult(cloud: CloudInput) {
  const calls: string[] = []
  const store = { game: played, dispatch: () => calls.push('dispatch') } as unknown as GameStore // test stub of the store
  let out: ReturnType<typeof useCloud> | undefined
  const C = () => {
    out = useCloud(store, cloud)
    return null
  }
  renderToStaticMarkup(createElement(C))
  return { out: out!, calls }
}

describe('useCloud status', () => {
  it('is off with no config and makes no request (R1)', () => {
    let requests = 0
    const saves: SavesClient = {
      selectRow: async () => { requests++; return { row: null, error: null } },
      insertRow: async () => { requests++; return { error: null } },
    }
    const { out, calls } = hookResult({ config: null, userId: 'user-a', saves })
    expect(out.status).toBe('off')
    expect(out.userId).toBeNull()
    expect(requests).toBe(0)
    expect(calls).toHaveLength(0)
  })

  it('is signed-out with config but no user (R1)', () => {
    const cfg = { url: 'https://x.supabase.co', publishableKey: 'k' }
    expect(hookResult({ config: cfg, userId: null, saves: null }).out.status).toBe('signed-out')
  })
})

const played: SaveData = { ...defaultSave(), coins: 50 }
const other: SaveData = { ...defaultSave(), coins: 200 }

interface Fake {
  deps: CloudDeps
  statuses: SyncStatus[]
  replaced: SaveData[]
  inserted: SavesInsert[]
  remembered: string[]
}

function make(opts: {
  row?: SavesRow | null
  selectError?: SavesError | null
  insertError?: SavesError | null
  throwOnSelect?: boolean
  local?: SaveData
  lastUserId?: string | null
  current?: () => boolean
  onSelect?: (store: { save: SaveData }) => void
  onInsert?: (store: { save: SaveData }) => void
}): Fake {
  const store = { save: opts.local ?? played }
  const statuses: SyncStatus[] = []
  const replaced: SaveData[] = []
  const inserted: SavesInsert[] = []
  const remembered: string[] = []
  const saves: SavesClient = {
    selectRow: async () => {
      if (opts.throwOnSelect) throw new Error('down')
      opts.onSelect?.(store)
      return { row: opts.row ?? null, error: opts.selectError ?? null }
    },
    insertRow: async (r) => {
      inserted.push(r)
      opts.onInsert?.(store)
      return { error: opts.insertError ?? null }
    },
  }
  const deps: CloudDeps = {
    userId: 'user-a',
    getLocal: () => store.save,
    lastUserId: opts.lastUserId ?? null,
    saves,
    isCurrent: opts.current ?? (() => true),
    setStatus: (s) => statuses.push(s),
    replaceSave: (s) => replaced.push(s),
    rememberUserId: (id) => remembered.push(id),
  }
  return { deps, statuses, replaced, inserted, remembered }
}

const row = (s: SaveData): SavesRow => ({ data: toCloudPayload(s), updated_at: '2026-12-03T00:00:00Z' })
const last = (f: Fake) => f.statuses[f.statuses.length - 1]

describe('runCloudStep', () => {
  it('shows checking first, then uploads the local save when the cloud has none (R3)', async () => {
    const f = make({ row: null })
    await runCloudStep(f.deps)
    expect(f.statuses[0]).toBe('checking')
    expect(f.inserted).toHaveLength(1)
    expect(f.inserted[0].user_id).toBe('user-a')
    expect(f.inserted[0].data).toEqual(toCloudPayload(played))
    expect(last(f)).toBe('synced')
    expect(f.remembered).toEqual(['user-a'])
  })

  it('does nothing more when both saves are the same (R4)', async () => {
    const f = make({ row: row(played) })
    await runCloudStep(f.deps)
    expect(f.inserted).toHaveLength(0)
    expect(f.replaced).toHaveLength(0)
    expect(last(f)).toBe('synced')
    expect(f.remembered).toEqual(['user-a'])
  })

  it('loads the cloud save into an untouched new game (R4)', async () => {
    const f = make({ row: row(other), local: defaultSave() })
    await runCloudStep(f.deps)
    expect(f.replaced).toEqual([other])
    expect(last(f)).toBe('synced')
  })

  it('writes nothing and reports a conflict when the saves differ (R10)', async () => {
    const f = make({ row: row(other) })
    await runCloudStep(f.deps)
    expect(last(f)).toBe('conflict')
    expect(f.replaced).toHaveLength(0)
    expect(f.inserted).toHaveLength(0)
    expect(f.remembered).toHaveLength(0)
  })

  it('asks the owner when another account used this device and the cloud has none (R16)', async () => {
    const f = make({ row: null, lastUserId: 'user-b' })
    await runCloudStep(f.deps)
    expect(last(f)).toBe('ask-owner')
    expect(f.inserted).toHaveLength(0)
    expect(f.remembered).toHaveLength(0)
  })

  it('reports invalid cloud data without applying or uploading it (R11)', async () => {
    const f = make({ row: { data: { coins: -5 }, updated_at: 'x' } })
    await runCloudStep(f.deps)
    expect(last(f)).toBe('invalid')
    expect(f.replaced).toHaveLength(0)
    expect(f.inserted).toHaveLength(0)
  })

  it('reports offline when the request cannot reach the server (R11)', async () => {
    const f = make({ selectError: { network: true } })
    await runCloudStep(f.deps)
    expect(last(f)).toBe('offline')
    expect(f.inserted).toHaveLength(0)
  })

  it('reports offline when the client throws (R11)', async () => {
    const f = make({ throwOnSelect: true })
    await runCloudStep(f.deps)
    expect(last(f)).toBe('offline')
  })

  it('reports a server error (R11)', async () => {
    const f = make({ selectError: { code: '500' } })
    await runCloudStep(f.deps)
    expect(last(f)).toBe('error')
  })

  it('reports offline when the insert cannot reach the server', async () => {
    const f = make({ row: null, insertError: { network: true } })
    await runCloudStep(f.deps)
    expect(last(f)).toBe('offline')
    expect(f.remembered).toHaveLength(0)
  })

  it('does not overwrite a row that appeared before the insert', async () => {
    const f = make({ row: null, insertError: { code: '23505' } })
    await runCloudStep(f.deps)
    expect(last(f)).toBe('conflict')
    expect(f.replaced).toHaveLength(0)
  })

  it('discards the result when the user changed during the pull (R12)', async () => {
    let current = true
    const f = make({ row: row(other), local: defaultSave(), current: () => current })
    const run = runCloudStep(f.deps)
    current = false
    await run
    expect(f.replaced).toHaveLength(0)
    expect(f.statuses).toEqual(['checking'])
    expect(f.remembered).toHaveLength(0)
  })

  it('discards the result when the user changed during the insert (R12)', async () => {
    let calls = 0
    const f = make({ row: null, current: () => ++calls < 2 })
    await runCloudStep(f.deps)
    expect(f.inserted).toHaveLength(1)
    expect(f.statuses).toEqual(['checking'])
    expect(f.remembered).toHaveLength(0)
  })

  it('keeps a payout that lands during the pull instead of loading the cloud save', async () => {
    const paid: SaveData = { ...defaultSave(), coins: 30 }
    const f = make({ row: row(other), local: defaultSave(), onSelect: (st) => { st.save = paid } })
    await runCloudStep(f.deps)
    expect(f.replaced).toHaveLength(0)
    expect(f.inserted).toHaveLength(0)
    expect(last(f)).toBe('conflict')
  })

  it('uploads the save as it is after the pull, not a stale snapshot', async () => {
    const paid: SaveData = { ...defaultSave(), coins: 30 }
    const f = make({ row: null, local: defaultSave(), onSelect: (st) => { st.save = paid } })
    await runCloudStep(f.deps)
    expect(f.inserted[0].data).toEqual(toCloudPayload(paid))
    expect(last(f)).toBe('synced')
  })

  // R11 says a unique violation on insert is `conflict`. Current code reports `error` (app bug).
  it('treats a unique violation on insert as conflict, with no update (R11)', async () => {
    const f = make({ row: null, insertError: { code: '23505' } })
    await runCloudStep(f.deps)
    expect(last(f)).toBe('conflict')
    expect(f.inserted).toHaveLength(1)
    expect(f.replaced).toHaveLength(0)
    expect(f.remembered).toHaveLength(0)
  })

  it('does not report synced when the save changed during the insert', async () => {
    const f = make({ row: null, onInsert: (st) => { st.save = { ...played, coins: 99 } } })
    await runCloudStep(f.deps)
    expect(last(f)).toBe('conflict')
    expect(f.remembered).toHaveLength(0)
  })
})
