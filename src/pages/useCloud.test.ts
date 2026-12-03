import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import fc from 'fast-check'
import { describe, expect, it, vi } from 'vitest'
import { savesEqual, toCloudPayload } from '../core/cloudSave'
import type { SyncStatus } from '../core/cloudSave'
import { defaultSave, parseSave } from '../core/save'
import type { SaveData } from '../core/save'
import type { SavesError, SavesInsert, SavesRow } from '../cloud/saves'
import { AccountPanel } from '../components/AccountPanel'
import { BACKUP_KEY, backupSave, deleteClientOf, hasUnsyncedChange, resolveChoice, runCloudStep, runDeleteCloud, runLogout, uploadChange, useCloud } from './useCloud'
import type { BackupStorage, CloudChoice, CloudDeps, CloudInput, CloudSaves, DeleteDeps, LogoutDeps, UploadDeps } from './useCloud'
import type { GameStore } from './useGame'

const played: SaveData = { ...defaultSave(), coins: 50 }
const other: SaveData = { ...defaultSave(), coins: 200 }

function hookResult(cloud: CloudInput) {
  const calls: string[] = []
  const store = { game: played, dispatch: () => calls.push('dispatch'), getLatest: () => played } as unknown as GameStore // test stub of the store
  let out: ReturnType<typeof useCloud> | undefined
  const C = () => {
    out = useCloud(store, cloud)
    return null
  }
  renderToStaticMarkup(createElement(C))
  return { out: out!, calls }
}

describe('useCloud status', () => {
  it('offers deletion only when signed in with a delete client and sign-out', () => {
    const cfg = { url: 'https://x.supabase.co', publishableKey: 'k' }
    const saves: CloudSaves = {
      selectRow: async () => ({ row: null, error: null }),
      insertRow: async () => ({ error: null }),
      updateRow: async () => ({ rows: [], error: null }),
    }
    const deleteSaves = { deleteRow: async () => ({ error: null }) }
    const signOut = async () => true
    expect(hookResult({ config: cfg, userId: 'u', saves, deleteSaves, signOut }).out.canDelete).toBe(true)
    expect(hookResult({ config: cfg, userId: 'u', saves, signOut }).out.canDelete).toBe(false)
    expect(hookResult({ config: cfg, userId: null, saves: null, deleteSaves, signOut }).out.canDelete).toBe(false)
  })

  it('exposes a way to clear the delete message when a new sign-in starts', () => {
    const cfg = { url: 'https://x.supabase.co', publishableKey: 'k' }
    expect(typeof hookResult({ config: cfg, userId: null, saves: null }).out.clearDeleteMessage).toBe('function')
  })

  it('finds the delete client only on a saves client that has deleteRow', () => {
    const plain = { selectRow: async () => ({ row: null, error: null }) }
    const withDelete = { ...plain, deleteRow: async () => ({ error: null }) }
    expect(deleteClientOf(null)).toBeUndefined()
    expect(deleteClientOf(plain)).toBeUndefined()
    expect(deleteClientOf(withDelete)).toBe(withDelete)
  })

  it('is off with no config and makes no request (R1)', () => {
    let requests = 0
    const saves: CloudSaves = {
      selectRow: async () => { requests++; return { row: null, error: null } },
      insertRow: async () => { requests++; return { error: null } },
      updateRow: async () => { requests++; return { rows: [], error: null } },
    }
    const { out, calls } = hookResult({ config: null, userId: 'user-a', saves })
    expect(out.status).toBe('off')
    expect(out.userId).toBeNull()
    expect(out.choice).toBeNull()
    expect(requests).toBe(0)
    expect(calls).toHaveLength(0)
  })

  it('is signed-out with config but no user (R1)', () => {
    const cfg = { url: 'https://x.supabase.co', publishableKey: 'k' }
    expect(hookResult({ config: cfg, userId: null, saves: null }).out.status).toBe('signed-out')
  })
})

