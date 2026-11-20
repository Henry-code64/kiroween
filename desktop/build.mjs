// Bundles the main process and preloads. tsc only type-checks (see "typecheck").
// Bundling is needed because the main process shares pure code with src/core (ESM).
import { build } from 'esbuild'

import { rmSync } from 'node:fs'
rmSync('dist', { recursive: true, force: true })

await build({
  entryPoints: {
    main: 'src/main.ts',
    preload: 'src/preload.ts',
    'overlay-preload': 'src/overlay-preload.ts',
  },
  outdir: 'dist',
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node22',
  external: ['electron'],
  logLevel: 'info',
})
