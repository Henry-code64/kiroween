import { app } from 'electron'
import * as fs from 'node:fs'
import * as path from 'node:path'
import { DEFAULT_SETTINGS, parseSettings } from './helpers'
import type { Settings } from './helpers'

let cache: Settings | null = null
const file = () => path.join(app.getPath('userData'), 'settings.json')

export function getSettings(): Settings {
  if (cache) return cache
  try {
    cache = parseSettings(JSON.parse(fs.readFileSync(file(), 'utf8')))
  } catch {
    cache = parseSettings(DEFAULT_SETTINGS)
  }
  return cache
}

export function updateSettings(patch: Partial<Settings>): Settings {
  cache = parseSettings({ ...getSettings(), ...patch })
  try {
    fs.mkdirSync(path.dirname(file()), { recursive: true })
    fs.writeFileSync(file(), JSON.stringify(cache, null, 2))
  } catch {
    // Not saving is better than crashing; the setting still applies for this run.
  }
  return cache
}
