// Quiet ambient pad made with Web Audio only. No audio files.
const MAX_GAIN = 0.05
const CHORD_SECONDS = 8
const FADE_SECONDS = 1

// Soft minor chords (Hz): Am, Fmaj7-ish, Dm, Em.
const CHORDS: number[][] = [
  [110, 164.81, 220],
  [87.31, 130.81, 220],
  [73.42, 110, 174.61],
  [82.41, 123.47, 196],
]

/** Starts the pad and returns a function that fades it out and closes the audio context. */
export function startFocusMusic(): () => void {
  const Ctor: typeof AudioContext | undefined =
    typeof AudioContext === 'undefined' ? undefined : AudioContext
  if (!Ctor) return () => {}
  const ctx = new Ctor()
  void ctx.resume?.()

  const master = ctx.createGain()
  master.gain.setValueAtTime(0, ctx.currentTime)
  master.gain.linearRampToValueAtTime(MAX_GAIN, ctx.currentTime + FADE_SECONDS)

  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(500, ctx.currentTime)
  filter.connect(master)
  master.connect(ctx.destination)

  const oscs = CHORDS[0].map((hz, i) => {
    const osc = ctx.createOscillator()
    osc.type = i === 0 ? 'triangle' : 'sine'
    osc.frequency.setValueAtTime(hz, ctx.currentTime)
    osc.connect(filter)
    osc.start()
    return osc
  })

  // Slow filter sweep: up and down over one chord each.
  const sweep = (index: number) => {
    const t = ctx.currentTime
    filter.frequency.setTargetAtTime(index % 2 === 0 ? 900 : 450, t, CHORD_SECONDS / 3)
  }
  sweep(0)

  let chord = 0
  const timer = setInterval(() => {
    chord = (chord + 1) % CHORDS.length
    const t = ctx.currentTime
    oscs.forEach((osc, i) => osc.frequency.setTargetAtTime(CHORDS[chord][i], t, 1.5))
    sweep(chord)
  }, CHORD_SECONDS * 1000)

  let stopped = false
  return () => {
    if (stopped) return
    stopped = true
    clearInterval(timer)
    const t = ctx.currentTime
    master.gain.cancelScheduledValues(t)
    master.gain.setValueAtTime(MAX_GAIN, t)
    master.gain.linearRampToValueAtTime(0, t + FADE_SECONDS)
    setTimeout(() => {
      oscs.forEach((o) => o.stop())
      void ctx.close()
    }, FADE_SECONDS * 1000 + 100)
  }
}
