# Focus music: tasks

**M1. Music picker with four sounds** (R1, R2, R3)
- Status: done (run 20261204-165129)
- Status: pending
- Agent: frontend
- Files: `src/pages/focusMusic.ts`, `src/pages/TimerPanel.tsx`, `src/pages/demoScope.test.ts`
- Do: Rewrite `focusMusic.ts` to export `type MusicChoice = 'off' | 'rain' | 'lofi' | 'brown' | 'musicbox'`, `MUSIC_CHOICES` (value and label: Off, Rain, Lofi keys, Brown noise, Music box) and `playMusic(choice): () => void` (stop function with a 0.5 s fade that then closes the context). Sounds, all Web Audio, master gain 0.06 or less:
  - Rain: looping white-noise buffer through a band-pass around 1200 Hz, plus soft random drop clicks (short filtered noise bursts) a few times a second.
  - Lofi keys: a slow progression (Am7, Dmaj7, Gmaj7, Cmaj7, two seconds each, about 70 bpm feel) played as soft electric-piano notes (sine plus a quiet octave sine, 10 ms attack, 1.5 s exponential decay), with a little low-passed noise as vinyl hiss. Each note is its own oscillator that starts and stops; never change a playing oscillator's frequency.
  - Brown noise: a looping brown-noise buffer (integrated white noise) through a low-pass at 500 Hz.
  - Music box: a gentle minor arpeggio (A minor pentatonic, one note every 450 ms) of triangle notes with 5 ms attack and 1.2 s decay, for a spooky feel.
  In `TimerPanel.tsx`, replace the on and off toggle with a labelled `<select>` "Focus music" listing `MUSIC_CHOICES`, default Off and not saved; changing it stops the old sound and plays the new one; unmount stops it. Keep the audio allow list in `demoScope.test.ts` pointing at `focusMusic.ts`.
- Check: `npm test` and `npm run build` pass.