interface Fake {
  deps: CloudDeps & { storage: BackupStorage }
  statuses: SyncStatus[]
  replaced: SaveData[]
  inserted: SavesInsert[]
  updates: { data: SaveData; expected: string }[]
  remembered: string[]
  baselines: { updatedAt: string; save: SaveData }[]
  choices: (CloudChoice | null)[]
  rechecks: { count: number }
  /** The simulated store and cloud row. */
  store: { save: SaveData }
  cloud: { row: SavesRow | null }
  backups: Map<string, string>
}

function make(opts: {
  row?: SavesRow | null
  selectError?: SavesError | null
  insertError?: SavesError | null
  updateError?: SavesError | null
  throwOnSelect?: boolean
  local?: SaveData
  lastUserId?: string | null
  current?: () => boolean
  failBackup?: boolean
  onSelect?: (store: { save: SaveData }) => void
  onInsert?: (store: { save: SaveData }) => void
}): Fake {
  const store = { save: opts.local ?? played }
  const cloud: { row: SavesRow | null } = { row: opts.row ?? null }
  const statuses: SyncStatus[] = []
  const replaced: SaveData[] = []
  const inserted: SavesInsert[] = []
  const updates: { data: SaveData; expected: string }[] = []
  const remembered: string[] = []
  const baselines: { updatedAt: string; save: SaveData }[] = []
  const choices: (CloudChoice | null)[] = []
  const rechecks = { count: 0 }
  const backups = new Map<string, string>()
  let stamp = 0
  const saves: CloudSaves = {
    selectRow: async () => {
      if (opts.throwOnSelect) throw new Error('down')
      opts.onSelect?.(store)
      return { row: cloud.row, error: opts.selectError ?? null }
    },
    insertRow: async (r) => {
      inserted.push(r)
      opts.onInsert?.(store)
      if (opts.insertError) return { error: opts.insertError }
      cloud.row = { data: r.data, updated_at: `inserted-${++stamp}` }
      return { error: null }
    },
    updateRow: async (_id, data, _version, expected) => {
      updates.push({ data, expected })
      if (opts.updateError) return { rows: [], error: opts.updateError }
      if (!cloud.row || cloud.row.updated_at !== expected) return { rows: [], error: null }
      cloud.row = { data, updated_at: `updated-${++stamp}` }
      return { rows: [{ updated_at: cloud.row.updated_at }], error: null }
    },
  }
  const storage: BackupStorage = {
    getItem: (k) => backups.get(k) ?? null,
    setItem: (k, v) => {
      if (opts.failBackup) throw new Error('full')
      backups.set(k, v)
    },
  }
  const deps: CloudDeps & { storage: BackupStorage } = {
    userId: 'user-a',
    getLocal: () => store.save,
    lastUserId: opts.lastUserId ?? null,
    saves,
    storage,
    isCurrent: opts.current ?? (() => true),
    setStatus: (s) => statuses.push(s),
    replaceSave: (s) => {
      replaced.push(s)
      store.save = s
    },
    rememberUserId: (id) => remembered.push(id),
    setBaseline: (updatedAt, save) => baselines.push({ updatedAt, save }),
    setChoice: (c) => choices.push(c),
    recheck: () => { rechecks.count++ },
  }
  return { deps, statuses, replaced, inserted, updates, remembered, baselines, choices, rechecks, store, cloud, backups }
}

