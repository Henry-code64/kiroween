# Cloud save: tasks

**Replaced on 2026-12-03.** The app now uses email and password sign-in from the `supabase-sign-in` branch (`src/pages/useCloudSave.ts`, `src/pages/Account.tsx`, `supabase/schema.sql`). The code most finished tasks below describe was removed. Only `src/cloud/config.ts` and the save and game store changes remain. Do not run the open tasks and do not apply the old migrations.

Agents: backend (`src/cloud/**`, `supabase/migrations/**`), frontend (`src/**` except `src/styles`, `src/cloud`, `src/assets`), designer (`src/styles/**`, spec `design.md`), tester (`src/**/*.test.ts`, `.kiro/workflow-output/**`).

Every code task ends with `npm test` and `npm run build` passing. Start only after U8 is done.

## Steps for the user (no agent does these)

- U1. Create a Supabase project. Note the project URL and the publishable key. Never copy the service key anywhere in this repo.
- U2. Done: `@supabase/supabase-js` 2.120.0 is pinned in `package.json` and installed in `~/kiroween` and in the `backend`, `frontend`, `designer` and `tester` folders. The `animator` folder still needs `git merge --ff-only kiro-agents` and `npm install`.
- U3. Create a Vercel project from the repo.
- U4. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in Vercel (all environments) and in a local `.env.local`. Confirm `.env.local` is in `.gitignore`.
- U5. After T1 is done, read `supabase/migrations/20260601000000_create_saves.sql` and apply it to the Supabase project.
- U6. Two-account RLS test in the Supabase dashboard or SQL editor: user A cannot select, insert or update user B's row; the anon role gets no rows. Record the result.
- U7. Turn on email magic links in Supabase, check the email sending limits, and add the Vercel and local URLs to the allowed redirect URLs.
- U8. Done: the steering wording is applied and cloud save is in a scope tier.
- U9. Done: the five questions are answered (D1 to D5).
- U10. Check the account panel by hand in a browser: keyboard, focus, offline, sign in, the 50 and 200 coins choice, logout with both answers, a second account on the same device, and delete.
- U12. Decide whether B5b and T11 are ever rewritten for the new sign-in. Until then they stay blocked.

## Ready tasks

Parallel groups: tasks in one wave touch different files and can run at the same time. Start the next wave when the previous one is done.

### Wave A

**T1. Migration for `saves` table** (R8)
- Status: done (run 20261203-011434)
- Agent: backend
- Files: `supabase/migrations/20260601000000_create_saves.sql`, `src/cloud/migration.test.ts`
- Do: write the failing test first, then the migration as described in `design.md` (Database). Do not apply it.
- Check: `npm test` runs `migration.test.ts`, which reads the SQL text and asserts RLS enabled, anon revoked, three `authenticated` policies using `auth.uid()`, update has `using` and `with check`, size check, updated_at trigger, no `service_role`.

**T2. Cloud config reader** (R2, R7)
- Status: done (run 20261203-012713)
- Agent: backend
- Files: `src/cloud/config.ts`, `src/cloud/config.test.ts`
- Do: `readCloudConfig(env)` as in `design.md`. Build the service-role test strings from parts so the repo text never contains the forbidden word.
- Check: `npm test` runs tests for valid pair, missing URL, empty key, non-https URL, service-role JWT, `sb_secret_` key.

**T3. Pure cloud save helpers** (R5, R6, R10, R11, R16)
- Status: done (run 20261203-012837)
- Agent: frontend
- Files: `src/core/cloudSave.ts`, `src/core/cloudSave.test.ts`
- Do: `parseCloudSave`, `toCloudPayload`, `savesEqual`, `SyncStatus`, `nextCloudStep`. Reuse `readSave` and `defaultSave`. No DOM, no time, no randomness.
- Check: `npm test` runs the R5 cases and a fast-check property: for any save built from `defaultSave()` with valid changes, `parseCloudSave(toCloudPayload(s))` equals `s`. Payload keys equal `SaveData` keys. One test per row of the `nextCloudStep` table in `design.md`.

**T4. `replaceSave` action** (R13)
- Status: done (run 20261203-013052)
- Agent: frontend
- Files: `src/core/game.ts`, `src/core/game.test.ts`
- Do: add the action and reducer case. Reuse `isConsistent`.
- Check: `npm test` runs valid, inconsistent and same-object cases and the non-negative property test. Existing game tests still pass.

