# Design system

Direction: Pixel-art look: hard edges, no rounded corners, no blurry shadows. Tokens live in `src/styles/tokens.css`. Always use the variables, never raw hex in components.

## Colour meaning (strict)
- `--lamp` amber: you can act on this. Buttons, links, focus ring, selected/hover borders, lamp glow. It is the only warm colour in the UI.
- `--slime` green: focus detected, coins, rewards, success.
- `--ember` red: angry pet, warnings.
- `--bone` main text, `--bone-dim` muted text.
- `--night` page, `--wall` panels, `--wall-light` borders, `--shadow-hard` shadows.
- UI colours never change when the player recolours the slime. Pet colours are separate (`--pet-*` in `.room-stage`).

## Type
- Pixelify Sans (`--font-display`): page title 32px, section headings 24px. Pixel sizes are multiples of 8 where possible.
- Atkinson Hyperlegible (`--font-body`): all timer numbers, because Pixelify digits are hard to tell apart (readout 64px on phones, 72px from 768px and 88px from 1024px, hero timer pill 24px, minutes wheel), with `font-variant-numeric: tabular-nums`; body 16px, line-height 1.6; prices and helper text 14px, prices bold. Nothing below 14px.
- Body lines stay under 80 characters (`.prose` is 70ch).
- Fonts are bundled via `@fontsource`. No external font requests.

## Shape and spacing
- `border-radius: 0` everywhere. Borders `var(--border)` (3px `--wall-light`). Shadow `var(--shadow)` is a 4px hard offset, no blur.
- Spacing scale 8, 16, 24, 32, 48, 72 (multiples of `--space`). Page width up to 1120px.
- Min tap target 44px (buttons 48px).

## Accessibility
- Every interactive element shows the 3px `--lamp` focus outline with 2px offset (global `:focus-visible`, never remove it).
- Text and buttons meet WCAG AA. Do not dim text with `opacity`; use `--bone-dim`.

## CSS structure
- Layers, in order: `base`, `components`, `pages`, `motion` (`src/styles/index.css`). Later layers win, so keep selectors flat (one class, plus a state attribute or modifier). Do not use `!important`.
- Components: `Button`, `Panel`, `Tabs`, `ItemCard`, `NavBar`, `CoinPill` in `src/components`. Reuse them before writing new styles.
- Button labels start with a verb and say what happens ("Start session", "Buy for 10 coins").

## Motion
- `steps()` for movement, `ease-out` only for glows. Hover lifts 2px, press drops 2px and shrinks the shadow to 2px (`--press`).
- The only entrance animations are the Home room intro (lamp glow 600ms, slime drop and squash), played once per page load, and the rift: it opens and closes over the room in under 1 second when a study session starts and when the timer changes between study and break. No other entrance animations.
- Reusable classes: `.coin-pop` (+1 rises 16px in 4 steps), `.tick-down` (balance), `.stamp--land` (Owned stamp in 3 steps), `.dim` (room to 70% over 2s, ember eyes) and `.lunge` (400ms scale-up) on `.room-stage`.
- Angry alert (owner, 2026-12-03): when the slime turns angry, the screen shakes once (under 500ms, a few px, `steps()`) and a short sound made in code plays. If the player is not back within 10 seconds, both play once more, then not again until the slime turns angry the next time. No shake with `prefers-reduced-motion`.
- Respect `prefers-reduced-motion`: no hops, wiggles, intro, rift, lunge or shake. Colour changes stay.
- No flashing or strobing, ever.

## Do
- Use lamp only for things the player can act on.
- Keep panels flat, bordered and hard-shadowed.
- Scale pixel art by whole numbers with `image-rendering: pixelated`.

## Don't
- No gradients (the lamp glow uses hard bands), soft shadows, rounded corners, or blur.
- No identical soft cards stacked everywhere, no hover effects on everything, no entrance animations on sections.
- No warm colours other than lamp. No slime green for decoration.