const row = (s: SaveData): SavesRow => ({ data: toCloudPayload(s), updated_at: '2026-12-03T00:00:00Z' })
const last = (f: Fake) => f.statuses[f.statuses.length - 1]
const lastChoice = (f: Fake) => f.choices[f.choices.length - 1]
const backupSaves = (f: Fake) => [...f.backups.values()].map((t) => parseSave(t))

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
    expect(f.baselines).toHaveLength(1)
    expect(f.baselines[0].save).toEqual(played)
  })

  it('does nothing more when both saves are the same (R4)', async () => {
    const f = make({ row: row(played) })
    await runCloudStep(f.deps)
    expect(f.inserted).toHaveLength(0)
    expect(f.replaced).toHaveLength(0)
    expect(last(f)).toBe('synced')
    expect(f.remembered).toEqual(['user-a'])
    expect(f.baselines).toEqual([{ updatedAt: '2026-12-03T00:00:00Z', save: played }])
  })

  it('loads the cloud save into an untouched new game (R4)', async () => {
    const f = make({ row: row(other), local: defaultSave() })
    await runCloudStep(f.deps)
    expect(f.replaced).toEqual([other])
    expect(last(f)).toBe('synced')
    expect(f.baselines[0].updatedAt).toBe('2026-12-03T00:00:00Z')
  })

  it('writes nothing and offers the choice when the saves differ (R10, D1)', async () => {
    const f = make({ row: row(other) })
    await runCloudStep(f.deps)
    expect(last(f)).toBe('conflict')
    expect(lastChoice(f)).toEqual({ kind: 'conflict', online: other, updatedAt: '2026-12-03T00:00:00Z', otherAccount: false })
    expect(f.replaced).toHaveLength(0)
    expect(f.inserted).toHaveLength(0)
    expect(f.updates).toHaveLength(0)
    expect(f.remembered).toHaveLength(0)
    expect(f.baselines).toHaveLength(0)
    expect(f.backups.size).toBe(0)
  })

  it('says so when the device progress came from another account (R16)', async () => {
    const f = make({ row: row(other), lastUserId: 'user-b' })
    await runCloudStep(f.deps)
    expect(lastChoice(f)).toMatchObject({ kind: 'conflict', otherAccount: true })
  })

  it('asks the owner when another account used this device and the cloud has none (R16)', async () => {
    const f = make({ row: null, lastUserId: 'user-b' })
    await runCloudStep(f.deps)
    expect(last(f)).toBe('ask-owner')
    expect(lastChoice(f)).toEqual({ kind: 'owner' })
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

  it('treats a unique violation on insert as conflict and checks again, with no update (R11)', async () => {
    const f = make({ row: null, insertError: { code: '23505' } })
    await runCloudStep(f.deps)
    expect(last(f)).toBe('conflict')
    expect(f.rechecks.count).toBe(1)
    expect(f.inserted).toHaveLength(1)
    expect(f.replaced).toHaveLength(0)
    expect(f.remembered).toHaveLength(0)
  })

  it('stays synced when the save changed during the insert; the change is uploaded later', async () => {
    const f = make({ row: null, onInsert: (st) => { st.save = { ...played, coins: 99 } } })
    await runCloudStep(f.deps)
    expect(last(f)).toBe('synced')
    expect(f.baselines[0].save).toEqual(played)
    expect(f.remembered).toEqual(['user-a'])
  })
})

describe('backupSave', () => {
  it('uses the first free number', () => {
    const m = new Map<string, string>([[`${BACKUP_KEY}1`, 'x']])
    const storage: BackupStorage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) }
    expect(backupSave(storage, played)).toBe(true)
    expect(m.get(`${BACKUP_KEY}1`)).toBe('x')
    expect(parseSave(m.get(`${BACKUP_KEY}2`) ?? null)).toEqual(played)
  })

  it('returns false instead of throwing when storage fails', () => {
    const storage: BackupStorage = { getItem: () => null, setItem: () => { throw new Error('full') } }
    expect(backupSave(storage, played)).toBe(false)
  })
})

