import { describe, expect, it } from 'vitest'
import { defaultSave } from '../core/save'
import { toCloudPayload } from '../core/cloudSave'
import { deleteSave, insertSave, pullSave, updateSave } from './saves'
import type { SavesClient, SavesDeleteClient, SavesInsert, SavesUpdateClient } from './saves'

describe('deleteSave', () => {
  it('deletes by user id and returns ok', async () => {
    const calls: string[] = []
    const c: SavesDeleteClient = { deleteRow: async (id) => { calls.push(id); return { error: null } } }
    expect(await deleteSave(c, 'u1')).toEqual({ kind: 'ok' })
    expect(calls).toEqual(['u1'])
  })

  it('returns offline for a network error or a throw', async () => {
    const a: SavesDeleteClient = { deleteRow: async () => ({ error: { network: true } }) }
    const b: SavesDeleteClient = { deleteRow: async () => { throw new Error('down') } }
    expect(await deleteSave(a, 'u1')).toEqual({ kind: 'offline' })
    expect(await deleteSave(b, 'u1')).toEqual({ kind: 'offline' })
  })

  it('returns error for a server error', async () => {
    const c: SavesDeleteClient = { deleteRow: async () => ({ error: { code: '42501' } }) }
    expect(await deleteSave(c, 'u1')).toEqual({ kind: 'error' })
  })
})

describe('deleteSave edge cases', () => {
  it('returns error for an error object with no code', async () => {
    const c: SavesDeleteClient = { deleteRow: async () => ({ error: {} }) }
    expect(await deleteSave(c, 'u1')).toEqual({ kind: 'error' })
  })

  it('treats a delete that touched no row as ok (no error reported)', async () => {
    const c: SavesDeleteClient = { deleteRow: async () => ({ error: null }) }
    expect(await deleteSave(c, 'gone')).toEqual({ kind: 'ok' })
  })

  it('returns offline when the client rejects with a non-Error value', async () => {
    const c: SavesDeleteClient = { deleteRow: () => Promise.reject('down') }
    expect(await deleteSave(c, 'u1')).toEqual({ kind: 'offline' })
  })

  it('calls the client once and passes the id unchanged', async () => {
    const seen: string[] = []
    const c: SavesDeleteClient = { deleteRow: async (id) => { seen.push(id); return { error: null } } }
    await deleteSave(c, '')
    expect(seen).toEqual([''])
  })
})

const fake = (over: Partial<SavesClient>): SavesClient => ({
  selectRow: async () => ({ row: null, error: null }),
  insertRow: async () => ({ error: null }),
  ...over,
})

const fakeUpdate = (over: Partial<SavesUpdateClient>): SavesUpdateClient => ({
  updateRow: async () => ({ rows: [], error: null }),
  ...over,
})

describe('updateSave', () => {
  it('updates when updated_at matches and returns the new updatedAt', async () => {
    const calls: unknown[][] = []
    const c = fakeUpdate({
      updateRow: async (...args) => { calls.push(args); return { rows: [{ updated_at: 't2' }], error: null } },
    })
    const save = { ...defaultSave(), coins: 9 }
    expect(await updateSave(c, 'u1', save, 't1')).toEqual({ kind: 'ok', updatedAt: 't2' })
    expect(calls).toEqual([['u1', toCloudPayload(save), save.version, 't1']])
  })

  it('returns conflict when no row matches the old updated_at', async () => {
    expect(await updateSave(fakeUpdate({}), 'u1', defaultSave(), 't1')).toEqual({ kind: 'conflict' })
  })

  it('returns offline for a network error or a throw', async () => {
    const a = fakeUpdate({ updateRow: async () => ({ rows: [], error: { network: true } }) })
    const b = fakeUpdate({ updateRow: async () => { throw new Error('down') } })
    expect(await updateSave(a, 'u1', defaultSave(), 't1')).toEqual({ kind: 'offline' })
    expect(await updateSave(b, 'u1', defaultSave(), 't1')).toEqual({ kind: 'offline' })
  })

  it('returns error for a server error', async () => {
    const c = fakeUpdate({ updateRow: async () => ({ rows: [], error: { code: '42501' } }) })
    expect(await updateSave(c, 'u1', defaultSave(), 't1')).toEqual({ kind: 'error' })
  })
})

describe('updateSave edge cases', () => {
  it('sends only SaveData keys, dropping extras', async () => {
    let sent: Record<string, unknown> = {}
    const c = fakeUpdate({
      updateRow: async (_u, data) => { sent = data as unknown as Record<string, unknown>; return { rows: [{ updated_at: 't2' }], error: null } },
    })
    const save = { ...defaultSave(), extra: 'x' } as ReturnType<typeof defaultSave>
    await updateSave(c, 'u1', save, 't1')
    expect(Object.keys(sent).sort()).toEqual(Object.keys(defaultSave()).sort())
  })

  it('returns conflict when the returned row has no string updated_at', async () => {
    const c = fakeUpdate({ updateRow: async () => ({ rows: [{ updated_at: 5 as unknown as string }], error: null }) })
    expect(await updateSave(c, 'u1', defaultSave(), 't1')).toEqual({ kind: 'conflict' })
  })

  it('prefers the error over returned rows', async () => {
    const c = fakeUpdate({ updateRow: async () => ({ rows: [{ updated_at: 't2' }], error: { code: '500' } }) })
    expect(await updateSave(c, 'u1', defaultSave(), 't1')).toEqual({ kind: 'error' })
  })

  it('returns error for an error with no code', async () => {
    const c = fakeUpdate({ updateRow: async () => ({ rows: [], error: {} }) })
    expect(await updateSave(c, 'u1', defaultSave(), 't1')).toEqual({ kind: 'error' })
  })

  it('uses the first row when several are returned', async () => {
    const c = fakeUpdate({ updateRow: async () => ({ rows: [{ updated_at: 'a' }, { updated_at: 'b' }], error: null }) })
    expect(await updateSave(c, 'u1', defaultSave(), 't1')).toEqual({ kind: 'ok', updatedAt: 'a' })
  })
})

