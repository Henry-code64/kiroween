import { describe, expect, it, vi } from 'vitest'
import { defaultSave } from '../core/save'
import { loadClient, wrapSupabase, type SupabaseLike } from './client'

type Result = { data: unknown; error: { code?: string; message?: string } | null; status?: number }

/** Fake Supabase client. Records the filters used and resolves to `result` (or rejects). */
function fake(result: Result | Error) {
  const calls: { eq: [string, string][]; update?: unknown; select?: string } = { eq: [] }
  const settle = () => (result instanceof Error ? Promise.reject(result) : Promise.resolve(result))
  const chain = {
    eq(col: string, val: string) {
      calls.eq.push([col, val])
      return chain
    },
    maybeSingle: settle,
    select(cols: string) {
      calls.select = cols
      return chain.maybeSingleOrThen
    },
    get maybeSingleOrThen() {
      return { maybeSingle: settle, then: (f: never, r: never) => settle().then(f, r) }
    },
  }
  const client = {
    from: () => ({
      select: () => chain,
      insert: settle,
      update: (v: unknown) => {
        calls.update = v
        return chain
      },
      delete: () => ({
        eq(col: string, val: string) {
          calls.eq.push([col, val])
          return settle()
        },
      }),
    }),
  }
  return { client: client as unknown as SupabaseLike, calls }
}

describe('loadClient', () => {
  it('does not import the package for a null config', async () => {
    const importer = vi.fn()
    expect(await loadClient(null, importer)).toBeNull()
    expect(importer).not.toHaveBeenCalled()
  })

  it('creates one client from the config', async () => {
    const createClient = vi.fn(() => fake({ data: null, error: null }).client)
    const out = await loadClient(
      { url: 'https://x.supabase.co', publishableKey: 'pk' },
      async () => ({ createClient }),
    )
    expect(createClient).toHaveBeenCalledWith('https://x.supabase.co', 'pk')
    expect(out?.saves).toBeDefined()
  })

  it('returns null when the package fails to load', async () => {
    const out = await loadClient({ url: 'https://x.supabase.co', publishableKey: 'pk' }, async () => {
      throw new Error('chunk failed')
    })
    expect(out).toBeNull()
  })
})

describe('wrapSupabase', () => {
  it('marks a fetch that never reached the server as network', async () => {
    const { client } = fake({ data: null, error: { message: 'TypeError: Failed to fetch' }, status: 0 })
    const res = await wrapSupabase(client).selectRow('u1')
    expect(res.error?.network).toBe(true)
  })

  it('marks a thrown request as network', async () => {
    const { client } = fake(new TypeError('Failed to fetch'))
    expect((await wrapSupabase(client).insertRow({ user_id: 'u1', data: defaultSave(), version: 1 })).error?.network).toBe(
      true,
    )
  })

  it('keeps the code of a server error and does not call it network', async () => {
    const { client } = fake({ data: null, error: { code: '23505', message: 'dup' }, status: 409 })
    const res = await wrapSupabase(client).insertRow({ user_id: 'u1', data: defaultSave(), version: 1 })
    expect(res.error).toEqual({ code: '23505', message: 'dup', network: false })
  })

  it('returns the selected row', async () => {
    const row = { data: { a: 1 }, updated_at: '2026-12-03T01:02:03.123456+00:00' }
    const { client } = fake({ data: row, error: null, status: 200 })
    expect(await wrapSupabase(client).selectRow('u1')).toEqual({ row, error: null })
  })

  it('updates with user_id and updated_at filters and returns the changed rows', async () => {
    const stamp = '2026-12-03T01:02:03.123456+00:00'
    const { client, calls } = fake({ data: [{ updated_at: stamp }], error: null, status: 200 })
    const res = await wrapSupabase(client).updateRow('u1', defaultSave(), 4, 'old-stamp')
    expect(calls.eq).toEqual([
      ['user_id', 'u1'],
      ['updated_at', 'old-stamp'],
    ])
    expect(calls.select).toBe('updated_at')
    expect(res).toEqual({ rows: [{ updated_at: stamp }], error: null })
  })

  it('returns no rows when nothing matches', async () => {
    const { client } = fake({ data: [], error: null, status: 200 })
    expect(await wrapSupabase(client).updateRow('u1', defaultSave(), 4, 'old')).toEqual({ rows: [], error: null })
  })

  it('passes updated_at on as the exact text, with its trailing digits', async () => {
    const stamp = '2026-12-03T01:02:03.100000+00:00'
    const { client } = fake({ data: [{ updated_at: stamp }], error: null, status: 200 })
    const res = await wrapSupabase(client).updateRow('u1', defaultSave(), 4, 'old')
    expect(res.rows[0].updated_at).toBe(stamp)
  })

  it('deletes with a user_id filter', async () => {
    const { client, calls } = fake({ data: null, error: null, status: 204 })
    expect(await wrapSupabase(client).deleteRow('u1')).toEqual({ error: null })
    expect(calls.eq).toEqual([['user_id', 'u1']])
  })

  it('marks a delete that never reached the server as network', async () => {
    const { client } = fake({ data: null, error: { message: 'Failed to fetch' }, status: 0 })
    expect((await wrapSupabase(client).deleteRow('u1')).error?.network).toBe(true)
  })

  it('marks a thrown delete as network', async () => {
    const { client } = fake(new TypeError('Failed to fetch'))
    expect((await wrapSupabase(client).deleteRow('u1')).error?.network).toBe(true)
  })

  it('keeps the code of a delete server error without network', async () => {
    const { client } = fake({ data: null, error: { code: '42501', message: 'denied' }, status: 403 })
    expect((await wrapSupabase(client).deleteRow('u1')).error).toEqual({
      code: '42501',
      message: 'denied',
      network: false,
    })
  })

  it('reports an update server error without network', async () => {
    const { client } = fake({ data: null, error: { code: '42501', message: 'denied' }, status: 403 })
    const res = await wrapSupabase(client).updateRow('u1', defaultSave(), 4, 'old')
    expect(res.error?.network).toBe(false)
    expect(res.rows).toEqual([])
  })
})
