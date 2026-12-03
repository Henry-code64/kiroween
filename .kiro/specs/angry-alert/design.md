# Angry alert: design

Owner's idea (2026-12-03): when the slime turns angry, the screen shakes once and a short tone plays. If the player is not back within 10 seconds, both play once more, then not again until the slime next turns angry.

This changes what the player sees and hears, so it needs UI work. It stays inside `design.md` (steering), `product.md` (the MUST list) and the safety rules (no flashing). It adds no new component, colour, font, asset or setting.

## Direction

The alert is a nudge, not a punishment. The slime is already the message (ember eyes, room dims to 70%). The shake and the tone add weight to that, once or twice, then they leave the player alone. Everything the alert says by shake or sound must also be readable as text, because the shake is off with reduced motion and the sound may be off or unheard.

Not the Home page layout, the room canvas drawing, the timer, the Shop, the nav or any token. Nothing moves in the Shop.

## What shakes

Shake `.hero` on the Home page (the panel that holds the room and the timer). Reasons:
- It is the whole "screen" the player is looking at while studying: room, readout and buttons move together, so the shake reads as one event.
- `.hero` sits inside the padded `.home` column, so a few px of movement cannot cause a horizontal scrollbar.
- The nav, the confirm dialog (`.confirm`, fixed) and the account dialog stay still, so the dialog's focus ring and text never jump while someone is reading them.

Do not shake `body`, `html` or `.room-stage`. `.room-stage` already uses `.lunge` and `.dim`, and a transform there would fight the canvas scale.

## Class and CSS (for `src/styles/motion.css`, later layer)

One flat class, `.shake`, set on `.hero`. Put it in the `motion` layer next to `.lunge`.

```css
/* Angry alert: one shake, 400ms, 4px, four hard steps. Position only, no colour or brightness change. */
.shake {
  animation: shake 400ms steps(1) both;
}

@keyframes shake {
  0%   { transform: translateX(-4px); }
  25%  { transform: translateX(4px); }
  50%  { transform: translateX(-4px); }
  75%  { transform: translateX(2px); }
  100% { transform: translateX(0); }
}
```

In the existing reduced-motion block, add `.shake` to the list that gets `animation: none`:

```css
@media (prefers-reduced-motion: reduce) {
  .intro .room-canvas,
  .lunge .room-canvas,
  .shake,
  /* ...existing selectors... */
  { animation: none; }
}
```

Rules:
- Total length 400ms, under the 500ms limit. Peak offset 4px.
- `steps(1)` with explicit keyframes gives four position jumps, 100ms apart. Only position changes. Brightness and colour stay constant, so it is not a flash. It plays once or twice in total, never in a loop.
- No `filter`, `opacity`, `background` or `outline` change inside the keyframes. The 3px lamp focus outline moves with the panel and is never hidden.
- No `!important`, no raw hex, no blur.
- `will-change` is not needed.

## Playing it twice

CSS animations do not restart if the class stays on. The component must:
1. Add `.shake` when the alert fires.
2. Remove it on `animationend`.
3. Add it again for the repeat (10 seconds later).

Under reduced motion the animation never runs, so `animationend` never fires. The component must not add the class at all when `matchMedia('(prefers-reduced-motion: reduce)')` matches, so no stale class is left. The CSS rule above is the second line of defence.

## Sound (no visual, but the player experiences it)

- A short tone made with the Web Audio API in the browser: no file, no package, nothing to add to `docs/ASSETS.md`.
- Direction for the tone: low and dull, about 200 ms, one or two notes falling in pitch, a short fade out so it does not click. It should read as "the slime is cross", not as an alarm or a siren. Quiet by default (gain around 0.15).
- No rapid pulsing, no beeps repeated within one alert.
- It starts only after a user action (Start session) because browsers block audio before that. If the audio context is suspended or unavailable, skip the sound silently. Do not show an error.
- It plays only during a study session. It does not play on a break, while paused, after Stop, or when the player has come back. A tone already sounding when the player comes back or pauses is cut with a short fade, not left to finish.
- The sound is not tied to reduced motion. It plays with reduced motion on.

## Text equivalent (needed for reduced motion, muted devices and deaf players)

The timer already has `.timer__status` (16px, bold, `--bone`). Use it, and make sure it is a polite live region (`role="status"` or `aria-live="polite"`) so screen readers announce it.

| Moment | Status line |
| ------ | ----------- |
| Slime turns angry | `Your slime is angry. Look back at your work to calm it.` |
| Repeat alert (10 s later) | same text, not announced again (the live region text is unchanged) |
| Player is back | back to the normal status line, for example `Studying. Your slime is calm.` |

