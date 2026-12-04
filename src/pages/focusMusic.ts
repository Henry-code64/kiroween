// Quiet focus sounds made with Web Audio only. No audio files.
export type MusicChoice = 'off' | 'rain' | 'lofi' | 'brown' | 'musicbox'

export const MUSIC_CHOICES: { value: MusicChoice; label: string }[] = [
  { value: 'off', label: 'Off' },
  { value: 'rain', label: 'Rain' },
  { value: 'lofi', label: 'Lofi keys' },
  { value: 'brown', label: 'Brown noise' },
  { value: 'musicbox', label: 'Music box' },
]

const MAX_GAIN = 0.06
const FADE_IN_SECONDS = 1
const FADE_OUT_SECONDS = 0.5

// Lofi: Am7, Dmaj7, Gmaj7, Cmaj7 (Hz), two seconds each.
const LOFI_CHORDS: number[][] = [
  [220, 261.63, 329.63, 392],
  [146.83, 185, 220, 277.18],
  [196, 246.94, 293.66, 369.99],
  [130.81, 164.81, 196, 246.94],
]
// Music box: A minor pentatonic (A4 C5 D5 E5 G5 A5).
const BOX_NOTES = [440, 523.25, 587.33, 659.25, 783.99, 880]
const BOX_PATTERN = [0, 2, 3, 4, 3, 2, 1, 3, 5, 3, 2, 0]

type Cleanup = () => void

/** Starts a sound and returns a function that fades it out (0.5 s) and then closes the context. */
export function playMusic(choice: MusicChoice): () => void {
  if (choice === 'off') return () => {}
  const Ctor: typeof AudioContext | undefined =
    typeof AudioContext === 'undefined' ? undefined : AudioContext
  if (!Ctor) return () => {}
  const ctx = new Ctor()
  void ctx.resume?.()

  const master = ctx.createGain()
  master.gain.setValueAtTime(0, ctx.currentTime)
  master.gain.linearRampToValueAtTime(MAX_GAIN, ctx.currentTime + FADE_IN_SECONDS)
  master.connect(ctx.destination)

  const cleanups: Cleanup[] = []
  const noise = (seconds: number, brown: boolean) => {
    const length = Math.floor(ctx.sampleRate * seconds)
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    let last = 0
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1
      if (brown) {
        last = (last + 0.02 * white) / 1.02
        data[i] = last * 3.5
      } else {
        data[i] = white
      }
    }
    return buffer
  }
  const loopNoise = (brown: boolean, type: BiquadFilterType, hz: number, level: number, to: AudioNode) => {
    const src = ctx.createBufferSource()
    src.buffer = noise(2, brown)
    src.loop = true
    const filter = ctx.createBiquadFilter()
    filter.type = type
    filter.frequency.setValueAtTime(hz, ctx.currentTime)
    const g = ctx.createGain()
    g.gain.setValueAtTime(level, ctx.currentTime)
    src.connect(filter)
    filter.connect(g)
    g.connect(to)
    src.start()
    cleanups.push(() => src.stop())
  }
  // One note = its own oscillator that starts and stops. Its frequency is never changed later.
  const note = (type: OscillatorType, hz: number, level: number, attack: number, decay: number) => {
    const t = ctx.currentTime
    const osc = ctx.createOscillator()
    osc.type = type
    osc.frequency.setValueAtTime(hz, t)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(level, t + attack)
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay)
    osc.connect(g)
    g.connect(master)
    osc.start(t)
    osc.stop(t + attack + decay + 0.05)
  }

  if (choice === 'brown') {
    loopNoise(true, 'lowpass', 500, 1, master)
  } else if (choice === 'rain') {
    loopNoise(false, 'bandpass', 1200, 0.6, master)
    const drops = setInterval(() => {
      const t = ctx.currentTime
      const src = ctx.createBufferSource()
      src.buffer = noise(0.03, false)
      const filter = ctx.createBiquadFilter()
      filter.type = 'bandpass'
      filter.frequency.setValueAtTime(2000 + Math.random() * 3000, t)
      const g = ctx.createGain()
      g.gain.setValueAtTime(0.5, t)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03)
      src.connect(filter)
      filter.connect(g)
      g.connect(master)
      src.start(t)
    }, 250)
    cleanups.push(() => clearInterval(drops))
  } else if (choice === 'lofi') {
    loopNoise(false, 'lowpass', 3000, 0.03, master) // vinyl hiss
    let beat = 0
    const play = () => {
      const chord = LOFI_CHORDS[Math.floor(beat / 4) % LOFI_CHORDS.length]
      const hz = chord[beat % 4]
      note('sine', hz, 0.5, 0.01, 1.5)
      note('sine', hz * 2, 0.12, 0.01, 1.5)
      beat++
    }
    play()
    const keys = setInterval(play, 500)
    cleanups.push(() => clearInterval(keys))
  } else {
    let step = 0
    const play = () => {
      note('triangle', BOX_NOTES[BOX_PATTERN[step % BOX_PATTERN.length]], 0.6, 0.005, 1.2)
      step++
    }
    play()
    const box = setInterval(play, 450)
    cleanups.push(() => clearInterval(box))
  }

  let stopped = false
  return () => {
    if (stopped) return
    stopped = true
    const t = ctx.currentTime
    master.gain.cancelScheduledValues(t)
    master.gain.setValueAtTime(MAX_GAIN, t)
    master.gain.linearRampToValueAtTime(0, t + FADE_OUT_SECONDS)
    setTimeout(() => {
      cleanups.forEach((c) => {
        try {
          c()
        } catch {
          // already stopped
        }
      })
      void ctx.close()
    }, FADE_OUT_SECONDS * 1000 + 50)
  }
}
