/**
 * Turns Teachable Machine pose predictions into a focus state. Pure: the camera, the model and
 * the clock live in `src/room/focusDetector.ts`.
 */
export const FOCUS_STATES = ['focused', 'looking away', 'away'] as const
export type FocusState = (typeof FOCUS_STATES)[number]

export interface Prediction {
  className: string
  probability: number
}

/** A class must reach this probability to count. Weaker frames are ignored. */
export const CONFIDENCE_THRESHOLD = 0.7
/** Below this PoseNet score (average keypoint confidence) nobody is in front of the camera. */
export const AWAY_POSE_SCORE = 0.2
/** A new state must be read this many frames in a row before it is shown (stops flicker). */
export const FRAMES_TO_SWITCH = 3

/** Model labels (from `public/models/focus/metadata.json`) that mean the player is studying. */
const FOCUSED_LABELS = new Set(['study 1', 'thinking', 'thinking 2', 'study left hand', 'think left hand'])
const LOOKING_AWAY_LABELS = new Set(['distracted'])

/** Maps one model label to a focus state. Labels are trimmed; unknown labels give null. */
export function labelToFocus(label: string): FocusState | null {
  const l = label.trim()
  if (FOCUSED_LABELS.has(l)) return 'focused'
  if (LOOKING_AWAY_LABELS.has(l)) return 'looking away'
  return null
}

/**
 * Reads one frame. `poseScore` is null when PoseNet found no pose. Returns null when the frame
 * is too unsure to use, so the shown state stays as it was.
 */
export function readFrame(predictions: readonly Prediction[], poseScore: number | null): FocusState | null {
  if (poseScore === null || !Number.isFinite(poseScore) || poseScore < AWAY_POSE_SCORE) return 'away'
  // The model has five "studying" labels and one "distracted": add up each state's labels, or a
  // clearly studying player whose confidence is spread over several study labels never counts.
  const total = new Map<FocusState, number>()
  for (const p of predictions) {
    const state = labelToFocus(p.className)
    if (state && Number.isFinite(p.probability) && p.probability > 0) total.set(state, (total.get(state) ?? 0) + p.probability)
  }
  let best: FocusState | null = null
  for (const [state, sum] of total) if (best === null || sum > (total.get(best) ?? 0)) best = state
  return best !== null && (total.get(best) ?? 0) >= CONFIDENCE_THRESHOLD ? best : null
}

export interface FocusTracker {
  /** The state shown to the player. Null until the first stable reading. */
  state: FocusState | null
  /** The reading that is trying to replace `state`, and for how many frames in a row. */
  candidate: FocusState | null
  streak: number
}

export function initFocusTracker(): FocusTracker {
  return { state: null, candidate: null, streak: 0 }
}

/** Feeds one frame reading. Null readings change nothing. */
export function stepFocus(tracker: FocusTracker, reading: FocusState | null): FocusTracker {
  if (reading === null) return tracker
  if (reading === tracker.state) return { state: tracker.state, candidate: null, streak: 0 }
  const streak = reading === tracker.candidate ? tracker.streak + 1 : 1
  if (streak >= FRAMES_TO_SWITCH) return { state: reading, candidate: null, streak: 0 }
  return { state: tracker.state, candidate: reading, streak }
}
