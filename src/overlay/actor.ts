import { clampBoxToArea, fallStep, groundFor } from '../core/drag'
import { doorFeet, doorOutsideFeet, feetToPos, logicalSize, posToFeet, restFeet, roomPointToLogical, roomRect, screenCentre, SLIME_SIZE, studySpot } from '../core/overlayLayout'
import type { Placement } from '../core/room'
import { initWander, isWalking, stepWander, wanderFeet } from '../core/roomWander'
import type { WanderState } from '../core/roomWander'
import type { WorkSize } from '../core/overlayLayout'
import { wantsRoom } from '../core/petState'
import type { PetState } from '../core/petState'
import { makeRng } from '../core/rng'
import { INITIAL_TRIP, stepTrip, tripPath, tripScale } from '../core/roomTrip'
import type { TripState } from '../core/roomTrip'
import { SPEED_ANGRY, SPEED_ROAM, SPEED_STUDY_ROAM, stepRoam } from '../core/roam'
import type { Facing, Rect, Vec } from '../core/roam'
import { faceDown, moveFacing } from '../core/overlayFacing'
import { faceFor } from '../core/overlayLook'
import type { FaceKind } from '../core/overlayLook'
import type { Facing as SlimeFacing } from '../core/slime'

export const HAPPY_MS = 1500
export const DIZZY_MS = 2000
const DIZZY_SPIN_MS = 150
const GO_HOME_SPEED = 55
const DOOR_REACH = 1.5

export interface Pose {
  feet: Vec
  scale: number
  facing: Facing
  /** Drawn on the room canvas instead of the stage (asleep inside). */
  inside: boolean
  sitting: boolean
  sleeping: boolean
  hop: boolean
  /** Art facing for `overlayLook`. */
  look: SlimeFacing
  faceKind: FaceKind
  held: boolean
}

/**
 * What the overlay slime is doing. No DOM here: time and randomness come in, so it can be tested.
 * It owns the slime's movement; the website (M2) only says which state the pet is in.
 */
export class SlimeActor {
  work: WorkSize
  pos: Vec
  facing: Facing = 1
  trip: TripState = INITIAL_TRIP
  view: { state: PetState; colour: string; roamWhileStudying: boolean } = { state: 'walk', colour: 'green', roamWhileStudying: false }
  held = false
  /** No walking, hopping, spinning or trip animation (prefers-reduced-motion). */
  reducedMotion = false
  /** Last real art direction; `pose()` may show a front view instead. */
  look: SlimeFacing = 'downLeft'
  /** Home was requested: go into the room and stay there. */
  goHome = false
  /** Set once the slime is inside after a home request, until `comeOut`. */
  atHome = false

  private wander: WanderState | null = null
  private placements: readonly Placement[] = []
  private target: Vec | null = null
  private pauseLeft = 0
  private falling: { vy: number } | null = null
  private grabOffset: Vec = { x: 0, y: 0 }
  private reaction: { kind: 'happy' | 'dizzy'; until: number } | null = null
  private moved = false
  private rng: () => number
  private onHome: () => void

  constructor(work: WorkSize, seed: number, onHome: () => void) {
    this.work = work
    this.rng = makeRng(seed)
    this.onHome = onHome
    const l = logicalSize(work)
    this.pos = clampBoxToArea({ x: 0, y: 0, w: l.w, h: l.h }, { x: l.w * 0.3, y: l.h * 0.4 }, SLIME_SIZE)
  }

  // ---------- layout ----------
  private bounds(): Rect {
    const l = logicalSize(this.work)
    return { x: 0, y: 0, w: l.w, h: l.h }
  }

  setWork(work: WorkSize): void {
    this.work = work
    this.pos = clampBoxToArea(this.bounds(), this.pos, SLIME_SIZE)
    this.target = null
  }

  // ---------- state ----------
  effectiveState(now: number): PetState {
    if (this.held) return 'held'
    if (this.reaction && now < this.reaction.until) return this.reaction.kind
    if (this.goHome) return 'rest'
    return this.view.state
  }

  react(kind: 'happy' | 'dizzy', now: number, ms = kind === 'happy' ? HAPPY_MS : DIZZY_MS): void {
    if (this.trip.phase === 'inside') return
    this.reaction = { kind, until: now + ms }
  }

  isReacting(now: number, kind?: 'happy' | 'dizzy'): boolean {
    return !!this.reaction && now < this.reaction.until && (!kind || this.reaction.kind === kind)
  }

  /** The room's placed items, so the slime walks around the furniture. */
  setPlacements(placed: readonly Placement[]): void {
    this.placements = placed
  }

