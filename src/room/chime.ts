let ctx: AudioContext | undefined

/**
 * A soft two-note chime made with Web Audio, so there is no audio file to license.
 * Low volume, fades in and out, no sudden loud start.
 */
export function playChime(): void {
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
    const start = ctx.currentTime
    ;[660, 880].forEach((freq, i) => {
      const t = start + i * 0.28
      const osc = ctx!.createOscillator()
      const gain = ctx!.createGain()
      osc.type = 'sine'
      osc.frequency.value = freq
      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.linearRampToValueAtTime(0.12, t + 0.04)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.9)
      osc.connect(gain).connect(ctx!.destination)
      osc.start(t)
      osc.stop(t + 0.95)
    })
  } catch {
    // No audio device or blocked: the bubble and notification still show.
  }
}
