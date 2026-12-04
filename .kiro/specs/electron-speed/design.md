# Electron speed: design

zod 4 ships `zod/mini`, a tree-shakable functional API with the same checks (`z.object`, `z.string`, `z.number`, `z.union`, `z.literal`, `z.array`, `z.optional`, `.check(...)`, `z.parse` / `schema.safeParse`). Switch both schema files to `import * as z from 'zod/mini'` and rewrite method chains (`.min()`, `.int()`, `.optional()`) into the mini forms (`z.int()`, `.check(z.minimum(...))`, `z.optional(...)`). Exported types and function signatures stay the same.
