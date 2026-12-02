import { useEffect, useRef, useState } from 'react'
import type { Cell, Placement } from '../core/room'
import { ANGRY_MOUTHS, BLINK_HOLD_MS, STEPS, canBlink, nextBlinkDelay, pickIdleMouth, nextWalkDelay, planWalk, slimeLayers, walkable } from '../core/slime'
import type { Facing, Frame, Mood, SlimeLook, SlimeVariant } from '../core/slime'
import { slimeCell } from '../core/room'

/** Frames 1 and 2 alternate every second. */
const FRAME_MS = 1000
/** A step across one tile takes one second, in 4 hard steps (motion uses steps(), not easing). */
const SUB_STEPS = 4
const SUB_STEP_MS = 250
/** Idle re-picks its mouth (mostly happy, sometimes neutral) at a random time in this range. */
const IDLE_SWAP_MIN_MS = 1 * 60 * 1000
const IDLE_SWAP_MAX_MS = 2 * 60 * 1000

const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

export interface SlimeView {
  look: SlimeLook
  /** Grid position of its feet (tile centre while standing, between tiles while walking). */
  gx: number
  gy: number
  /** The tiles it covers right now, for draw order against furniture. */
  cells: Cell[]
}

interface Walk {
  cell: Cell
  /** Facing while standing (down-left after a mood change). */
  facing: Facing
  /** Steps still to take; the first one is in progress. */
  path: Facing[]
  /** Quarter-second steps taken across the current tile. */
  sub: number
}

const stepFrom = (cell: Cell, f: Facing): Cell => [cell[0] + STEPS[f][0], cell[1] + STEPS[f][1]]

/** Stops a walk, settling on whichever tile the slime is closer to. */
function settle(w: Walk, facing: Facing): Walk {
  const cell = w.path.length > 0 && w.sub >= SUB_STEPS / 2 ? stepFrom(w.cell, w.path[0]) : w.cell
  return { cell, facing, path: [], sub: 0 }
}

/**
 * Animates the slime and walks it now and then: it stands still for a random 1 to 2 minutes,
 * then wanders 4 tiles, each in a random direction. Whenever its expression changes it stops and
 * faces down-left, towards the player. It only walks while the timer runs (`walkAllowed`), and
 * never while gifting. It also blinks every 3 to 6 seconds while idle or happy. Reduced motion:
 * no walking, no blinking and no frame swap.
 */
export function useSlime(placements: readonly Placement[], mood: Mood, worn: readonly string[], active: boolean, walkAllowed: boolean): SlimeView {
  const [reduced] = useState(prefersReducedMotion)
  const [frame, setFrame] = useState<Frame>(1)
  const [blinking, setBlinking] = useState(false)
  const [variant, setVariant] = useState<SlimeVariant>(() => ({ idleMouth: 'happy', angryMouth: pick(ANGRY_MOUTHS) }))
  const [walk, setWalk] = useState<Walk>(() => ({ cell: slimeCell(placements), facing: 'downLeft', path: [], sub: 0 }))
  const placementsRef = useRef(placements)
  placementsRef.current = placements
  const canWalk = active && walkAllowed && !reduced && mood !== 'gifting'
  const walking = walk.path.length > 0

  // 1 s beat for frames 1 and 2.
  useEffect(() => {
    if (reduced || !active) return
    const id = setInterval(() => setFrame((f) => (f === 1 ? 2 : 1)), FRAME_MS)
    return () => clearInterval(id)
  }, [reduced, active])

  // Blink now and then while idle or happy: eyes shut for a moment, then a new random wait.
  useEffect(() => {
    if (reduced || !active || !canBlink(mood)) return
    let wait: ReturnType<typeof setTimeout>
    let hold: ReturnType<typeof setTimeout>
    const schedule = () => {
      wait = setTimeout(() => {
        setBlinking(true)
        hold = setTimeout(() => {
          setBlinking(false)
          schedule()
        }, BLINK_HOLD_MS)
      }, nextBlinkDelay(Math.random))
    }
    schedule()
    return () => {
      clearTimeout(wait)
      clearTimeout(hold)
      setBlinking(false)
    }
  }, [reduced, active, mood])

  // New random mouth when a mood starts. Idle starts smiling, then re-picks every 1 to 2 minutes,
  // happy most of the time.
  useEffect(() => {
    if (mood === 'angry') setVariant((v) => ({ ...v, angryMouth: pick(ANGRY_MOUTHS) }))
    if (mood !== 'idle') return
    setVariant((v) => ({ ...v, idleMouth: 'happy' }))
    let id: ReturnType<typeof setTimeout>
    const swap = () => {
      id = setTimeout(() => {
        setVariant((v) => ({ ...v, idleMouth: pickIdleMouth(Math.random) }))
        swap()
      }, IDLE_SWAP_MIN_MS + Math.random() * (IDLE_SWAP_MAX_MS - IDLE_SWAP_MIN_MS))
    }
    swap()
    return () => clearTimeout(id)
  }, [mood])

  // Every expression change: stop and face down-left. (The wait for the next walk restarts too,
  // because this changes `walk` while it is standing.)
  const firstMood = useRef(true)
  useEffect(() => {
    if (firstMood.current) {
      firstMood.current = false
      return
    }
    setWalk((w) => settle(w, 'downLeft'))
  }, [mood])

  // Furniture moved onto the slime: put it on the nearest free tile.
  useEffect(() => {
    setWalk((w) => (walkable(placements, w.cell) ? w : { cell: slimeCell(placements), facing: w.facing, path: [], sub: 0 }))
  }, [placements])

  // Not allowed to walk (editing, desktop, gifting, reduced motion): stop where it is.
  useEffect(() => {
    if (!canWalk) setWalk((w) => (w.path.length > 0 ? settle(w, w.facing) : w))
  }, [canWalk])

  // Standing: start the next walk after a random 1 to 2 minutes.
  useEffect(() => {
    if (!canWalk || walking) return
    const id = setTimeout(() => {
      setWalk((w) => (w.path.length > 0 ? w : { ...w, path: planWalk(placementsRef.current, w.cell, Math.random), sub: 0 }))
    }, nextWalkDelay(Math.random))
    return () => clearTimeout(id)
  }, [canWalk, walking, walk.cell, walk.facing])

  // Walking: each tile takes 4 quarter-second steps.
  useEffect(() => {
    if (!canWalk || !walking) return
    const id = setInterval(() => {
      setWalk((w) => {
        if (w.path.length === 0) return w
        const [step, ...rest] = w.path
        const next = stepFrom(w.cell, step)
        if (!walkable(placementsRef.current, next)) return { ...w, path: [], sub: 0 } // furniture appeared
        if (w.sub + 1 < SUB_STEPS) return { ...w, sub: w.sub + 1 }
        return { cell: next, facing: step, path: rest, sub: 0 }
      })
    }, SUB_STEP_MS)
    return () => clearInterval(id)
  }, [canWalk, walking])

  const step = walk.path[0]
  const target = step ? stepFrom(walk.cell, step) : walk.cell
  const t = step ? walk.sub / SUB_STEPS : 0
  return {
    look: slimeLayers(mood, step ?? walk.facing, reduced ? 1 : frame, variant, worn, false, blinking),
    gx: walk.cell[0] + (target[0] - walk.cell[0]) * t + 0.5,
    gy: walk.cell[1] + (target[1] - walk.cell[1]) * t + 0.5,
    cells: step ? [walk.cell, target] : [walk.cell],
  }
}