**T5. Account panel styles** (R14, design states)
- Status: done (run 20261203-013249)
- Agent: designer
- Files: `src/styles/account.css`, `src/styles/index.css`
- Do: classes for the panel, note, status line and its modifiers (`synced`, `offline`, `error`, `conflict`) using tokens only. List the markup and class names the frontend must use in a short note at the end of the spec `design.md`.
- Check: `npm run build` passes. Review: no raw hex, no radius, no gradient, no blur, no `!important`, no animation, targets at least 44px.

### Wave B (after Wave A)

**T6. Saves API** (R5, R11, R12 support)
- Status: done (run 20261203-013559)
- Agent: backend
- Depends on: T3
- Files: `src/cloud/saves.ts`, `src/cloud/saves.test.ts`
- Do: `SavesClient` interface, `pullSave`, `insertSave` as in `design.md`. Use `parseCloudSave` from `src/core`. No `localStorage`, no `window`.
- Check: `npm test` with a fake client: none, ok, invalid data, network error, server error, unique violation on insert, payload equals `toCloudPayload`.

**T7. Client loader** (R2)
- Status: done (run 20261203-072210)
- Agent: backend
- Depends on: T2, and user step U2
- Files: `src/cloud/client.ts`, `src/cloud/client.test.ts`
- Do: `loadClient(config)` with a dynamic import. Returns null for a null config without importing. Also wrap the Supabase client to the `SavesClient` and `SavesUpdateClient` shapes in `saves.ts`: set `network: true` when the request never reached the server, make `updateRow` filter on `user_id` and `updated_at` and return the changed rows with `.select('updated_at')`, and pass `updated_at` on as the exact string received, never through `Date`.
- Check: `npm test` shows no import for a null config, and covers the wrapper with a fake Supabase client: network failure, server error, matching update, no matching row, unchanged `updated_at` text. `npm run build` passes with the package installed.

### Wave C (after Wave B)

**T8. `useCloud` hook and App wiring** (R1, R3, R4, R10, R11, R12)
- Status: done (run 20261203-013852)
- Agent: frontend
- Depends on: T3, T4, T6
- Files: `src/pages/useCloud.ts`, `src/pages/useCloud.test.ts`, `src/App.tsx`
- Do: implement the flow in `design.md` with injected `cloud` (config, user id, saves API). Call it from `App.tsx` next to `useGame`. With no config the hook returns status `off`. User id is null until B1 and B2 exist, so nothing runs for real yet. `ask` and `ask-owner` mean no writes. Put the async work in a plain function `runCloudStep(deps)` that takes its fakes as arguments; the hook only calls it and cleans up.
- Check: `npm test` calls `runCloudStep` with fakes and covers R1, R3, R4, R10, R11, R12, R16. No browser test package is needed. `npm run build` passes. Home and Shop still render with no config.

### Wave D (after Wave C)

**T10. Privacy and boundary tests** (R6, R7, R9)
- Status: done (run 20261203-072415)
- Agent: tester
- Depends on: T7, T8
- Files: `src/cloud/boundaries.test.ts`
- Do: node-based static scan (add `// @vitest-environment node` if needed): no file outside `src/cloud` imports `@supabase/supabase-js`; `src/cloud` has no `localStorage` or `window.`; `src/cloud` imports nothing from `src/room`, `src/desktop` or webcam modules; no file under `src/` or `supabase/` contains the forbidden service-role text (build the search string from parts).
- Check: `npm test` passes. Report PASS or FAIL.

**T11. Requirement coverage review** (R1 to R17)
- Agent: tester
- Depends on: T10, B5b, U12
- Files: `.kiro/workflow-output/cloud-save-report.md`
- Do: map each requirement to a test, list gaps, list what cannot be tested (RLS against a real database, real network, sign-in).
- Check: report exists, ends with PASS or FAIL and the reason. `npm test` and `npm run build` output shown.

## Account tasks (after T8)

These were blocked by the five questions and are now ready. B2, B3b, B4 and B5 share `useCloud.ts` or `AccountPanel.tsx`, so run them one after another: B1, B2, B3a, B3b, B4, B5a, B5c, B5b. T11 runs last, because it covers R1 to R17. The T10 tests run with every `npm test`.

