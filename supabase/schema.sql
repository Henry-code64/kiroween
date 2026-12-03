-- Run once in the Supabase SQL Editor.
create table public.saves (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  data jsonb not null check (pg_column_size(data) < 100000),
  updated_at timestamptz not null default now()
);

alter table public.saves enable row level security;

create policy "own save only" on public.saves
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, insert, update on public.saves to authenticated;
