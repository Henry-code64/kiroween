import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'

// R1: the flag is read once from the page URL query.
const load = async (search: string | null) => {
  vi.resetModules()
  if (search === null) vi.stubGlobal('window', undefined)
  else vi.stubGlobal('window', { location: { search } })
  return (await import('./demoMode')).DEMO
}

describe('demoMode DEMO flag (R1)', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it.each(['?demo', '?demo=1', '?a=1&demo', '?demo=0'])('is true for %s', async (s) => {
    expect(await load(s)).toBe(true)
  })

  it.each(['', '?dev', '?demonstration', '?a=demo'])('is false for "%s"', async (s) => {
    expect(await load(s)).toBe(false)
  })

  it('is false when there is no window', async () => {
    expect(await load(null)).toBe(false)
  })

  it('has one export and imports only ../core/demo', () => {
    const src = readFileSync(new URL('./demoMode.ts', import.meta.url), 'utf8')
    expect(src.match(/^export /gm)).toHaveLength(1)
    const imports = [...src.matchAll(/from '([^']+)'/g)].map((m) => m[1])
    expect(imports).toEqual(['../core/demo'])
  })
})
