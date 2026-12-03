-- Cloud save: let a signed-in player delete their own save row. Owner reviews and applies this file.
-- Removing the auth account itself and any purge job stay manual steps for the owner.

grant delete on public.saves to authenticated;

create policy "saves_delete_own" on public.saves
  for delete to authenticated
  using ((select auth.uid()) = user_id);