  /** True while the slime wanders inside the room (not asleep at home, not reduced motion). */
  private wandering(): boolean {
    return this.trip.phase !== 'outside' && !this.reducedMotion && !this.goHome
  }

  /** Feet inside the room, in logical pixels: the wander position, or the resting spot. */
  private insideFeet(): Vec {
    if (!this.wandering() || !this.wander) return restFeet(this.work)
    return roomPointToLogical(this.work, wanderFeet(this.wander))
  }

  setView(state: PetState): void {
    if (state === this.view.state) return
    this.view.state = state
    this.target = null
  }

  sendHome(): void {
    this.goHome = true
    this.atHome = false
    this.target = null
  }

  comeOut(): void {
    this.goHome = false
    this.atHome = false
  }

  // ---------- dragging ----------
  /** Slime box (logical px) so the page can hit-test it. Null when it is in the room. */
  box(): Rect | null {
    if (this.trip.phase === 'inside') return null
    const p = this.pose(0)
    const s = SLIME_SIZE
    return { x: p.feet.x - (s.w * p.scale) / 2, y: p.feet.y - s.h * p.scale, w: s.w * p.scale, h: s.h * p.scale }
  }

  grab(pointer: Vec): boolean {
    if (this.trip.phase !== 'outside') return false
    this.held = true
    this.falling = null
    this.target = null
    this.grabOffset = { x: pointer.x - this.pos.x, y: pointer.y - this.pos.y }
    return true
  }

  dragTo(pointer: Vec): void {
    if (!this.held) return
    this.pos = clampBoxToArea(this.bounds(), { x: pointer.x - this.grabOffset.x, y: pointer.y - this.grabOffset.y }, SLIME_SIZE)
  }

  drop(): void {
    if (!this.held) return
    this.held = false
    this.falling = { vy: 0 }
  }

  // ---------- update ----------
  update(dt: number, now: number): void {
    const before = this.pos
    const wasOutside = this.trip.phase === 'outside'
    this.step(dt, now)
    if (wasOutside && this.trip.phase === 'outside' && this.moved && !this.falling && !this.held) {
      this.look = moveFacing(this.pos.x - before.x, this.pos.y - before.y, this.look)
    }
  }

  private step(dt: number, now: number): void {
    this.moved = false
    if (this.reaction && now >= this.reaction.until) this.reaction = null
    if (this.held) return
    const room = roomRect(this.work)
    const state = this.effectiveState(now)

    if (this.reducedMotion) {
      this.stepReduced(state, now, room)
      return
    }

    if (this.falling) {
      const ground = groundFor(this.bounds(), [room], this.pos, SLIME_SIZE)
      const r = fallStep(this.pos.y, ground, this.falling.vy, dt)
      this.pos = { x: this.pos.x, y: r.y }
      this.moved = true
      this.falling = r.y >= ground ? null : { vy: r.vy }
      return
    }

    const wants = wantsRoom(state) && !this.reaction
    const door = doorOutsideFeet(this.work)

    if (this.trip.phase === 'entering' || this.trip.phase === 'leaving') {
      if (!this.wander) this.wander = initWander(this.placements, this.rng)
      this.trip = stepTrip(this.trip, wants, false, dt)
      if (this.trip.phase === 'outside') this.pos = feetToPos(door) // finished leaving
      this.moved = true
      return
    }
    if (this.trip.phase === 'inside') {
      if (this.wandering()) {
        this.wander = stepWander(this.wander ?? initWander(this.placements, this.rng), this.placements, dt * 1000, this.rng)
        this.moved = isWalking(this.wander)
      }
      this.trip = stepTrip(this.trip, wantsRoom(this.effectiveState(now)), false, dt)
      if (this.goHome && this.trip.phase === 'inside' && !this.atHome) {
        this.atHome = true
        this.onHome()
      }
      return
    }

    // outside
    const feet = posToFeet(this.pos)
    const atDoor = Math.hypot(feet.x - door.x, feet.y - door.y) <= DOOR_REACH
    if (wants) {
      if (atDoor) {
        this.pos = feetToPos(door)
        this.trip = stepTrip(this.trip, true, true, dt)
        return
      }
      this.walk('rest', feetToPos(door), GO_HOME_SPEED, dt, room)
      return
    }
    switch (state) {
      case 'study':
        if (this.view.roamWhileStudying) this.walk('walk', null, SPEED_STUDY_ROAM, dt, room)
        else this.walk('study', studySpot(this.work), SPEED_ROAM, dt, room)
        break
      case 'angry':
        this.walk('angry', screenCentre(this.work), SPEED_ANGRY, dt, room)
        break
      case 'idle':
      case 'walk':
        this.walk('walk', null, SPEED_ROAM, dt, room)
        break
      default:
        break
    }
  }