describe('resolveChoice (D1): 50 coins here, 200 online', () => {
  const choice: CloudChoice = { kind: 'conflict', online: other, updatedAt: 'u1', otherAccount: false }

  it('online: loads the 200 save and backs up the 50 save first', async () => {
    const f = make({ row: { data: toCloudPayload(other), updated_at: 'u1' } })
    await resolveChoice(f.deps, choice, 'online')
    expect(f.replaced).toEqual([other])
    expect(backupSaves(f)).toEqual([played])
    expect(f.updates).toHaveLength(0)
    expect(f.baselines).toEqual([{ updatedAt: 'u1', save: other }])
    expect(lastChoice(f)).toBeNull()
    expect(last(f)).toBe('synced')
    expect(f.remembered).toEqual(['user-a'])
  })

  it('device: uploads the 50 save over the 200 save and backs up the 200 save first', async () => {
    const f = make({ row: { data: toCloudPayload(other), updated_at: 'u1' } })
    await resolveChoice(f.deps, choice, 'device')
    expect(backupSaves(f)).toEqual([other])
    expect(f.updates).toEqual([{ data: toCloudPayload(played), expected: 'u1' }])
    expect(f.replaced).toHaveLength(0)
    expect(f.baselines).toHaveLength(1)
    expect(f.baselines[0].save).toEqual(played)
    expect(last(f)).toBe('synced')
    expect(f.remembered).toEqual(['user-a'])
  })

  it('replaces nothing when the backup cannot be written', async () => {
    const f = make({ row: { data: toCloudPayload(other), updated_at: 'u1' }, failBackup: true })
    await resolveChoice(f.deps, choice, 'online')
    await resolveChoice(f.deps, choice, 'device')
    expect(f.replaced).toHaveLength(0)
    expect(f.updates).toHaveLength(0)
    expect(f.cloud.row?.data).toEqual(toCloudPayload(other))
    expect(last(f)).toBe('error')
    expect(f.choices).not.toContain(null)
  })

  it('backs up and uploads the latest store state, including a payout not yet rendered', async () => {
    const f = make({ row: { data: toCloudPayload(other), updated_at: 'u1' } })
    const paid: SaveData = { ...played, coins: 80 }
    f.store.save = paid // a payout dispatched after the choice was shown
    await resolveChoice(f.deps, choice, 'online')
    expect(backupSaves(f)).toEqual([paid])
    const g = make({ row: { data: toCloudPayload(other), updated_at: 'u1' } })
    g.store.save = paid
    await resolveChoice(g.deps, choice, 'device')
    expect(g.updates[0].data).toEqual(toCloudPayload(paid))
  })

  it('checks again when the online save changed meanwhile, and writes nothing', async () => {
    const f = make({ row: { data: toCloudPayload(other), updated_at: 'u2' } })
    await resolveChoice(f.deps, choice, 'device')
    expect(f.cloud.row?.data).toEqual(toCloudPayload(other))
    expect(last(f)).toBe('conflict')
    expect(f.rechecks.count).toBe(1)
    expect(f.remembered).toHaveLength(0)
  })

  it('keeps the choice and reports offline when the upload cannot reach the server', async () => {
    const f = make({ row: { data: toCloudPayload(other), updated_at: 'u1' }, updateError: { network: true } })
    await resolveChoice(f.deps, choice, 'device')
    expect(last(f)).toBe('offline')
    expect(f.choices).not.toContain(null)
    expect(f.remembered).toHaveLength(0)
  })

  it('discards the result when the user changed during the upload (R12)', async () => {
    let calls = 0
    const f = make({ row: { data: toCloudPayload(other), updated_at: 'u1' }, current: () => ++calls < 1 })
    await resolveChoice(f.deps, choice, 'device')
    expect(f.statuses).toHaveLength(0)
    expect(f.remembered).toHaveLength(0)
  })

  it('a conflict question ignores the owner-only answer: nothing is written or backed up', async () => {
    const f = make({ row: { data: toCloudPayload(other), updated_at: 'u1' } })
    await resolveChoice(f.deps, choice, 'fresh')
    expect(f.replaced).toHaveLength(0)
    expect(f.updates).toHaveLength(0)
    expect(f.inserted).toHaveLength(0)
    expect(f.backups.size).toBe(0)
  })

  it('numbers a second backup after the first, so no earlier backup is overwritten', async () => {
    const f = make({ row: { data: toCloudPayload(other), updated_at: 'u1' } })
    await resolveChoice(f.deps, choice, 'online')
    f.store.save = { ...played, coins: 70 }
    await resolveChoice(f.deps, choice, 'online')
    expect(f.backups.size).toBe(2)
    expect(f.backups.has(`${BACKUP_KEY}1`)).toBe(true)
    expect(f.backups.has(`${BACKUP_KEY}2`)).toBe(true)
  })

  it('owner choice: use this device uploads it', async () => {
    const f = make({ row: null, lastUserId: 'user-b' })
    await resolveChoice(f.deps, { kind: 'owner' }, 'device')
    expect(f.inserted[0].data).toEqual(toCloudPayload(played))
    expect(f.backups.size).toBe(0)
    expect(last(f)).toBe('synced')
    expect(f.remembered).toEqual(['user-a'])
  })

  it('owner choice: start fresh backs up this device and uploads a new game', async () => {
    const f = make({ row: null, lastUserId: 'user-b' })
    await resolveChoice(f.deps, { kind: 'owner' }, 'fresh')
    expect(backupSaves(f)).toEqual([played])
    expect(f.replaced).toEqual([defaultSave()])
    expect(f.inserted[0].data).toEqual(toCloudPayload(defaultSave()))
    expect(last(f)).toBe('synced')
  })

  it('owner choice: start fresh replaces nothing when the backup fails', async () => {
    const f = make({ row: null, failBackup: true })
    await resolveChoice(f.deps, { kind: 'owner' }, 'fresh')
    expect(f.replaced).toHaveLength(0)
    expect(f.inserted).toHaveLength(0)
    expect(last(f)).toBe('error')
  })

  it('property: no choice loses both saves', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 0, max: 1000 }),
        fc.integer({ min: 0, max: 1000 }),
        fc.option(fc.integer({ min: 0, max: 1000 }), { nil: undefined }),
        fc.constantFrom('device' as const, 'online' as const),
        fc.boolean(),
        async (deviceCoins, onlineCoins, payoutCoins, pick, failBackup) => {
          const device: SaveData = { ...defaultSave(), coins: deviceCoins }
          const online: SaveData = { ...defaultSave(), coins: onlineCoins }
          const f = make({ local: device, row: { data: toCloudPayload(online), updated_at: 'u1' }, failBackup })
          const latest: SaveData = payoutCoins === undefined ? device : { ...defaultSave(), coins: payoutCoins }
          f.store.save = latest
          await resolveChoice(f.deps, { kind: 'conflict', online, updatedAt: 'u1', otherAccount: false }, pick)
          const kept = [f.store.save, ...(f.cloud.row ? [parseSave(JSON.stringify(f.cloud.row.data))] : []), ...backupSaves(f)]
          // Each save must still exist somewhere: on the device, online or in a backup.
          expect(kept.some((s) => savesEqual(s, latest))).toBe(true)
          expect(kept.some((s) => savesEqual(s, online))).toBe(true)
        },
      ),
    )
  })
})

