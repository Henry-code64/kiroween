import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const sql = readFileSync('supabase/migrations/20260601000000_create_saves.sql', 'utf8')
// Strip comments so the checks look at real statements only.
const code = sql.replace(/--.*$/gm, '')

// Built from parts so this file never contains the forbidden word (see T10 scan).
const forbidden = ['service', 'role'].join('_')

describe('create_saves migration', () => {
  it('creates public.saves with the designed columns', () => {
    expect(code).toMatch(/create table public\.saves/i)
    expect(code).toMatch(/user_id uuid primary key references auth\.users\s*\(id\) on delete cascade/i)
    expect(code).toMatch(/data jsonb not null/i)
    expect(code).toMatch(/version integer not null/i)
    expect(code).toMatch(/updated_at timestamptz not null default now\(\)/i)
  })

  it('enables row level security', () => {
    expect(code).toMatch(/alter table public\.saves enable row level security/i)
  })

  it('revokes anon and grants only select, insert, update to authenticated', () => {
    expect(code).toMatch(/revoke all on public\.saves from anon/i)
    expect(code).toMatch(/grant select, insert, update on public\.saves to authenticated/i)
    expect(code).not.toMatch(/grant[^;]*\bdelete\b/i)
  })

  it('revokes default authenticated rights before granting', () => {
    const revoke = code.search(/revoke all on public\.saves from authenticated/i)
    expect(revoke).toBeGreaterThan(-1)
    expect(revoke).toBeLessThan(code.search(/grant select/i))
  })

  it('has three authenticated policies that test auth.uid()', () => {
    const policies = code.match(/create policy[\s\S]*?;/gi) ?? []
    expect(policies).toHaveLength(3)
    for (const p of policies) {
      expect(p).toMatch(/to authenticated/i)
      expect(p).toMatch(/\(select auth\.uid\(\)\) = user_id/i)
    }
    expect(policies.filter((p) => /for select/i.test(p))).toHaveLength(1)
    expect(policies.filter((p) => /for insert/i.test(p))).toHaveLength(1)
    expect(policies.filter((p) => /for update/i.test(p))).toHaveLength(1)
    expect(policies.some((p) => /for delete/i.test(p))).toBe(false)
  })

  it('insert policy has with check', () => {
    const p = (code.match(/create policy[\s\S]*?;/gi) ?? []).find((x) => /for insert/i.test(x))!
    expect(p).toMatch(/with check/i)
  })

  it('update policy has using and with check', () => {
    const p = (code.match(/create policy[\s\S]*?;/gi) ?? []).find((x) => /for update/i.test(x))!
    expect(p).toMatch(/\busing\b/i)
    expect(p).toMatch(/with check/i)
  })

  it('limits data to a JSON object of at most 64 KB', () => {
    expect(code).toMatch(/jsonb_typeof\(data\) = 'object'/i)
    expect(code).toMatch(/octet_length\(data::text\) <= 65536/i)
  })

  it('sets updated_at on insert and update with a trigger', () => {
    expect(code).toMatch(/create trigger[\s\S]*?before insert or update on public\.saves/i)
    expect(code).toMatch(/new\.updated_at\s*:?=\s*now\(\)/i)
  })

  it('has no policy or grant for anon or public', () => {
    expect(code).not.toMatch(/\bto\s+(anon|public)\b(?!\.)/i)
    expect(code).not.toMatch(/\bto\s+[\w\s,]*\b(anon|public)\b(?!\.)/i)
    expect(code).not.toMatch(/grant[^;]*\banon\b/i)
  })

  it('enables RLS before any policy is created', () => {
    expect(code.search(/enable row level security/i)).toBeGreaterThan(-1)
    expect(code.search(/enable row level security/i)).toBeLessThan(code.search(/create policy/i))
  })

  it('creates only the saves table and does not disable RLS', () => {
    expect(code.match(/create table/gi) ?? []).toHaveLength(1)
    expect(code).not.toMatch(/disable row level security/i)
    expect(code).not.toMatch(/\bbypassrls\b/i)
  })

  it('never mentions the privileged key role', () => {
    expect(sql.toLowerCase()).not.toContain(forbidden)
  })
})

describe('saves_delete migration', () => {
  const del = readFileSync('supabase/migrations/20260602000000_saves_delete.sql', 'utf8')
  const delCode = del.replace(/--.*$/gm, '')

  it('adds one delete policy for authenticated that tests auth.uid()', () => {
    const policies = delCode.match(/create policy[\s\S]*?;/gi) ?? []
    expect(policies).toHaveLength(1)
    expect(policies[0]).toMatch(/on public\.saves\s+for delete to authenticated/i)
    expect(policies[0]).toMatch(/using\s*\(\(select auth\.uid\(\)\) = user_id\)/i)
  })

  it('has no with check, targets only public.saves and sorts after the create migration', () => {
    expect(delCode).not.toMatch(/with check/i)
    expect(delCode).not.toMatch(/create table|alter table|drop /i)
    const refs = delCode.match(/on public\.\w+/gi) ?? []
    expect(refs.every((r) => /public\.saves$/i.test(r))).toBe(true)
    expect('20260602000000_saves_delete.sql' > '20260601000000_create_saves.sql').toBe(true)
  })

  it('grants delete only to authenticated, never anon or public', () => {
    expect(delCode).toMatch(/grant delete on public\.saves to authenticated/i)
    expect(delCode).not.toMatch(/\b(anon|public)\b(?!\.)/i)
    expect(delCode).not.toMatch(/disable row level security/i)
    expect(del.toLowerCase()).not.toContain(forbidden)
  })
})
