// Candy catch game logic. Pure: randomness comes from the seed kept in state.

export const CANDY_FIELD = { width: 160, height: 120 } as const
export const CATCHER_WIDTH = 24
export const CANDY_SIZE = 6
const SPAWN_MS = 900
const CATCHER_SPEED = 80 // px/s for keys

export interface Candy {
  x: number
  y: number
}

export interface CandyState {
  seed: number
  candies: Candy[]
  catcherX: number
  spawnMs: number
  caught: number
}

export interface CandyInput {
  left: boolean
  right: boolean
  pointerX?: number
}

export function initCandy(seed: number): CandyState {
  return {
    seed: seed | 0,
    candies: [],
    catcherX: (CANDY_FIELD.width - CATCHER_WIDTH) / 2,
    spawnMs: 0,
    caught: 0,
  }
}

// mulberry32: returns [value in 0..1, next seed]
function nextRandom(seed: number): [number, number] {
  const s = (seed + 0x6d2b79f5) | 0
  let t = s
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, s]
}

const clampX = (x: number) => Math.min(CANDY_FIELD.width - CATCHER_WIDTH, Math.max(0, x))

export function stepCandy(state: CandyState, dtMs: number, input: CandyInput, reduced: boolean): CandyState {
  if (!(dtMs > 0)) return state
  const dt = dtMs / 1000
  let catcherX = state.catcherX
  if (input.pointerX !== undefined) catcherX = clampX(input.pointerX - CATCHER_WIDTH / 2)
  else if (input.left !== input.right) catcherX = clampX(catcherX + (input.right ? 1 : -1) * CATCHER_SPEED * dt)
  if (input.pointerX !== undefined && input.left !== input.right) {
    catcherX = clampX(catcherX + (input.right ? 1 : -1) * CATCHER_SPEED * dt)
  }

  const speed = reduced ? 20 : 40
  let caught = state.caught
  const candies: Candy[] = []
  for (const c of state.candies) {
    const y = c.y + speed * dt
    if (y + CANDY_SIZE >= CANDY_FIELD.height) {
      if (c.x + CANDY_SIZE > catcherX && c.x < catcherX + CATCHER_WIDTH) caught += 1
    } else {
      candies.push({ x: c.x, y })
    }
  }

  let seed = state.seed
  let spawnMs = state.spawnMs + dtMs
  while (spawnMs >= SPAWN_MS) {
    spawnMs -= SPAWN_MS
    const [r, next] = nextRandom(seed)
    seed = next
    candies.push({ x: Math.floor(r * (CANDY_FIELD.width - CANDY_SIZE)), y: 0 })
  }

  return { seed, candies, catcherX, spawnMs, caught }
}

export function bonusCoins(caught: number, alreadyThisBreak: number): number {
  return Math.max(0, Math.min(Math.floor(caught / 5), 5 - alreadyThisBreak))
}
