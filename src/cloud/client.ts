import type { SaveData } from '../core/save'
import type { CloudConfig } from './config'
import type {
  SavesClient,
  SavesDeleteClient,
  SavesError,
  SavesInsert,
  SavesRow,
  SavesUpdateClient,
} from './saves'

/** What the wrapper needs from a Supabase query result. */
interface QueryResult<T> {
  data: T | null
  error: { code?: string; message?: string } | null
  status?: number
}

/**
 * The slice of the Supabase client used here, written structurally so tests can pass a fake
 * and this file only needs the package at run time (through a dynamic import).
 */
export interface SupabaseLike {
  from(table: string): {
    select(columns: string): {
      eq(
        column: string,
        value: string,
      ): {
        maybeSingle(): PromiseLike<QueryResult<SavesRow>>
      }
    }
    insert(row: SavesInsert): PromiseLike<QueryResult<unknown>>
    update(values: { data: SaveData; version: number }): {
      eq(
        column: string,
        value: string,
      ): {
        eq(
          column: string,
          value: string,
        ): {
          select(columns: string): PromiseLike<QueryResult<{ updated_at: string }[]>>
        }
      }
    }
    delete(): {
      eq(column: string, value: string): PromiseLike<QueryResult<unknown>>
    }
  }
}

export type SupabaseClientLike = SupabaseLike

export interface CloudClient {
  /** The raw client, for auth.ts. */
  supabase: SupabaseClientLike
  saves: SavesClient & SavesUpdateClient & SavesDeleteClient
}

const TABLE = 'saves'

/** A status of 0 means fetch failed before any HTTP response arrived. */
function toError(
  error: { code?: string; message?: string },
  status: number | undefined,
): SavesError {
  return { code: error.code, message: error.message, network: status === 0 }
}

function thrownError(e: unknown): SavesError {
  return { message: e instanceof Error ? e.message : undefined, network: true }
}

/** Wraps a Supabase client to the shapes saves.ts expects. Never throws. */
export function wrapSupabase(supabase: SupabaseLike): SavesClient & SavesUpdateClient & SavesDeleteClient {
  return {
    async deleteRow(userId) {
      try {
        const res = await supabase.from(TABLE).delete().eq('user_id', userId)
        return { error: res.error ? toError(res.error, res.status) : null }
      } catch (e) {
        return { error: thrownError(e) }
      }
    },
    async selectRow(userId) {
      try {
        const res = await supabase.from(TABLE).select('data, updated_at').eq('user_id', userId).maybeSingle()
        if (res.error) return { row: null, error: toError(res.error, res.status) }
        return { row: res.data ?? null, error: null }
      } catch (e) {
        return { row: null, error: thrownError(e) }
      }
    },
    async insertRow(row) {
      try {
        const res = await supabase.from(TABLE).insert(row)
        return { error: res.error ? toError(res.error, res.status) : null }
      } catch (e) {
        return { error: thrownError(e) }
      }
    },
    async updateRow(userId, data, version, expectedUpdatedAt) {
      try {
        const res = await supabase
          .from(TABLE)
          .update({ data, version })
          .eq('user_id', userId)
          .eq('updated_at', expectedUpdatedAt)
          .select('updated_at')
        if (res.error) return { rows: [], error: toError(res.error, res.status) }
        // updated_at is passed on exactly as received, never through Date.
        return { rows: res.data ?? [], error: null }
      } catch (e) {
        return { rows: [], error: thrownError(e) }
      }
    },
  }
}

type Importer = () => Promise<{
  createClient: (url: string, key: string) => unknown
}>

const defaultImporter: Importer = () => import('@supabase/supabase-js')

/**
 * Loads the Supabase package only when there is a config, so guests never download it.
 * Returns null for a null config or when the package fails to load.
 */
export async function loadClient(
  config: CloudConfig | null,
  importer: Importer = defaultImporter,
): Promise<CloudClient | null> {
  if (!config) return null
  try {
    const { createClient } = await importer()
    // The package's client type is far larger than SupabaseLike; the cast keeps the wrapper small.
    const supabase = createClient(config.url, config.publishableKey) as SupabaseLike
    return { supabase, saves: wrapSupabase(supabase) }
  } catch {
    return null
  }
}
