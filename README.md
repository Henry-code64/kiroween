# Study Slime

A Halloween-themed study timer with a pixel-art slime pet (Kiroween 2026, Frankenstein category). The pet lives in an isometric corner room. While you study, your webcam feeds a Teachable Machine model that runs in the browser and checks whether you are focused. Focused time earns stitches and EXP, which you spend in the Shop on food, furniture and clothes for the pet. Progress is saved in your browser. There are no accounts, and webcam video never leaves your device.

## Requirements

Node.js 20 or newer.

## Commands

```sh
npm install      # install dependencies
npm run dev      # start the dev server
npm test         # run unit and property-based tests
npm run build    # type-check and build to dist/
npm run preview  # serve the production build
```

## Layout

- `src/core`: pure game logic, no UI or DOM
- `src/room`: canvas room and pet
- `src/pages`: Home and Shop
- `src/components`: shared UI (Button, Panel, Tabs, ItemCard, NavBar, StitchPill)
- `src/styles`: design tokens and layered CSS (see `.kiro/steering/design.md`)
- `src/data`: item catalog JSON
- `.kiro/steering`: project rules for Kiro
- `legacy/`: the earlier desktop-pet prototype, kept for reference

## License

MIT