describe('uploadChange', () => {
  function makeUpload(f: Fake, base: { updatedAt: string; save: SaveData } | null) {
    const baselines: { updatedAt: string; save: SaveData }[] = []
    const statuses: SyncStatus[] = []
    let rechecks = 0
    const deps: UploadDeps = {
      userId: 'user-a',
      saves: f.deps.saves,
      getLocal: f.deps.getLocal,
      baseline: () => base,
      isCurrent: f.deps.isCurrent,
      setStatus: (s) => statuses.push(s),
      setBaseline: (updatedAt, save) => baselines.push({ updatedAt, save }),
      recheck: () => { rechecks++ },
    }
    return { deps, baselines, statuses, rechecks: () => rechecks }
  }

  it('does nothing when the save equals what was last uploaded', async () => {
    const f = make({ row: row(played) })
    const u = makeUpload(f, { updatedAt: '2026-12-03T00:00:00Z', save: played })
    await uploadChange(u.deps)
    expect(f.updates).toHaveLength(0)
    expect(u.statuses).toHaveLength(0)
  })

  it('does nothing without a baseline (no write before the player chose)', async () => {
    const f = make({ row: row(other) })
    await uploadChange(makeUpload(f, null).deps)
    expect(f.updates).toHaveLength(0)
  })

  it('uploads a change with the last updated_at and keeps the new one', async () => {
    const f = make({ row: row(played) })
    f.store.save = { ...played, coins: 60 }
    const u = makeUpload(f, { updatedAt: '2026-12-03T00:00:00Z', save: played })
    await uploadChange(u.deps)
    expect(f.updates).toEqual([{ data: toCloudPayload({ ...played, coins: 60 }), expected: '2026-12-03T00:00:00Z' }])
    expect(u.baselines).toEqual([{ updatedAt: 'updated-1', save: { ...played, coins: 60 } }])
    expect(u.statuses).toEqual(['synced'])
  })

  it('reports conflict and checks again when another device saved first', async () => {
    const f = make({ row: { data: toCloudPayload(other), updated_at: 'newer' } })
    f.store.save = { ...played, coins: 60 }
    const u = makeUpload(f, { updatedAt: 'old', save: played })
    await uploadChange(u.deps)
    expect(f.cloud.row?.data).toEqual(toCloudPayload(other))
    expect(u.statuses).toEqual(['conflict'])
    expect(u.rechecks()).toBe(1)
  })

  it('reports offline and error without changing the baseline', async () => {
    for (const [err, status] of [[{ network: true }, 'offline'], [{ code: '500' }, 'error']] as const) {
      const f = make({ row: row(played), updateError: err })
      f.store.save = { ...played, coins: 60 }
      const u = makeUpload(f, { updatedAt: '2026-12-03T00:00:00Z', save: played })
      await uploadChange(u.deps)
      expect(u.statuses).toEqual([status])
      expect(u.baselines).toHaveLength(0)
    }
  })

  it('discards the status when the user changed during the upload (R12)', async () => {
    const f = make({ row: row(played), current: () => false })
    f.store.save = { ...played, coins: 60 }
    const u = makeUpload(f, { updatedAt: '2026-12-03T00:00:00Z', save: played })
    await uploadChange(u.deps)
    expect(u.statuses).toHaveLength(0)
  })
})

