# Electron speed: requirements

- R1. The desktop main bundle (`desktop/dist/main.js`) is much smaller. Today 734 KB of its 899 KB is zod, pulled in by `src/core/desktopLink.ts`. The web bundle shrinks too, from `src/core/save.ts`.
- R2. Validation behaviour is unchanged: the same messages and saves are accepted and rejected as before.
