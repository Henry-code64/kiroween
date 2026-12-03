# Cloud save: requirements

Optional login and cloud save with Supabase, hosted on Vercel. Guests keep saving to localStorage and the app stays fully usable without an account or network.

Status: the five questions are answered (below). The owner approved this spec on 2026-12-03. The steering changes below still need approval before any task starts.

## Decisions

Answered by the owner on 2026-12-03.

- **D1. Device and cloud saves differ (50 coins and 200 coins):** ask the player. Show coins, level, EXP, items owned and last updated for both. Keep the one not picked as a backup copy on the device. Exception: if the device only holds an untouched new game (equal to `defaultSave()`), load the cloud save without asking.
- **D2. Logout:** ask "Keep progress on this device" or "Clear this device". Clearing resets to a fresh default save. If the last change is not in the cloud yet, say so before clearing.
- **D3. Sign-in:** email magic link. No passwords. The only personal data stored is the email address.
- **D4. Deletion:** a "Delete my cloud save" button removes the save row, then signs the player out so nothing uploads again. The device save stays. The owner deletes full accounts by hand in Supabase when asked. Data stays until the player or owner deletes it.
- **D5. Cheating:** accepted. The save is editable in the browser, and `?dev` on the Shop page adds coins. There is no leaderboard or shared state to harm. Look again if one is added.

## Steering lines that conflict with this feature

Steering files are not edited by this spec. Suggested replacements for the team to apply:

| File | Current line | Problem | Suggested wording |
| ---- | ------------ | ------- | ----------------- |
| `product.md` | "Progress is saved locally in the browser. No accounts, no backend." | Adds optional accounts and a hosted backend. | "Progress is saved locally in the browser. Accounts are optional: guests need no account and no backend. Signed-in players also keep a copy of their save in Supabase." |
| `safety-and-privacy.md` (Data) | "Save data stays in the browser's local storage. No accounts, no personal data collected." | Two statements become false. | "Guest save data stays in the browser's local storage. A signed-in player's save is also stored in their own row in Supabase, readable only by them. The only personal data collected is what the sign-in method needs (an email address), used only to sign in. Webcam video, frames and focus readings are never uploaded." |
| `safety-and-privacy.md` (Webcam) | "Only the class label is used." | Does not say the label is never stored or sent. | Add: "The class label is never uploaded or saved." |
| `tech.md` (Stack) | "Persistence in localStorage." | Adds a second store. | "Persistence in localStorage. Signed-in players also sync to Supabase." |
| `tech.md` (Folders) | Folder list has no place for network code. | Supabase code needs a home. | Add: "`src/cloud` Supabase client, login and sync (side effects, outside `src/core`)." |
| `product.md` (Scope tiers) | MUST and LATER lists do not include cloud save. | Rule says not to add features outside the tiers without asking. | Ask the owner to add "Cloud save (optional login)" to a tier. Not approved yet. Demo Mode is a MUST item and no code by that name was found in `src`, so the owner must either finish it first or allow cloud save early. |
| `data-model.md` | "Changing the shape requires bumping `version`." | Not a conflict. The cloud stores the unchanged `SaveData` in a `data` column, so `version` stays 4. | None. A future shape change needs a migration function that the cloud copy also passes through. |

## Assumptions

- The cloud stores one row per user holding the existing `SaveData` JSON. No new save fields.
- `readSave` in `src/core/save.ts` is the single validator for both local and cloud data.
- The existing `load()` in `src/pages/useGame.ts` keeps copying unreadable local saves to `studySlime.save.damaged.N` and is not changed.
- I could not list `.kiro/specs/`, so I did not check other specs for overlap.

## Requirements

Each requirement has a check. IDs are used in `tasks.md`.

### R1. Guests are unaffected
When no cloud config is present, or no user is signed in, the app makes no request to Supabase and every MUST feature works as before.
- Check: with no config, `useCloud` reports status `off` and a fake saves API records zero calls. The Home and Shop pages render.

### R2. Cloud is off without configuration
When `VITE_SUPABASE_URL` or `VITE_SUPABASE_PUBLISHABLE_KEY` is missing or empty, no account UI is shown and `@supabase/supabase-js` is never loaded.
- Check: `readCloudConfig({})` returns null. A test of the client loader shows the dynamic import is not called when the config is null.

### R3. Local save comes first
Every store change is still written to localStorage by the existing effect in `useGame`, whether or not the cloud call succeeds. A failed cloud call never changes store state.
- Check: with a fake saves API that rejects, the store state and the localStorage text are identical to a run with no cloud.

### R4. Offline and failure handling
When a cloud call fails, the status becomes `offline` (network error) or `error` (other), the game keeps running, and no local data changes.
- Check: a fake API that throws a network error leaves the store unchanged and sets `offline`. A fake that returns a server error sets `error`.

### R5. Cloud data is validated before use
Data from the cloud is applied only if `readSave` accepts it (including migration of older versions). Data that fails is never applied, never written to localStorage, and never uploaded over the cloud row. The status becomes `invalid`.
- Check: unit tests for `parseCloudSave` with null, a string, a wrong version, a negative coin count, a duplicate owned item and a placement outside the room. Extra fields are ignored and dropped, as `readSave` does today: a test asserts a save with an extra field is accepted without it. Property test: for any `SaveData` that passes `isConsistent`, `parseCloudSave` returns an equal value.