Notes for the copy:
- Say what the player can do. No blame ("You got distracted!"), no shouting, no exclamation marks, no all caps.
- Gentle mode: the existing Gentle mode copy rules win. If Gentle mode is on, keep the same trigger but use `Your slime needs a moment with you. Look back at your work when you are ready.` Frontend: check how Gentle mode currently changes the status and keep that behaviour.
- In Demo Mode (5 seconds to angry) the same text is used.

The angry colour rule stays as it is: `--ember` for the angry state, never `--lamp` (the alert is not something the player can click). Do not turn `.timer__status` red for the whole line; use `--bone` for the text. If an ember cue is wanted, a 3px `--ember` left border on the status line is allowed, and it must not animate.

## States

| State | What the player sees and hears |
| ----- | ------------------------------ |
| Not studying (idle, break, paused, stopped) | No shake, no tone, no angry status line. Anything in progress ends at once. |
| Study, calm | Normal. No change. |
| Study, slime turns angry | Shake once (400ms), tone once, status line changes. The room already dims and ember eyes show. |
| Angry for 10 seconds, player not back | Shake once and tone once more. Then silence until the slime turns angry again. |
| Player is back (focus detected, or tab refocused as the existing rule defines) | Slime calms, the status line returns to normal, any tone fades. No new alert. |
| Pause or Stop while angry | Alert stops. A pending repeat is cancelled. |
| Reduced motion | No shake. Tone and status line still happen. Ember eyes and the dim stay (they are colour changes). |
| Audio blocked or not supported | No tone, no message. Shake and status line still happen. |
| Webcam off ("Start without webcam") | Alert works as before, with whatever source of "angry" the timer already has. It adds no camera dependency. |
| Webcam loading, denied or failed | No effect on this feature. The existing webcam messages stay as they are. |
| Offline | Nothing here uses the network. Works as normal. |
| Loading | Nothing to load: the tone is made in code. |
| Empty | Not applicable. |
| Error | Audio errors are silent. No new error UI. |

## Keyboard

- The alert takes no focus. It must not move focus, open a dialog or add a button.
- Tab order is unchanged. The 3px `--lamp` focus outline (global `:focus-visible`) stays visible during and after the shake.
- No new control. There is no mute button in this change (see open questions).

## Markup changes for the frontend agent

No new component. No change to `Button`, `Panel`, `Tabs`, `ItemCard`, `NavBar` or `CoinPill`.

1. `.hero` (Home): add the class `shake` while an alert is playing; remove it on `animationend`. Use the existing `.hero` element, no new wrapper.
2. `.timer__status`: make sure it is a polite live region. Show the copy above while angry.
3. Alert timing in `src/core` as a pure function (time passed in). Suggested shape for the frontend and core agents: it takes the time the slime turned angry, the current time, how many alerts were played, and whether the session is studying and running, and returns whether to play now. The component only calls it from its tick and plays the effects.
4. Reduced motion: check `matchMedia` in the component. Skip the class, still play the tone.
5. Sound: one small module outside `src/core` (Web Audio uses `window`). Create the audio context on the Start session click; stop and close it with the session.
6. No new CSS beyond the `.shake` class and keyframes above. Do not edit `tokens.css`.

## Test list (for the core and frontend agents)

Pure function in `src/core`, with a fixed clock:
- One alert when angry starts.
- One repeat 10 seconds later, if the player is not back.
- No third alert, however long angry lasts.
- No alert, and no repeat, once the player is back.
- No alert while paused, on a break, or after Stop.
- A new angry episode starts the count again (one alert, one repeat).
- Demo Mode (5 seconds to angry) uses the same 10-second repeat.

Component level:
- Shake class is not added when reduced motion matches; the tone still plays.
- Shake class is removed on `animationend` so the repeat can play.

## Do not change

- Tokens, colours and fonts.
- The room intro, the rift, `.lunge`, `.dim`, `.coin-pop`, `.tick-down` and `.stamp--land`.
- The Shop and the nav.
- Webcam rules: nothing from the camera is saved or sent, and this feature stores nothing at all.
- The save format. No new save field, no version bump.

## Open questions for the owner

- A mute option is not in this change. Players who study in a library may want one. If wanted, add it later as a small toggle in the Home timer panel, using the existing `Button` and a label such as `Turn sound off`. That is outside the scope tiers today, so it needs the owner's approval.
