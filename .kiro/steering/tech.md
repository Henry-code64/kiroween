# Tech

## Stack
Vite, React, TypeScript, plain Canvas 2D for the room and pet (no game engine). Vitest for unit tests, fast-check for property-based tests. Teachable Machine model via TensorFlow.js, in-browser only. Persistence in localStorage, plus optional Supabase (email and password sign-in, one `saves` row per user, `supabase/schema.sql`).

## Rules
- TypeScript `strict` stays on. No `any` without a comment explaining why.
- Folders: `src/core` pure logic, `src/room` canvas room and pet, `src/pages` Home and Shop, `src/data` catalog JSON, `src/assets` art, `src/cloud` Supabase client, login and sync (side effects, outside `src/core`).
- `src/core` holds pure functions only: no DOM, no `window`, no `localStorage`, no `Date.now()` or `Math.random()` inside. Pass time and randomness in as arguments so tests are deterministic.
- `src/core` must not import from `src/room`, `src/pages` or React.
- Keep app state in one store. UI and canvas read from it and dispatch actions. Reducers are pure functions in `src/core`.
- Side effects (storage, webcam, canvas, timers) live at the edges, outside `src/core`.

## Testing
- Every core rule gets unit tests, next to the code as `*.test.ts`.
- Add fast-check property tests where an invariant exists, e.g. coins never go negative, level never decreases, save then load returns the same state, buying never spends more than owned.
- `npm test` must pass before a commit is pushed.

## Commands
`npm run dev`, `npm test`, `npm run build`.
