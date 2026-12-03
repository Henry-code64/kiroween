import { describe, expect, it } from 'vitest'
import { defaultSave } from '../core/save'
import { toCloudPayload } from '../core/cloudSave'
import { insertSave, pullSave } from './saves'
import type { SavesClient, SavesInsert } from './saves'

const fake = (over: Partial<SavesClient>): SavesClient => ({
  selectRow: async () => ({ row: null, error: null }),
  insertRow: async () => ({ error: null }),
  ...over,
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
