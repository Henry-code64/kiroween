// @vitest-environment node
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()
const TEXT_EXT = /\.(ts|tsx|js|jsx|mjs|cjs|json|css|html|sql|md|toml|env)$/

function walk(dir: string): string[] {
  let out: string[] = []
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'dist' || name.startsWith('.git')) continue
    const full = join(dir, name)
    const st = statSync(full)
    if (st.isDirectory()) out = out.concat(walk(full))
    else if (TEXT_EXT.test(name)) out.push(full)
  }
  return out
}

const rel = (f: string) => relative(root, f).split(sep).join('/')
const read = (f: string) => readFileSync(f, 'utf8')

const srcFiles = walk(join(root, 'src'))
const cloudFiles = srcFiles.filter((f) => rel(f).startsWith('src/cloud/'))
const cloudCode = cloudFiles.filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f))
const supabaseDir = join(root, 'supabase')
let supabaseFiles: string[] = []
try {
  supabaseFiles = walk(supabaseDir)
} catch {
  supabaseFiles = []
}

// Search strings are built from parts so this file never contains them.
const sdk = ['@supabase', 'supabase-js'].join('/')
const forbiddenRole = ['service', 'role'].join('_')
const storage = ['local', 'Storage'].join('')
const win = ['win', 'dow.'].join('')

/** Module specifiers from import/export-from/dynamic import/require. */
function specifiers(text: string): string[] {
  const out: string[] = []
  const re = /(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)(['"])([^'"]+)\1/g
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) out.push(m[2])
  return out
}

describe('cloud boundaries (static scan)', () => {
  it('finds the files it is supposed to scan', () => {
    expect(srcFiles.length).toBeGreaterThan(10)
    expect(cloudCode.length).toBeGreaterThan(0)
  })

  it('specifier finder catches static, dynamic and re-export forms', () => {
    const sample = `import a from "x1"\nexport * from 'x2'\nconst b = await import('x3')\nimport 'x4'`
    expect(specifiers(sample)).toEqual(['x1', 'x2', 'x3', 'x4'])
  })

  it('no file outside src/cloud imports the Supabase SDK', () => {
    const offenders = srcFiles
      .filter((f) => !rel(f).startsWith('src/cloud/') && /\.(tsx?|jsx?)$/.test(f))
      .filter((f) => specifiers(read(f)).some((s) => s === sdk || s.startsWith(sdk + '/')))
      .map(rel)
    expect(offenders).toEqual([])
  })

  it('src/cloud code never uses browser storage or window globals', () => {
    const offenders = cloudCode
      .filter((f) => {
        const t = read(f)
        return t.includes(storage) || t.includes(win)
      })
      .map(rel)
    expect(offenders).toEqual([])
  })

  it('src/cloud imports nothing from room, desktop or webcam modules', () => {
    const bad = /(^|\/)(room|desktop)(\/|$)|webcam|camera|teachable|tensorflow|posenet|focus/i
    const offenders: string[] = []
    for (const f of cloudFiles.filter((x) => /\.tsx?$/.test(x))) {
      for (const s of specifiers(read(f))) {
        if (bad.test(s)) offenders.push(`${rel(f)} -> ${s}`)
      }
    }
    expect(offenders).toEqual([])
  })

  it('src/cloud imports nothing from pages or components (React UI)', () => {
    const offenders: string[] = []
    for (const f of cloudCode) {
      for (const s of specifiers(read(f))) {
        if (/(^|\/)(pages|components)(\/|$)|^react(-dom)?(\/|$)/.test(s)) offenders.push(`${rel(f)} -> ${s}`)
      }
    }
    expect(offenders).toEqual([])
  })

  it('no file under src/ or supabase/ contains the forbidden service-role text', () => {
    const offenders = [...srcFiles, ...supabaseFiles]
      .filter((f) => read(f).toLowerCase().includes(forbiddenRole))
      .map(rel)
    expect(offenders).toEqual([])
  })

  it('supabase/ migrations exist (the scan covers real files)', () => {
    expect(supabaseFiles.some((f) => rel(f).endsWith('.sql'))).toBe(true)
  })
})