### R6. Only the save is uploaded
The upload payload contains exactly the `SaveData` keys and nothing else. Webcam video, frames, class labels and focus readings never reach `src/cloud`.
- Check: a unit test asserts the payload keys equal the `SaveData` keys. A static test asserts no file in `src/cloud` imports from `src/room`, `src/desktop` or any webcam module.

### R7. No secrets in the client or repo
Only the Supabase URL and the publishable key are read by the browser. `readCloudConfig` returns null for a key that is a service-role JWT (payload role `service_role`) or starts with `sb_secret_`, so the app falls back to guest mode.
- Check: unit tests for both rejected key forms and for a valid pair. A static test asserts that no file under `src/` or `supabase/` contains the text `service_role` outside the test that builds it from parts.

### R8. Row Level Security on every table
The migration enables RLS on `public.saves`, grants no access to `anon`, and allows `authenticated` users to select, insert and update only rows where `user_id` equals `auth.uid()`. `user_id` is the primary key, so each user has one row. Rows larger than 64 KB are rejected by the database.
- Check: a test reads the migration text and asserts: RLS enabled; every policy names `authenticated` and `auth.uid()`; the update policy has both `using` and `with check`; no `to anon` or `to public` policy; no `service_role`; a size check exists. The owner then runs the manual two-account test in `tasks.md` (U6).

### R9. Damaged local saves stay protected
Code in `src/cloud` never reads or writes localStorage. A cloud save reaches local storage only through a store action followed by the existing save effect. Nothing deletes `studySlime.save.damaged.*` keys.
- Check: a static test asserts `src/cloud` contains no `localStorage` and no `window.`. The existing `load()` tests still pass.

### R10. No silent overwrite
When a cloud row exists and its validated content differs from the device save, neither side is written until the player chooses (D1). The status is `conflict`. Exception: an untouched new game on the device is replaced by the cloud save.
- Check: with 200 coins in the cloud and 50 on the device, the next step is `ask` and nothing is written. With `defaultSave()` on the device, the next step is `load-cloud`.

### R11. First upload
When a user signs in and has no cloud row, the device save is inserted as their row, unless it belongs to another account (R16). If the insert fails because a row now exists (unique violation), it is treated as `conflict`, not retried as an update.
- Check: fake API with no row records one insert with the device payload. A fake that returns a unique violation yields `conflict` and no update.

### R12. Late responses are ignored
A response that arrives after sign-out, after the user id changed, or after the hook unmounted is discarded.
- Check: a fake API resolves after the user id becomes null. No dispatch, no insert, status unchanged.

### R13. Replacing the store is safe
A `replaceSave` store action accepts a `SaveData` and returns it only if `isConsistent` passes. Otherwise it returns the same state object.
- Check: unit test with a valid save, an inconsistent save, and the same-object case. Property test: coins, exp and level of the result are never negative and level is at least 1.

### R14. Account panel
When config exists, Home shows an account panel with a plain-language note before any sign-in control: what is uploaded (game progress), what is not (anything from the camera), and what personal data is stored. The player can ignore the panel and keep playing as a guest. All controls are keyboard reachable, have visible focus and labels, and button labels start with a verb. The sync status is shown as text, not colour alone, in an element with `role="status"`.
- Check: a test renders the panel to text with `renderToStaticMarkup` from `react-dom/server` (already installed, works in the node test setup) and finds the note before the first button and a `role="status"` element with the status text. Focus, keyboard use and the missing overlay are checked by hand in the browser (U10).

### R15. Offline sign-in
When the browser is offline, the sign-in control is disabled with text saying why, and nothing else in the app changes.
- Check: the panel takes an `online` prop. The same kind of test renders it with `online={false}` and finds the disabled button and the reason.

### R16. One account's progress never goes to another silently
The device remembers the user id it last synced with, under `studySlime.cloudUser` (written by `src/pages/useCloud.ts`, never by `src/cloud`). "Clear this device" removes it; "Keep progress" leaves it. When a different user signs in, nothing is uploaded until they choose "Use this device's progress" or "Start fresh". If they already have a cloud save, the D1 question also says the device progress came from another account.
- Check: user B signs in, has no row, and the remembered id is user A: the next step is `ask-owner` and nothing is inserted. With no remembered id, or B's own id, the next step is `insert`.

### R17. Deleting stays deleted
After "Delete my cloud save" succeeds, the app signs out and uploads nothing. If the delete fails, the player stays signed in and sees that nothing was deleted.
- Check: with a fake API, a delete is followed by sign-out and zero inserts or updates. A failing delete causes no sign-out.

## Out of scope

- Live multi-device sync, merge of two saves, or save history.
- Several saves per account, sharing, leaderboards, friends.
- Server-side reward calculation or anti-cheat (D5).
- Export and import of pets (LATER tier).
- Desktop wrapper sign-in. The wrapper loads files from disk, where sign-in redirects will not work. It keeps working as a guest.
- Payments, email notifications, analytics, crash reporting.
- Changing the `SaveData` shape or `SAVE_VERSION`.
- Creating accounts, Supabase or Vercel projects, installing packages, applying migrations, deploying. These are user steps in `tasks.md`.
