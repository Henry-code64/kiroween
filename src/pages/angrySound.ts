const STEP_S = 0.15
const HIGH_HZ = 220
const LOW_HZ = 165
const VOLUME = 0.12
const RAMP_S = 0.04

let ctx: AudioContext | null = null
let ctxCtor: typeof AudioContext | null = null

function getContext(): AudioContext | null {
  const Ctor = (globalThis as { AudioContext?: typeof AudioContext }).AudioContext
  if (!Ctor) return null
  if (!ctx || ctxCtor !== Ctor) {
    ctx = new Ctor()
    ctxCtor = Ctor
  }
  return ctx
}

/** Plays a short two-step tone. Returns a function that stops it. Never throws. */
export function playAngryTone(): () => void {
  let stopped = false
  let osc: OscillatorNode | null = null
  let gain: GainNode | null = null

  const stop = () => {
    if (stopped) return
    stopped = true
    try {
      osc?.stop()
    } catch {
      // already stopped or never started
    }
    try {
      osc?.disconnect()
      gain?.disconnect()
    } catch {
      // nothing to disconnect
    }
  }

  const start = (audio: AudioContext) => {
    if (stopped) return
    try {
      const t0 = audio.currentTime
      const end = t0 + STEP_S * 2
      osc = audio.createOscillator()
      gain = audio.createGain()
      osc.type = 'square'
      osc.frequency.setValueAtTime(HIGH_HZ, t0)
      osc.frequency.setValueAtTime(LOW_HZ, t0 + STEP_S)
      gain.gain.setValueAtTime(VOLUME, t0)
      gain.gain.setValueAtTime(VOLUME, end - RAMP_S)
      gain.gain.linearRampToValueAtTime(0, end)
      osc.connect(gain)
      gain.connect(audio.destination)
      osc.start(t0)
      osc.stop(end)
    } catch {
      // audio is a bonus, never an error
    }
  }

  try {
    const audio = getContext()
    if (!audio) return stop
    if (audio.state === 'suspended') {
      audio.resume().then(() => start(audio), () => {})
    } else {
      start(audio)
    }
  } catch {
    // ignore
  }
  return stop
}
