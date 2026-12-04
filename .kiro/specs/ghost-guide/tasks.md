# Ghost guide: tasks

**G1. Ghost guide** (R1, R2)
- Status: done (run 20261204-190829)
- Status: pending
- Agent: frontend
- Files: `src/components/GhostGuide.tsx` (new), `src/core/ghostGuide.ts` (new), `src/core/ghostGuide.test.ts` (new), `src/components/NavBar.tsx`
- Do: In `src/core/ghostGuide.ts` export `GUIDE_LINES` (the three lines exactly), `GUIDE_KEY = 'studySlime.guideDone'`, `shouldShowGuide(demo: boolean, storage: Pick<Storage,'getItem'>): boolean` (true in demo, else true when the key is absent; storage errors count as absent) and `nextGuideStep(i: number): number` (wraps to 0). `GhostGuide.tsx`: a `<button className="ghost-guide" aria-label="Next tip from the ghost">` showing the existing ghost look (reuse the `.nav__brand::after` ghost by giving it the class `ghost-guide__ghost`, or render an inline 👻-free pixel span), plus, while open, a bubble `<p className="bubble ghost-guide__bubble" role="status">` with the current line and a `<button className="btn ghost-guide__close" aria-label="Dismiss guide">×</button>`. Clicking the ghost advances. Dismiss closes and, outside demo, sets the key. Mount it in `NavBar.tsx` right after `.nav__brand`. Position the bubble below the nav, under the logo, so it covers no control. Test the pure helpers.
- Check: `npm test` and `npm run build` pass.

**G2. Ghost guide styles** (R1, R2)
- Status: done (run 20261204-190952)
- Status: pending
- Agent: designer
- Files: `src/styles/components.css`
- Do: Style `.ghost-guide` (a 32px pixel ghost button using the same box-shadow art as `.nav__brand::after`, `--bone` body, `--night` eyes, `--lamp` focus outline), `.ghost-guide__bubble` (absolute, under the logo, max 260px wide, `--wall` background, `--bone` 14px text, hard `--shadow`, a small pixel tail pointing up at the ghost, z-index under dialogs) and `.ghost-guide__close` (small square button inside the bubble's top-right). Add a 2-step bob in `steps()` to the ghost, off with reduced motion.
- Check: `npm test` (including `rules.test.ts`) and `npm run build` pass.