describe('hasUnsyncedChange (D2)', () => {
  const base = { updatedAt: 'u1', save: played }

  it('is false when the device save equals the last uploaded one', () => {
    expect(hasUnsyncedChange(played, base)).toBe(false)
  })

  it('is true when the device save changed after the last upload', () => {
    expect(hasUnsyncedChange({ ...played, coins: 60 }, base)).toBe(true)
  })

  it('without a baseline, true for played progress and false for an untouched new game', () => {
    expect(hasUnsyncedChange(played, null)).toBe(true)
    expect(hasUnsyncedChange(defaultSave(), null)).toBe(false)
  })
})

describe('runLogout (D2, R16)', () => {
  function makeLogout(opts: { local?: SaveData; signOutOk?: boolean; warned?: boolean; onSignOut?: (store: { save: SaveData }) => void } = {}) {
    const log: string[] = []
    const store = { save: opts.local ?? played }
    const baseline = { updatedAt: 'u1', save: played }
    let remembered: string | null = 'user-a'
    const deps: LogoutDeps = {
      signOut: async () => {
        log.push('signOut')
        opts.onSignOut?.(store)
        return opts.signOutOk ?? true
      },
      stopSync: () => log.push('stopSync'),
      replaceSave: (s) => {
        log.push('replaceSave')
        store.save = s
      },
      forgetUserId: () => {
        log.push('forgetUserId')
        remembered = null
      },
      getLocal: () => store.save,
      baseline: () => baseline,
      warned: opts.warned ?? false,
    }
    return { deps, log, store, remembered: () => remembered }
  }

  it('keep: signs out, leaves the save and the remembered user id alone', async () => {
    const f = makeLogout()
    expect(await runLogout(f.deps, 'keep')).toBe('done')
    expect(f.log).toEqual(['signOut', 'stopSync'])
    expect(f.store.save).toEqual(played)
    expect(f.remembered()).toBe('user-a')
  })

  it('clear: signs out first, stops syncing, then forgets the user and resets to a new game', async () => {
    const f = makeLogout()
    expect(await runLogout(f.deps, 'clear')).toBe('done')
    expect(f.log).toEqual(['signOut', 'stopSync', 'forgetUserId', 'replaceSave'])
    expect(f.store.save).toEqual(defaultSave())
    expect(f.remembered()).toBeNull()
  })

  it('changes nothing when sign-out fails', async () => {
    for (const pick of ['keep', 'clear'] as const) {
      const f = makeLogout({ signOutOk: false })
      expect(await runLogout(f.deps, pick)).toBe('failed')
      expect(f.log).toEqual(['signOut'])
      expect(f.store.save).toEqual(played)
      expect(f.remembered()).toBe('user-a')
    }
  })

  it('clear: a payout after the question opened re-asks with the warning and signs nothing out', async () => {
    const f = makeLogout({ local: { ...played, coins: 80 }, warned: false })
    expect(await runLogout(f.deps, 'clear')).toBe('warn')
    expect(f.log).toEqual([])
    expect(f.store.save.coins).toBe(80)
    expect(f.remembered()).toBe('user-a')
  })

  it('clear: a player who was warned can still clear unsynced progress', async () => {
    const f = makeLogout({ local: { ...played, coins: 80 }, warned: true })
    expect(await runLogout(f.deps, 'clear')).toBe('done')
    expect(f.store.save).toEqual(defaultSave())
  })

  it('clear: a payout that lands during sign-out is kept, not wiped', async () => {
    const f = makeLogout({ onSignOut: (st) => { st.save = { ...played, coins: 99 } } })
    expect(await runLogout(f.deps, 'clear')).toBe('done')
    expect(f.log).toEqual(['signOut', 'stopSync'])
    expect(f.store.save.coins).toBe(99)
    expect(f.remembered()).toBe('user-a')
  })

  it('keep never warns, even with unsynced progress', async () => {
    const f = makeLogout({ local: { ...played, coins: 80 } })
    expect(await runLogout(f.deps, 'keep')).toBe('done')
  })

  describe('device storage (hook wiring, fake window.localStorage)', () => {
    const damaged = 'studySlime.save.damaged.1'
    const backup = `${BACKUP_KEY}1`

    async function logoutWith(pick: 'keep' | 'clear') {
      const items = new Map<string, string>([
        ['studySlime.cloudUser', 'user-a'],
        ['studySlime.save', 'x'],
        [damaged, 'broken'],
        [backup, 'old'],
      ])
      const removed: string[] = []
      vi.stubGlobal('window', {
        localStorage: {
          getItem: (k: string) => items.get(k) ?? null,
          setItem: (k: string, v: string) => void items.set(k, v),
          removeItem: (k: string) => {
            removed.push(k)
            items.delete(k)
          },
        },
      })
      try {
        const dispatched: unknown[] = []
        const fresh = defaultSave()
        const store = { game: fresh, dispatch: (a: unknown) => dispatched.push(a), getLatest: () => fresh } as unknown as GameStore // test stub of the store
        let out: ReturnType<typeof useCloud> | undefined
        const C = () => {
          out = useCloud(store, {
            config: { url: 'https://x.supabase.co', publishableKey: 'k' },
            userId: 'user-a',
            saves: null,
            signOut: async () => true,
          })
          return null
        }
        renderToStaticMarkup(createElement(C))
        out!.finishLogout(pick)
        await new Promise((r) => setTimeout(r, 0))
        return { items, removed, dispatched }
      } finally {
        vi.unstubAllGlobals()
      }
    }

    it('clear removes only the remembered user id; damaged and backup copies stay', async () => {
      const r = await logoutWith('clear')
      expect(r.removed).toEqual(['studySlime.cloudUser'])
      expect(r.items.get(damaged)).toBe('broken')
      expect(r.items.get(backup)).toBe('old')
      expect(r.items.has('studySlime.cloudUser')).toBe(false)
      expect(r.dispatched).toEqual([{ type: 'replaceSave', save: defaultSave() }])
    })

    it('keep removes nothing from storage and replaces nothing', async () => {
      const r = await logoutWith('keep')
      expect(r.removed).toEqual([])
      expect(r.items.get('studySlime.cloudUser')).toBe('user-a')
      expect(r.items.get(damaged)).toBe('broken')
      expect(r.items.get(backup)).toBe('old')
      expect(r.dispatched).toEqual([])
    })
  })

  it('user B signing in after user A is asked, because A is still remembered after keep (R16)', async () => {
    const f = makeLogout()
    await runLogout(f.deps, 'keep')
    const g = make({ row: null, lastUserId: f.remembered() })
    g.deps.userId = 'user-b'
    await runCloudStep(g.deps)
    expect(last(g)).toBe('ask-owner')
    expect(g.inserted).toHaveLength(0)
  })

  it('user B signing in after clear gets a plain first upload of the new game (R16)', async () => {
    const f = makeLogout()
    await runLogout(f.deps, 'clear')
    const g = make({ row: null, local: f.store.save, lastUserId: f.remembered() })
    g.deps.userId = 'user-b'
    await runCloudStep(g.deps)
    expect(g.inserted).toHaveLength(1)
    expect(g.inserted[0].data).toEqual(toCloudPayload(defaultSave()))
  })
})

