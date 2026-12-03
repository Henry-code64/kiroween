# Cloud save: design

Covers `requirements.md` R1 to R17 and decisions D1 to D5.

## Shape of the solution

Layers, with imports pointing downward only:

```
src/App.tsx            calls useCloud(store); renders AccountPanel
src/pages/useCloud.ts  hook: decides what to pull, insert or apply (edge, React)
src/cloud/*            Supabase client, config, auth, saves API (edge, no React)
src/core/cloudSave.ts  pure: validate cloud data, build payload, status type
src/core/game.ts       pure: new replaceSave action
src/core/save.ts       existing validator (unchanged)
```

`src/core` never imports `src/cloud`. `src/cloud` may import `src/core`. Pages import both. This follows `tech.md`: side effects at the edges, one store, pure reducers.

The existing flow stays as it is: `useGame` loads from localStorage, and an effect writes every change back. The cloud is an add-on that reads the store and, in one case, dispatches `replaceSave`.

## Components

### `src/core/cloudSave.ts` (pure)
- `parseCloudSave(data)`: returns a `SaveData` or null. It serialises `data` and calls `readSave`, so it uses the same schema, migrations and `isConsistent` rules as local loading. Never throws. Rejects text above 64 KB.
- `toCloudPayload(save)`: copies only the eleven `SaveData` keys into a new object. Anything extra on the input is dropped.
- `SyncStatus`: `off`, `signed-out`, `checking`, `synced`, `offline`, `error`, `invalid`, `conflict`, `ask-owner`.
- `nextCloudStep({ pulled, local, userId, lastUserId })`: the whole sign-in decision as a pure function. Returns `insert`, `synced`, `load-cloud`, `ask`, `ask-owner`, or a failure status. The hook only carries out its answer, so the rules are tested without a browser test setup.
- `savesEqual(a, b)`: deep equality used to detect "same save, nothing to do".

### `src/core/game.ts` (pure)
- New action `replaceSave` with a `SaveData`. The reducer returns the new save only if `isConsistent` passes, else the same state object.

### `src/cloud/config.ts`
- `readCloudConfig(env)`: takes the `import.meta.env` object as an argument. Returns `{ url, publishableKey }` or null. Null when a value is missing, empty, the URL is not `https`, or the key looks like a service-role key (JWT payload role `service_role`, or prefix `sb_secret_`).

### `src/cloud/client.ts`
- `loadClient(config)`: dynamic import of `@supabase/supabase-js`, so guests never download it. Creates one client with the URL and publishable key. Needs the package installed by the user (U2).

### `src/cloud/saves.ts`
Depends on a small `SavesClient` interface, not on the Supabase package, so tests use a fake.
- `pullSave(client, userId)`: returns `none`, `ok` with a validated `SaveData` and `updatedAt`, `invalid`, `offline` or `error`. Validation goes through `parseCloudSave`. Unvalidated data never leaves this function.
- `insertSave(client, userId, save)`: inserts one row from `toCloudPayload(save)`. A unique violation returns `exists`.
- `updateSave(client, userId, save, updatedAt)`: updates only when `updated_at` still matches, otherwise returns `conflict` (B3a).
- `deleteSave(client, userId)`: deletes the user's row (B5).

### `src/cloud/auth.ts`
Email magic link: send the link, sign out, and subscribe to session changes. Exposes the user id and email (or null) and nothing else. The Supabase client keeps its own session in browser storage; that is the library's, not ours, and R9's scan covers only our code.

### `src/pages/useCloud.ts`
Input: the game store and a `cloud` object holding config, auth and saves API (injected, so tests use fakes). Output: `{ status, userId }`.

Flow when `userId` is set: status `checking`, call `pullSave`, then do what `nextCloudStep` returns.

