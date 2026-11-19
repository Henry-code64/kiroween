import type { CSSProperties } from 'react'

/** Palette swaps for the placeholder slime. The sprite is drawn once; only these colours change. */
interface Palette {
  body: string
  light: string
  eye: string
}

const PALETTES: Record<string, Palette> = {
  green: { body: '#3f9f4a', light: '#6fd17a', eye: '#102010' },
  purple: { body: '#7a4fb8', light: '#a98be0', eye: '#1b1230' },
  pink: { body: '#c0527e', light: '#e88fb0', eye: '#2a1020' },
}

/** CSS variables for a slime colour. Unknown names fall back to green. */
export function paletteStyle(colour: string): CSSProperties {
  const p = PALETTES[colour] ?? PALETTES.green
  return { '--pet-body': p.body, '--pet-light': p.light, '--pet-eye': p.eye } as CSSProperties
}
