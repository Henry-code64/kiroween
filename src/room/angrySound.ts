/**
 * The angry slime's growl, made with the Web Audio API in code: no audio file is loaded.
 * Browsers only allow sound after the user has clicked or pressed a key on the page, so
 * `prepareAngrySound` waits for the first one and unlocks audio then. Until that happens,
 * `playAngrySound` stays silent.
 */
let ctx: AudioContext | null = null
let prepared = false

function unlock() {
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
  } catch {
    ctx = null // no Web Audio: the slime is angry without sound
  }
}

/** Call once on page load. Audio unlocks on the user's first click, tap or key press. */
export function prepareAngrySound(): void {
  if (prepared || typeof window === 'undefined') return
  prepared = true
  const once = () => {
    unlock()
    window.removeEventListener('pointerdown', once)
    window.removeEventListener('keydown', once)
  }
  window.addEventListener('pointerdown', once)
  window.addEventListener('keydown', once)
}

/** A short, low growl: about 0.7 s, falling in pitch, at a moderate volume. */
export function playAngrySound(): void {
  if (!ctx || ctx.state !== 'running') return
  const t = ctx.currentTime
  const out = ctx.createGain()
  out.gain.setValueAtTime(0, t)
  out.gain.linearRampToValueAtTime(0.18, t + 0.03)
  out.gain.setValueAtTime(0.18, t + 0.45)
  out.gain.linearRampToValueAtTime(0, t + 0.7)

  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 900

  // The growl: a buzzy tone falling from 150 Hz to 85 Hz.
  const tone = ctx.createOscillator()
  tone.type = 'sawtooth'
  tone.frequency.setValueAtTime(150, t)
  tone.frequency.exponentialRampToValueAtTime(85, t + 0.7)

  // The rumble: the volume wobbles 28 times a second, which makes it sound like "grrr".
  const rumble = ctx.createGain()
  rumble.gain.value = 0.6
  const lfo = ctx.createOscillator()
  lfo.type = 'square'
  lfo.frequency.value = 28
  const depth = ctx.createGain()
  depth.gain.value = 0.4
  lfo.connect(depth).connect(rumble.gain)

  tone.connect(rumble).connect(filter).connect(out).connect(ctx.destination)
  tone.start(t)
  lfo.start(t)
  tone.stop(t + 0.75)
  lfo.stop(t + 0.75)
  tone.onended = () => out.disconnect()
}