| Pulled | Device save | Step |
| ------ | ----------- | ---- |
| none | last synced by another user, and not an untouched new game | `ask-owner`: "Use this device's progress" or "Start fresh". Write nothing yet (R16). |
| none | anything else | `insert`, then `synced` |
| ok | same content | `synced` |
| ok | untouched new game | `load-cloud`: dispatch `replaceSave` |
| ok | different | `ask` (status `conflict`). Write nothing until the player chooses (D1). |
| invalid, offline, error | any | Set that status. Write nothing. |

When the player chooses, the save not picked is first copied to `studySlime.save.backup.N` (first free number) by `useCloud.ts`. If that copy fails, nothing is replaced. The remembered user id is written only after a step ends in `synced`.

Every `await` is followed by a check that the user id and mount are still current (Lesson 4, R12). The hook is called from `App.tsx`, not from a page (Lesson 3), so it runs on Home and Shop.

### `src/components/AccountPanel.tsx`
Uses `Panel` and `Button`. Hidden when `status` is `off`. Contents:
1. Privacy note (draft below).
2. Sign-in control for the chosen method, or the signed-in line with the status text and a sign-out button.

## Database

One table, `public.saves`, created by a migration file in `supabase/migrations/`. The agent writes the file; the owner reviews and applies it.

| Column | Type | Notes |
| ------ | ---- | ----- |
| `user_id` | uuid, primary key | References `auth.users(id)`, `on delete cascade`. One row per user. |
| `data` | jsonb, not null | The `SaveData` object. Check: JSON object, `octet_length(data::text) <= 65536`. |
| `version` | integer, not null | Copy of `data.version`, for later migrations. |
| `updated_at` | timestamptz, not null, default `now()` | Set by a before-insert-or-update trigger, so clients cannot set it. |

Security:
- `enable row level security` on the table.
- Revoke all from `anon` and from `authenticated` (Supabase may grant extra rights by default). Then grant select, insert, update to `authenticated`.
- Three policies, each `to authenticated`, each testing `(select auth.uid()) = user_id`. Insert has `with check`. Update has `using` and `with check`, so a user cannot move a row to another id.
- The first migration has no delete policy or grant. B5 adds them in its own migration: own row only, `to authenticated`. Rows also go away through `on delete cascade` when the account is deleted.
- No service key anywhere. The browser holds only the URL and the publishable key.

## Data flow and failure behaviour

| Situation | Result |
| --------- | ------ |
| No config | Status `off`. No account UI. No Supabase code loaded. |
| Not signed in | Status `signed-out`. Only the sign-in control. |
| Signed in, no row | Insert local save. |
| Signed in, same content | Nothing to do. |
| Signed in, different content | `conflict`, no writes until the player chooses. An untouched new game loads the cloud save. |
| Cloud data fails validation | `invalid`. Not applied, not uploaded back. |
| Network down | `offline`. Local play and local saving continue. |
| Response after sign-out | Discarded. |

Ongoing uploads after each change (debounced, using `updateSave`) come with task B3b. Until then the app uploads once at first sign-in and not again, so do not release sign-in to players before B3b, B4 and B5 are done.

## Privacy and webcam

`src/cloud` and `useCloud` receive only `SaveData`. They have no import path to the webcam code. Frames, class labels and focus readings stay in the webcam modules. A static test checks the import rule (R6).

## UI design (for the designer task)

Follows `design.md` in steering. New styles go in `src/styles/account.css`, imported in `src/styles/index.css` in the `components` layer. Flat selectors, no `!important`, tokens only.

States of the account panel:

| State | Shown |
| ----- | ----- |
| Hidden (`off`) | Nothing. |
| Signed out | Privacy note, then an amber (`--lamp`) action button. Panel never blocks the page. |
| Checking | Text "Checking your online save…". No spinner or motion. |
| Synced | Text "Saved online", `--slime` accent, plus the account name or email. Sign-out button. |
| Offline | Text "You are offline. Your progress is saved on this device." Sign-in disabled. Muted with `--bone-dim`, never `opacity`. |
| Error / invalid | Text in `--ember` with a plain next step, for example "We could not read your online save. Your progress on this device is safe." |
| Conflict | Text "Your online save and this device differ. Nothing was changed." Then both saves side by side with one button each (B3b). |
| Another account's progress (`ask-owner`) | Text "This device has progress from another account." Buttons "Use this device's progress" and "Start fresh". |
| Logging out | Buttons "Keep progress on this device" and "Clear this device". |

