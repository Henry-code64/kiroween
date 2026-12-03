-- Cloud save: one row per signed-in player. Owner reviews and applies this file.

create table public.saves (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null
    constraint saves_data_object check (jsonb_typeof(data) = 'object')
    constraint saves_data_size check (octet_length(data::text) <= 65536),
  version integer not null,
  updated_at timestamptz not null default now()
);

alter table public.saves enable row level security;

-- Anonymous visitors get nothing. Signed-in players get no delete (a later migration adds it).
revoke all on public.saves from anon;
-- Supabase may grant extra rights (such as truncate) by default, so start from none.
revoke all on public.saves from authenticated;
grant select, insert, update on public.saves to authenticated;

create policy "saves_select_own" on public.saves
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "saves_insert_own" on public.saves
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "saves_update_own" on public.saves
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- updated_at is set by the database, so clients cannot choose it.
create function public.saves_set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger saves_set_updated_at
  before insert or update on public.saves
  for each row execute function public.saves_set_updated_at();