describe('runDeleteCloud (R17)', () => {
  function makeDelete(opts: { deleteError?: SavesError | null; throwOnDelete?: boolean; signOutOk?: boolean; current?: () => boolean } = {}) {
    const log: string[] = []
    const deps: DeleteDeps = {
      userId: 'user-a',
      saves: {
        deleteRow: async (id) => {
          log.push(`delete:${id}`)
          if (opts.throwOnDelete) throw new Error('down')
          return { error: opts.deleteError ?? null }
        },
      },
      signOut: async () => {
        log.push('signOut')
        return opts.signOutOk ?? true
      },
      stopSync: () => log.push('stopSync'),
      isCurrent: opts.current ?? (() => true),
    }
    return { deps, log }
  }

  it('deletes the row, stops uploads, then signs out, in that order', async () => {
    const f = makeDelete()
    expect(await runDeleteCloud(f.deps)).toBe('done')
    expect(f.log).toEqual(['delete:user-a', 'stopSync', 'signOut'])
  })

  it('does not sign out or stop uploads when the delete fails', async () => {
    const f = makeDelete({ deleteError: { code: '42501' } })
    expect(await runDeleteCloud(f.deps)).toBe('error')
    expect(f.log).toEqual(['delete:user-a'])
  })

  it('reports offline for a network failure and stays signed in', async () => {
    const f = makeDelete({ deleteError: { network: true } })
    expect(await runDeleteCloud(f.deps)).toBe('offline')
    expect(f.log).not.toContain('signOut')
  })

  it('stays signed in when the delete throws', async () => {
    const f = makeDelete({ throwOnDelete: true })
    expect(await runDeleteCloud(f.deps)).toBe('offline')
    expect(f.log).not.toContain('signOut')
  })

  it('says so when the row is gone but sign-out failed, and uploads are already stopped', async () => {
    const f = makeDelete({ signOutOk: false })
    expect(await runDeleteCloud(f.deps)).toBe('signout-failed')
    expect(f.log).toEqual(['delete:user-a', 'stopSync', 'signOut'])
  })

  it('does not sign out a different user when the answer arrives late', async () => {
    const f = makeDelete({ current: () => false })
    expect(await runDeleteCloud(f.deps)).toBe('stale')
    expect(f.log).toEqual(['delete:user-a'])
  })

  it('never inserts or updates', async () => {
    const f = makeDelete()
    const extra: string[] = []
    const saves = { ...f.deps.saves, insertRow: async () => { extra.push('insert'); return { error: null } }, updateRow: async () => { extra.push('update'); return { rows: [], error: null } } }
    await runDeleteCloud({ ...f.deps, saves })
    expect(extra).toEqual([])
  })

  it('has a confirmation message that starts with a verb on every button', () => {
    const html = renderToStaticMarkup(
      createElement(AccountPanel, {
        status: 'synced', online: true, signedIn: true, email: 'a@b.c', message: null,
        onSignIn: () => {}, onSignOut: () => {}, deleteAsk: true, onDelete: () => {}, onCancelDelete: () => {},
      }),
    )
    expect(html).toContain('Delete my cloud save')
    expect(html).toContain('Keep my cloud save')
    expect(html).toContain('stays on this device')
  })

  it('offers the delete button only when deletion is available', () => {
    const base = { status: 'synced' as const, online: true, signedIn: true, email: null, message: null, onSignIn: () => {}, onSignOut: () => {} }
    expect(renderToStaticMarkup(createElement(AccountPanel, base))).not.toContain('Delete')
    const html = renderToStaticMarkup(createElement(AccountPanel, { ...base, onRequestDelete: () => {} }))
    expect(html).toContain('Delete my cloud save')
  })
})