Rules:
- Status is text first. Colour supports it but never carries it alone.
- No entrance animation and no new motion, so `prefers-reduced-motion` needs no special case.
- Targets are at least 44px, buttons 48px. Text at least 14px. Lines under 80 characters.
- Focus order: note, then the action, then status.

Draft privacy note (the designer finalises it):
"Sign in to keep a copy of your game progress online and use it on other devices. We store your game progress and the email you sign in with. We never send or save anything from your camera. You can delete your online save at any time. You can keep playing without an account."

## Risks

- The dev `grantCoins` button (`?dev` on the Shop page) writes to the same store, so its coins can reach the cloud. Accepted (D5).
- Supabase's built-in email sender is meant for testing and limits how many emails it sends. Check its current limits before real players sign in (U7).
- Agents cannot cross folders: backend cannot edit `src/core` or `src/pages`; frontend cannot edit `src/cloud` or `src/styles`; none can edit `package.json`. The task split follows that.
- `supabase-js` must be installed by the user, in every agent folder, before `client.ts` can build (U2).

## Account panel markup (note for the frontend agent)

Styles are in `src/styles/account.css`. Use these class names. Reuse `Panel` (`.panel`) and `Button` (`.btn`, `.btn--primary`, `.btn--secondary`); do not restyle them.

```html
<section class="panel account" aria-labelledby="account-title">
  <h2 class="account__title" id="account-title">Online save</h2>
  <p class="account__note">…privacy note…</p>                  <!-- first, before any button -->

  <!-- signed out -->
  <div class="account__field">
    <label class="account__label" for="account-email">Email address</label>
    <input class="account__input" id="account-email" type="email" autocomplete="email" />
  </div>
  <div class="account__actions"><button class="btn btn--primary">Send sign-in link</button></div>

  <!-- signed in -->
  <p class="account__user">Signed in as name@example.com</p>
  <div class="account__actions"><button class="btn btn--secondary">Sign out</button></div>

  <!-- status: always last, always present when not `off` -->
  <p class="account__status account__status--synced" role="status">Saved online</p>
</section>
```

- Status modifiers: `account__status--synced` (status `synced`), `--offline` (`offline`), `--error` (`error`, `invalid`), `--conflict` (`conflict`, `ask-owner`). No modifier for `checking` and `signed-out`. Keep one `role="status"` element mounted so changes are announced; change only its text and modifier.
- Order in the DOM is the focus order: title, note, field, action, user line, status. Conflict and logout choices sit between the action and the status.
- Conflict (B3b): wrap two `div.account__choice` in `div.account__choices`. Each has `h3.account__choice-title` ("This device" / "Online save"), `ul.account__facts` with `li` for coins, level and the last change, and one `.btn.btn--secondary` ("Use this device's save" / "Use online save"). Do not mark one as primary.
- `ask-owner` and logout choices (B4): use `div.account__actions` with two `.btn.btn--secondary` buttons. The safe choice ("Keep progress on this device") comes first.
- Offline: set `disabled` on the sign-in button and the input. The styles show the muted dashed look.
- Status text must say the state in words (see the table above). Colour only supports it.
- Mark the delete button (B5b) `.btn.btn--secondary` with a verb label ("Delete online save"), and ask for confirmation in a second `account__actions` row. Do not use `--lamp` for a destructive action beyond the standard button.
- Checked: all targets at least 44px (buttons and input 48px), text at least 14px, tokens only, no radius, gradient, blur, animation or `!important`. Under 480px the choices stack and buttons fill the row.