describe('pullSave', () => {
  it('returns none when there is no row', async () => {
    expect(await pullSave(fake({}), 'u1')).toEqual({ kind: 'none' })
  })

  it('returns ok with a validated save and updatedAt', async () => {
    const save = { ...defaultSave(), coins: 7 }
    const c = fake({ selectRow: async () => ({ row: { data: save, updated_at: 't1' }, error: null }) })
    expect(await pullSave(c, 'u1')).toEqual({ kind: 'ok', save, updatedAt: 't1' })
  })

  it('returns invalid for data that fails validation', async () => {
    const c = fake({ selectRow: async () => ({ row: { data: { coins: -5 }, updated_at: 't1' }, error: null }) })
    expect(await pullSave(c, 'u1')).toEqual({ kind: 'invalid' })
  })

  it('returns offline for a network error', async () => {
    const c = fake({ selectRow: async () => ({ row: null, error: { network: true } }) })
    expect(await pullSave(c, 'u1')).toEqual({ kind: 'offline' })
  })

  it('returns offline when the client throws', async () => {
    const c = fake({ selectRow: async () => { throw new TypeError('Failed to fetch') } })
    expect(await pullSave(c, 'u1')).toEqual({ kind: 'offline' })
  })

  it('returns error for a server error', async () => {
    const c = fake({ selectRow: async () => ({ row: null, error: { code: '500', message: 'boom' } }) })
    expect(await pullSave(c, 'u1')).toEqual({ kind: 'error' })
  })
})

describe('pullSave edge cases', () => {
  it('returns invalid when updated_at is not a string', async () => {
    const c = fake({ selectRow: async () => ({ row: { data: defaultSave(), updated_at: 5 as unknown as string }, error: null }) })
    expect(await pullSave(c, 'u1')).toEqual({ kind: 'invalid' })
  })

  it.each([null, undefined, 'text', 42, [], {}])('returns invalid for data %j', async (data) => {
    const c = fake({ selectRow: async () => ({ row: { data, updated_at: 't' }, error: null }) })
    expect(await pullSave(c, 'u1')).toEqual({ kind: 'invalid' })
  })

  it('returns invalid for data above 64 KB', async () => {
    const big = { ...defaultSave(), ownedItems: Array.from({ length: 10000 }, (_, i) => `item-${i}`) }
    const c = fake({ selectRow: async () => ({ row: { data: big, updated_at: 't' }, error: null }) })
    expect(await pullSave(c, 'u1')).toEqual({ kind: 'invalid' })
  })

  it('passes the user id to the client', async () => {
    let seen = ''
    const c = fake({ selectRow: async (id) => { seen = id; return { row: null, error: null } } })
    await pullSave(c, 'user-xyz')
    expect(seen).toBe('user-xyz')
  })

  it('prefers the error over a row when both are present', async () => {
    const c = fake({ selectRow: async () => ({ row: { data: defaultSave(), updated_at: 't' }, error: { code: '500' } }) })
    expect(await pullSave(c, 'u1')).toEqual({ kind: 'error' })
  })
})

describe('insertSave edge cases', () => {
  it('treats a network error with a unique code as exists only by code', async () => {
    const c = fake({ insertRow: async () => ({ error: { network: true } }) })
    expect(await insertSave(c, 'u1', defaultSave())).toEqual({ kind: 'offline' })
  })

  it('returns error for an error with no code', async () => {
    const c = fake({ insertRow: async () => ({ error: {} }) })
    expect(await insertSave(c, 'u1', defaultSave())).toEqual({ kind: 'error' })
  })
})

describe('insertSave', () => {
  it('sends the toCloudPayload of the save with the user id and version', async () => {
    let sent = null as SavesInsert | null
    const c = fake({ insertRow: async (r) => { sent = r; return { error: null } } })
    const save = { ...defaultSave(), coins: 3, exp: 10 }
    expect(await insertSave(c, 'u1', save)).toEqual({ kind: 'ok' })
    expect(sent).toEqual({ user_id: 'u1', data: toCloudPayload(save), version: save.version })
  })

  it('drops extra keys from the save', async () => {
    let sent = null as SavesInsert | null
    const c = fake({ insertRow: async (r) => { sent = r; return { error: null } } })
    const save = { ...defaultSave(), extra: 'x' } as ReturnType<typeof defaultSave>
    await insertSave(c, 'u1', save)
    expect(Object.keys(sent!.data).sort()).toEqual(Object.keys(defaultSave()).sort())
  })

  it('returns exists on a unique violation', async () => {
    const c = fake({ insertRow: async () => ({ error: { code: '23505' } }) })
    expect(await insertSave(c, 'u1', defaultSave())).toEqual({ kind: 'exists' })
  })

  it('returns offline for a network error or a throw', async () => {
    const a = fake({ insertRow: async () => ({ error: { network: true } }) })
    const b = fake({ insertRow: async () => { throw new Error('down') } })
    expect(await insertSave(a, 'u1', defaultSave())).toEqual({ kind: 'offline' })
    expect(await insertSave(b, 'u1', defaultSave())).toEqual({ kind: 'offline' })
  })

  it('returns error for a server error', async () => {
    const c = fake({ insertRow: async () => ({ error: { code: '42501', message: 'denied' } }) })
    expect(await insertSave(c, 'u1', defaultSave())).toEqual({ kind: 'error' })
  })
})
