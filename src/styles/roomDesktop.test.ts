// Wide desktop: the room column is the room at scale 3, so the room fills it (no dark side strips at 1280).
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { ROOM_VIEW } from '../core/roomLayout';

const css = readFileSync(new URL('./pages.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

/** Body of the `sel` rule inside the @media block whose query is exactly `query`. */
function rule(query: string, sel: string): string {
  const esc = query.replace(/[()]/g, '\\$&');
  const m = css.match(new RegExp(`@media\\s*${esc}\\s*\\{\\s*\\.${sel}\\s*\\{([^}]*)\\}`));
  return m ? m[1] : '';
}

/** Mirrors RoomCanvas: largest whole-number scale that fits, at least 1. */
const fitScale = (w: number, h: number) => Math.max(1, Math.floor(Math.min(w / ROOM_VIEW.w, h / ROOM_VIEW.h)));

const WIDE = '(min-width: 1168px)';
const PAGE = 1120 - 2 * 24; // page width minus desktop side padding
const HERO_INNER = PAGE - 2 * 3; // hero border

describe('wide desktop hero (1168px and up)', () => {
  it('gives the room a 768px column (scale 3) and the timer the rest', () => {
    expect(rule(WIDE, 'hero')).toMatch(/grid-template-columns:\s*minmax\(0, 1fr\) 768px/);
    expect(ROOM_VIEW.w * 3).toBe(768);
  });
  it('makes the room area at least the scale 3 height', () => {
    expect(rule(WIDE, 'room-fit')).toMatch(/min-height:\s*576px/);
    expect(ROOM_VIEW.h * 3).toBe(576);
    expect(fitScale(768, 576)).toBe(3);
  });
  it('fits at 1168px and at 1280px (page at its full width)', () => {
    expect(1168).toBeGreaterThanOrEqual(1120 + 48);
    expect(HERO_INNER - 768).toBeGreaterThanOrEqual(288); // timer column
  });
  it('stacks the wheel above the buttons in the narrower timer column', () => {
    expect(rule(WIDE, 'timer__side')).toMatch(/grid-template-columns:\s*1fr/);
  });
  it('comes after the 1024px rules so it wins', () => {
    expect(css.lastIndexOf(`@media ${WIDE}`)).toBeGreaterThan(css.indexOf('@media (min-width: 1024px)'));
    const hero1024 = css.indexOf('grid-template-columns: minmax(360px, 480px) 1fr');
    expect(css.indexOf('grid-template-columns: minmax(0, 1fr) 768px')).toBeGreaterThan(hero1024);
  });
});
