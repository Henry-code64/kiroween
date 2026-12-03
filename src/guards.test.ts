import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// Guards for R10.1, R10.2, R21.1 and R21.2. Files are read as text; no shell, no git.
const root = process.cwd()
const read = (rel: string) => readFileSync(join(root, rel), 'utf8')
const stripComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '')

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name)
    return statSync(full).isDirectory() ? walk(full) : [full]
  })
}

const stylesDir = join(root, 'src/styles')
const cssFiles = readdirSync(stylesDir).filter((f) => f.endsWith('.css'))

describe('R10: webcam panel keeps the camera on the device', () => {
  const src = read('src/room/WebcamPanel.tsx')

  it('keeps the request counter, stop, unmount cleanup and timer cleanup', () => {
    expect(src).toContain('request.current++')
    expect(src).toMatch(/const stop = \(\) => \{[\s\S]*getTracks\(\)\.forEach\(\(t\) => t\.stop\(\)\)/)
    expect(src).toMatch(/useEffect\(\(\) => stop, \[\]\)/)
    // Cleanup of the effect keyed on timerActive stops the stream when the session or break ends.
    expect(src).toMatch(/if \(!timerActive\) return\s*return \(\) => \{[\s\S]*?stop\(\)[\s\S]*?\}\s*\}, \[timerActive\]\)/)
  })

  it.each([
    'fetch(',
    'XMLHttpRequest',
    'sendBeacon',
    'WebSocket',
    'localStorage',
    'sessionStorage',
    'toDataURL',
    'toBlob',
    'getImageData',
    'captureStream',
    'MediaRecorder',
    'ImageCapture',
    'grabFrame',
    'takePhoto',
  ])('does not contain %s', (forbidden) => {
    expect(src).not.toContain(forbidden)
  })
})

describe('R21.2: no new fonts, assets from outside or dependencies', () => {
  it('tokens.css has no @font-face and no url(', () => {
    const tokens = stripComments(read('src/styles/tokens.css'))
    expect(tokens).not.toContain('@font-face')
    expect(tokens).not.toContain('url(')
  })

  it('every var(--name) in src/styles is defined somewhere in src/styles', () => {
    const all = cssFiles.map((f) => stripComments(read(join('src/styles', f)))).join('\n')
    const defined = new Set([...all.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]))
    const used = new Set([...all.matchAll(/var\(\s*(--[\w-]+)/g)].map((m) => m[1]))
    const missing = [...used].filter((name) => !defined.has(name))
    expect(missing).toEqual([])
  })

  it('package.json only lists allowed packages', () => {
    const allowedDeps = [
      '@fontsource/atkinson-hyperlegible',
      '@fontsource/pixelify-sans',
      '@supabase/supabase-js',
      '@teachablemachine/pose',
      '@tensorflow-models/posenet',
      '@tensorflow/tfjs',
      'react',
      'react-dom',
      'zod',
    ]
    const allowedDev = [
      '@types/react',
      '@types/react-dom',
      '@vitejs/plugin-react',
      'fast-check',
      'typescript',
      'vite',
      'vitest',
    ]
    const pkg = JSON.parse(read('package.json')) as {
      dependencies?: Record<string, string>
      devDependencies?: Record<string, string>
    }
    const extraDeps = Object.keys(pkg.dependencies ?? {}).filter((n) => !allowedDeps.includes(n))
    const extraDev = Object.keys(pkg.devDependencies ?? {}).filter((n) => !allowedDev.includes(n))
    expect(extraDeps).toEqual([])
    expect(extraDev).toEqual([])
  })

  it('no stylesheet makes an external request', () => {
    expect(cssFiles.length).toBeGreaterThan(0)
    for (const f of cssFiles) {
      const css = stripComments(read(join('src/styles', f)))
      expect(css, f).not.toContain('@import url(')
      expect(css, f).not.toContain('https://')
    }
  })
})

describe('R21.1: src/core stays pure', () => {
  it('does not import from src/room, src/pages or react', () => {
    const files = walk(join(root, 'src/core')).filter((f) => /\.tsx?$/.test(f))
    expect(files.length).toBeGreaterThan(0)
    const bad: string[] = []
    for (const file of files) {
      const text = readFileSync(file, 'utf8')
      const specs = [
        ...[...text.matchAll(/\bfrom\s+['"]([^'"]+)['"]/g)].map((m) => m[1]),
        ...[...text.matchAll(/\bimport\s+['"]([^'"]+)['"]/g)].map((m) => m[1]),
        ...[...text.matchAll(/\bimport\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1]),
        ...[...text.matchAll(/\brequire\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1]),
      ]
      for (const s of specs) {
        // "./room" is src/core/room.ts. Only paths that leave src/core (../room, ../pages) are forbidden.
        if (/^\.\.\/(.*\/)?(room|pages)(\/|$)/.test(s) || s === 'react' || s.startsWith('react/') || s.startsWith('react-dom')) {
          bad.push(`${file}: ${s}`)
        }
      }
    }
    expect(bad).toEqual([])
  })
})
