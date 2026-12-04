# Electron speed: tasks

**E1. Move the schemas to zod/mini** (R1, R2)
- Status: done (run 20261204-100549)
- Status: pending
- Agent: frontend
- Files: `src/core/save.ts`, `src/core/desktopLink.ts`
- Do: Switch both files from `import { z } from 'zod'` to `import * as z from 'zod/mini'`, as design.md says. Keep every exported name, type and function signature and every rule (same min, max, int, literal values and defaults). Do not change any test.
- Check: `npm test` passes, including `src/core/save.test.ts` and `src/core/desktopLink.test.ts` unchanged, and `npm run build` passes.
