# Demo Mode: UI and UX design

Scope: what a player sees when the URL has `?demo`. Follows `.kiro/steering/design.md` and `product.md`. Without `?demo` nothing below applies and nothing changes.

Demo Mode is for judges and the demo video. The visible change is one plain label. The other changes (faster clock, quicker angry slime, separate save, no cloud) are behaviour, and they remove two controls (sign-in, desktop launch).

## What the player sees

| Area | In Demo Mode |
| ---- | ------------ |
| Label | `Demo Mode` in the nav bar, on Home and Shop (one place, the shared NavBar). |
| Sign-in | The Account control is not rendered. No sign-in link, no save-status text. |
| Desktop launch | The launch button is not rendered. No empty gap where it was. |
| Timer | Same screen. Study and break run 6x faster, so the readout counts down 6 seconds per real second. A 25 minute session ends in about 4 minutes 10 seconds. |
| Slime | Turns angry after about 5 seconds of distracted or away, using the existing `.dim` and ember eyes. No new effect. |
| Camera | Unchanged. Same explanation, same permission step, same "Start without webcam". |
| Everything else | Unchanged: presets, wheel, coins, EXP, Shop, room editing. |

No new page, no banner, no modal, no tooltip, no help text. Do not explain the 6x speed in the UI. The label is enough.

## Layout

Nav bar, `Home` page, 320px wide (worst case):

```
[Study Slime] [Demo Mode]            [Home] [Shop]
```

- The brand and the label sit together on the left, 8px apart. Links stay on the right.
- If the row is too narrow, the label wraps under the brand. Links never move off screen.
- With the Account control gone, the right side holds only Home and Shop. Do not reserve its width.
- At 768px and wider it is one row, same order.

## Label

Plain text `Demo Mode`. Exactly this wording, in this case.

- Not interactive: not a button, not a link, not focusable, no hover, no pointer cursor. It must not look like one.
- Colour: it is information, not an action and not a warning. So no `--lamp`, no `--slime`, no `--ember`. Use `--bone` text on `--night` with the standard `--border` frame.
- Type: Atkinson Hyperlegible, 14px bold (the minimum size). Contrast of `--bone` on `--night` is far above AA.
- Shape: flat, `border-radius: 0`, no shadow (shadow suggests a pressable control).
- Screen readers: the text is read in order after the brand. No `aria-label`, no `role`. A visible label needs no extra announcement.
- The label sits outside `.nav__links`, so the `[role='status']` save-error rule does not touch it.
- Visible on all pages and in every state (loading, error, empty, offline). It is never covered by the rift or the room.

### CSS to add (`src/styles/components.css`, NavBar section, for the style step)

```css
.nav__brand-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space);
}

.nav__demo {
  padding: var(--space);
  background: var(--night);
  border: var(--border);
  color: var(--bone);
  font: 700 14px/1.3 var(--font-body);
}
```

No change to `tokens.css`, `motion.css` or `pages.css`. No new token, font, asset or package.

## Component changes (for the frontend agent)

These are not done by the designer.

1. Read `?demo` once at page load in one small helper outside `src/core` (it touches `window.location`). Pass the result down as a plain boolean. Do not re-read it per component, and do not make it a stored setting. The existing `?dev` check in `Shop.tsx` stays as is.
2. `NavBar`: new optional prop `demo?: boolean`. When true, wrap the brand in `<div className="nav__brand-group">` and add `<span className="nav__demo">Demo Mode</span>` after it. When false, the markup stays exactly as today (keep the old brand `span` outside the group), so normal mode renders the same DOM.
3. `App.tsx`: in demo, pass no `account` to `NavBar`, and do not call Supabase from `useCloudSave(store)` (no client created, no network). Hooks cannot be skipped conditionally, so the hook itself must do nothing when demo is on.
4. `Home.tsx`: in demo, do not render the desktop launch button (`onLaunchDesktop` path). Check that no empty wrapper or margin stays behind.
5. `useTimer.ts`: the only source of `Date.now()`. Scale elapsed time by 6 there. Keep the scale as a number passed in (6 in demo, 1 otherwise), so tests can set it.
6. `trackDistraction` in `Home.tsx` and `ANGRY_AFTER_MS` in `src/core/slime.ts`: in demo, angry after 5000 ms. Pass the limit in as an argument. Normal value unchanged.
7. `useGame.ts`: `SAVE_KEY` becomes a value chosen once by mode. Demo uses a separate key. Demo never reads or writes `studySlime.save`. A demo player starts with a fresh default save.
8. Copy: only the label above. Every existing label and message keeps its text.

## States

- **Loading:** label already visible, since it does not wait on anything. The webcam model loading state is unchanged.
- **Error:** the camera and model errors are unchanged. There are no save-sync errors in demo, because there is no sync. Do not show "Sign in failed" or similar.
- **Empty:** a fresh demo save means 0 coins and an empty room, same empty states as a new guest. No extra "demo" wording.
- **Offline:** demo needs no network except to load the app and model. There is no "can't sync" message, since nothing syncs. Local save still works.
- **Keyboard:** tab order is skip link, brand area (nothing focusable), Home, Shop, then the page. The label is skipped. The 3px `--lamp` focus ring is unchanged. Removing sign-in and launch removes two tab stops, with no change to the others.
- **Reduced motion:** nothing new animates. The faster clock only changes numbers. Angry still changes colour and eye state. Under `prefers-reduced-motion` the existing rules remove the dim fade, hops, rift and lunge as before.
- **Visual safety:** angry can start every 5 seconds. The room dim is the existing 2s smooth fade. It must not toggle faster than that, so keep the existing rule that angry holds until the player is focused again. No flashing.

## Do not change

- Colours, tokens, type scale, button and panel styles, motion rules.
- The camera explanation text, consent flow and "Start without webcam".
- Page titles, headings, button labels, coin and reward copy.
- Any normal-mode behaviour, markup or save (`studySlime.save`).
- The Shop `?dev` behaviour.
- No music, no sound, no new package, no new asset (nothing for `docs/ASSETS.md`).

## Tests the design relies on

Scaled clock (6x in demo, 1x otherwise), angry at 5 s in demo and at the normal limit otherwise, separate save key and no access to `studySlime.save`, no Supabase call in demo, and normal mode unchanged (NavBar renders no label and the Account control is present; launch button present).

## README (U step for the owner)

The designer may not edit `README.md`. Owner or an agent allowed to edit it should add this section:

```md
## Demo Mode

Open the app with `?demo` at the end of the address (for example `http://localhost:5173/?demo`) to try it quickly.

- A "Demo Mode" label shows at the top of Home and Shop.
- The study timer and breaks run 6 times faster.
- The slime gets angry after about 5 seconds of being distracted or away.
- It uses its own save, so your normal progress is not touched.
- Sign-in and the desktop launch button are hidden, and nothing is sent online.
- The camera works as usual: you are asked first, and video never leaves your device.

Without `?demo` the app works as normal.
```
