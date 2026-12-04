import { DAMAGED_KEY, SAVE_KEY } from './save'
import { ANGRY_AFTER_MS } from './slime'

/** Demo Mode rules. Pure: the page flag, the clock and the speed are passed in. */
export const DEMO_SPEED = 6
export const DEMO_ANGRY_AFTER_MS = 5000
export const DEMO_SAVE_KEY = 'studySlime.demo.save'
export const DEMO_DAMAGED_KEY = 'studySlime.demo.save.damaged.'

/** True when the URL query has a `demo` key, with any value. */
export const isDemoSearch = (search: string): boolean => new URLSearchParams(search).has('demo')

export const saveKeysFor = (demo: boolean): { save: string; damaged: string } =>
  demo ? { save: DEMO_SAVE_KEY, damaged: DEMO_DAMAGED_KEY } : { save: SAVE_KEY, damaged: DAMAGED_KEY }

/** Clock that runs `speed` times faster than real time from `originMs`. Speed 1 or invalid returns real time. */
export const scaledNow = (realMs: number, originMs: number, speed: number): number =>
  speed === 1 || !Number.isFinite(speed) || speed <= 0 ? realMs : originMs + (realMs - originMs) * speed

/** Distraction step per tick: in Demo Mode five ticks reach ANGRY_AFTER_MS. */
export const distractionTickMs = (tickMs: number, demo: boolean): number =>
  demo ? (tickMs * ANGRY_AFTER_MS) / DEMO_ANGRY_AFTER_MS : tickMs