**B1. Sign-in module** (D3; needs T7)
- Status: done (run 20261203-072505)
- Agent: backend
- Files: `src/cloud/auth.ts`, `src/cloud/auth.test.ts`
- Check: `npm test` with a fake auth client: sign-in start, session change, sign-out, errors map to status text. Exposes only the user id and email.

**B2. Account panel component and wiring** (D3; needs T5, B1, T8)
- Status: done (run 20261203-072713)
- Agent: frontend
- Files: `src/components/AccountPanel.tsx`, `src/components/AccountPanel.test.ts`, `src/App.tsx`, `src/pages/useCloud.ts`
- Check: `npm test` uses `renderToStaticMarkup` to cover R14 and R15: note before the button, `role="status"`, hidden when `off`, disabled offline. Keyboard and focus are checked by hand (U10).

**B3a. Update API** (D1; needs T6)
- Status: done (run 20261203-014715)
- Agent: backend
- Files: `src/cloud/saves.ts`, `src/cloud/saves.test.ts`
- Do: `updateSave` that only updates when `updated_at` still matches what was pulled, so a newer save elsewhere is not overwritten.
- Check: `npm test` with fakes: match updates, mismatch returns `conflict`.

**B3b. Conflict resolution and ongoing upload** (D1; needs B2, B3a)
- Status: done (run 20261203-073211)
- Agent: frontend
- Files: `src/pages/useCloud.ts`, `src/pages/useCloud.test.ts`, `src/components/ConflictChoice.tsx`, `src/components/AccountPanel.tsx`
- Do: the D1 choice (it says so when the device progress came from another account, R16), the R16 choice, and debounced upload after changes. Copy the save not picked to `studySlime.save.backup.N` before replacing anything. A coin payout dispatched but not yet rendered when a cloud save is applied must not be lost: decide against the latest store state, not the last rendered one, and test it.
- Check: `npm test` has a test for the exact 50 vs 200 coins case, and a property test that no outcome loses both saves.

**B4. Logout behaviour** (D2, R16; needs B3b)
- Status: done (run 20261203-073927)
- Agent: frontend
- Files: `src/pages/useCloud.ts`, `src/pages/useCloud.test.ts`, `src/components/AccountPanel.tsx`
- Check: `npm test` covers keep and clear, the warning when the last change is not uploaded, the remembered user id, user B signing in after user A, and that no damaged or backup copy is removed.

**B5a. Deletion, database part** (D4, R17; needs B3a, B4)
- Status: done (run 20261203-074639)
- Agent: backend
- Files: new `supabase/migrations/<timestamp>_saves_delete.sql`, `src/cloud/saves.ts`, `src/cloud/saves.test.ts`
- Check: migration test asserts any delete policy uses `auth.uid()`; `npm test` passes.

**B5c. Delete call in the real client** (R17; needs B5a)
- Status: done (run 20261203-081424)
- Agent: backend
- Files: `src/cloud/client.ts`, `src/cloud/client.test.ts`
- Do: add `deleteRow` to `wrapSupabase`, `SupabaseLike` and the `CloudClient` type, as `.from('saves').delete().eq('user_id', userId)`. Map errors like the other calls.
- Check: `npm test` covers the wrapper with a fake Supabase client: success, network failure, server error, and the `user_id` filter.

**B5b. Deletion, button** (D4, R17; needs B5a, B5c, U12)
- Agent: frontend
- Do: the button, its confirmation and the delete flow of R17: delete first, then stop uploads, then sign out. Pass the real `deleteRow` through to the panel, and add a test that uses `wrapSupabase` with a fake Supabase client, not a hand-made `deleteRow`. Clear the delete message when the user changes or a new sign-in starts, and leave no stuck state when a delete result is `stale`.
- Files: `src/App.tsx`, `src/components/AccountPanel.tsx`, `src/pages/useCloud.ts`, `src/pages/useCloud.test.ts`
- Check: button label starts with a verb and asks for confirmation; R17 tests (delete, then sign out, then no upload); `npm test` passes. Full account deletion and any purge job stay user steps.

**B6. Server-side limits:** dropped (D5).
