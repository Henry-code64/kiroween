import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()
const read = (rel: string) => readFileSync(join(root, rel), 'utf8')

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name)
    return statSync(full).isDirectory() ? walk(full) : [full]
  })
}

const appFiles = walk(join(root, 'src')).filter(
  (f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f),
)
const rel = (f: string) => f.slice(root.length + 1).split('\\').join('/')

describe('R9', () => {
  it('only the six expected files import demoMode', () => {
    const importers = appFiles.filter((f) => readFileSync(f, 'utf8').includes("demoMode'")).map(rel).sort()
    expect(importers).toEqual(
      ['src/App.tsx', 'src/pages/Account.tsx', 'src/pages/Home.tsx', 'src/pages/supabase.ts', 'src/pages/useGame.ts', 'src/pages/useTimer.ts'].sort(),
    )
  })

  it('finds app files to scan', () => {
    expect(appFiles.length).toBeGreaterThan(5)
  })
})

describe('R10', () => {
  // Same lists as src/guards.test.ts (read only).
  const allowed = [
    '@fontsource/atkinson-hyperlegible',
    '@fontsource/pixelify-sans',
    '@supabase/supabase-js',
    '@teachablemachine/pose',
    '@tensorflow-models/posenet',
    '@tensorflow/tfjs',
    'react',
    'react-dom',
    'zod',
    '@types/react',
    '@types/react-dom',
    '@vitejs/plugin-react',
    'fast-check',
    'typescript',
    'vite',
    'vitest',
  ]

  it('every dependency and devDependency is on the allowed lists', () => {
    const pkg = JSON.parse(read('package.json')) as {
      dependencies?: Record<string, string>
      devDependencies?: Record<string, string>
    }
    const names = [...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.devDependencies ?? {})]
    expect(names.length).toBeGreaterThan(0)
    expect(names.filter((n) => !allowed.includes(n))).toEqual([])
  })

  it('no app file creates audio', () => {
    // The angry alert tone (owner, 2026-12-03) is made in code in angrySound.ts.
    const bad = appFiles.filter((f) => {
      // Focus music (spooky S5) is also made in code in focusMusic.ts, no audio files.
      if (rel(f) === 'src/pages/angrySound.ts' || rel(f) === 'src/pages/focusMusic.ts') return false
      const text = readFileSync(f, 'utf8')
      return text.includes('new Audio') || text.includes('AudioContext')
    })
    expect(bad.map(rel)).toEqual([])
  })
})

describe('R11', () => {
  it('README has a Demo Mode section that names ?demo', () => {
    const readme = read('README.md')
    expect(readme.split(/\r?\n/)).toContain('## Demo Mode')
    expect(readme).toContain('?demo')
  })
})