  /** Reduced motion: jump straight to where the slime would end up. */
  private stepReduced(state: PetState, now: number, room: Rect): void {
    const door = feetToPos(doorOutsideFeet(this.work))
    const place = (p: Vec) => {
      this.pos = clampBoxToArea(this.bounds(), p, SLIME_SIZE)
      this.target = null
    }
    if (this.falling) {
      this.pos = { x: this.pos.x, y: groundFor(this.bounds(), [room], this.pos, SLIME_SIZE) }
      this.falling = null
      return
    }
    const wants = wantsRoom(state) && !this.reaction
    switch (this.trip.phase) {
      case 'entering':
        this.trip = { phase: 'inside', progress: 0 }
        return
      case 'leaving':
        this.trip = INITIAL_TRIP
        place(door)
        return
      case 'inside':
        if (!wantsRoom(this.effectiveState(now))) {
          this.trip = INITIAL_TRIP
          place(door)
        } else if (this.goHome && !this.atHome) {
          this.atHome = true
          this.onHome()
        }
        return
      default:
        break
    }
    if (wants) {
      place(door)
      this.trip = { phase: 'inside', progress: 0 }
      return
    }
    if (state === 'study' && !this.view.roamWhileStudying) place(studySpot(this.work))
    else if (state === 'angry') place(screenCentre(this.work))
  }

  private walk(state: PetState, target: Vec | null, speed: number, dt: number, room: Rect): void {
    if (target) this.target = target
    const r = stepRoam({
      bounds: this.bounds(),
      obstacles: [room],
      size: SLIME_SIZE,
      pos: this.pos,
      facing: this.facing,
      target: this.target,
      state,
      speed,
      dt,
      rng: this.rng,
      pauseLeft: this.pauseLeft,
    })
    this.pos = r.pos
    this.facing = r.facing
    this.target = r.target
    this.pauseLeft = r.pauseLeft
    this.moved = r.moved
  }

  /** True when something on screen is changing, so the page draws often. */
  animating(now: number): boolean {
    if (this.held || this.falling || this.moved) return true
    if (this.trip.phase === 'entering' || this.trip.phase === 'leaving') return true
    return this.isReacting(now)
  }

  // ---------- drawing ----------
  pose(now: number): Pose {
    const state = this.effectiveState(now)
    const door = doorFeet(this.work)
    const out = doorOutsideFeet(this.work)
    const rest = this.insideFeet()
    const lerp = (a: Vec, b: Vec, t: number): Vec => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })

    let feet = posToFeet(this.pos)
    const scale = tripScale(this.trip)
    const path = tripPath(this.trip)
    const inside = this.trip.phase === 'inside'
    if (this.trip.phase === 'entering' || this.trip.phase === 'leaving') {
      feet = path <= 1 ? lerp(out, door, path) : lerp(door, rest, path - 1)
    } else if (inside) {
      feet = rest
    }

    let facing = this.facing
    if (state === 'dizzy' && !this.reducedMotion) facing = Math.floor(now / DIZZY_SPIN_MS) % 2 === 0 ? 1 : -1
    if (state === 'angry' && !this.target) facing = 1 // facing the user, front view

    const sleeping = inside && !this.wandering()
    const sitting = state === 'sad' || (state === 'study' && !this.moved && !this.view.roamWhileStudying)
    const hop = !this.reducedMotion && ((this.moved && !this.falling && this.trip.phase === 'outside') || state === 'happy')

    let look: SlimeFacing = this.look
    if (this.trip.phase === 'entering' || this.trip.phase === 'leaving') {
      const entering = this.trip.phase === 'entering'
      const first = path <= 1 // the segment outside <-> door
      const from = first ? out : door
      const to = first ? door : rest
      look = entering ? moveFacing(to.x - from.x, to.y - from.y, look) : moveFacing(from.x - to.x, from.y - to.y, look)
    } else if (inside && !sleeping && this.wander && isWalking(this.wander)) {
      look = this.wander.facing
    } else if (inside || state === 'held' || state === 'happy' || state === 'sad' || (state === 'angry' && !this.target)) {
      look = faceDown(look)
    } else if (state === 'dizzy') {
      look = this.reducedMotion ? faceDown(look) : Math.floor(now / DIZZY_SPIN_MS) % 2 === 0 ? 'downLeft' : 'downRight'
    }
    const faceKind: FaceKind = sleeping || (this.trip.phase === 'entering' && path > 1.5) ? 'closed' : faceFor(state)
    return {
      feet,
      scale,
      facing,
      inside,
      sitting,
      sleeping,
      hop,
      look,
      faceKind,
      held: state === 'held',
    }
  }
}
