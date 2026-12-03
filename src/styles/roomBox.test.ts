// The room box hugs the room at its whole-number scale (no wide dark strips at 375 and 768).
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('./pages.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const tokens = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8');

/** Body of the `.room-fit` rule inside the @media block whose query is exactly `query`. */
function box(query: string): string {
  const esc = query.replace(/[()]/g, '\\$&');
  const m = css.match(new RegExp(`@media\\s*${esc}\\s*\\{\\s*\\.room-fit\\s*\\{([^}]*)\\}`));
  return m ? m[1] : '';
}
const num = (rule: string, prop: string) => Number(rule.match(new RegExp(`(?:^|[;\\s])${prop}:\\s*(\\d+)px`))?.[1]);

const BORDER = 3;
const base = box('(max-width: 1023px)');
const wide = box('(min-width: 600px) and (max-width: 1023px)');

describe('room box fits the room (phone and tablet)', () => {
  it('has a rule below 1024px with a border and centring', () => {
    expect(base).not.toBe('');
    expect(base).toMatch(/border:\s*var\(--border\)/);
    expect(base).toMatch(/margin-inline:\s*auto/);
    expect(base).toMatch(/box-sizing:\s*content-box/);
  });
  it('is the room view at scale 1 (256 x 192) by default', () => {
    expect(num(base, 'width')).toBe(256);
    expect(num(base, 'height')).toBe(192);
  });
  it('is the room view at scale 2 (512 x 384) from 600px', () => {
    expect(num(wide, 'width')).toBe(512);
    expect(num(wide, 'height')).toBe(384);
  });
  it('clears the aspect-ratio and max-height of earlier tablet rules', () => {
    expect(base).toMatch(/aspect-ratio:\s*auto/);
    expect(base).toMatch(/max-height:\s*none/);
  });
  it('comes after the earlier tablet rules so it wins', () => {
    const at = (s: string) => css.indexOf(s);
    expect(at('@media (max-width: 1023px)')).toBeGreaterThan(at('@media (min-width: 640px) and (max-width: 1023px)'));
    expect(at('@media (min-width: 600px) and (max-width: 1023px)')).toBeGreaterThan(at('@media (max-width: 1023px)'));
  });
  it('border token is 3px', () => {
    expect(tokens).toMatch(/--border:\s*3px solid/);
  });
  it('fits inside the page width at 375, 600 and 768 (page padding 16px phone, 24px tablet)', () => {
    expect(num(base, 'width') + 2 * BORDER).toBeLessThanOrEqual(375 - 32);
    expect(num(wide, 'width') + 2 * BORDER).toBeLessThanOrEqual(600 - 32);
    expect(num(wide, 'width') + 2 * BORDER).toBeLessThanOrEqual(768 - 48);
  });
});

describe('desktop and stage are untouched', () => {
  it('desktop rule still has no width or height', () => {
    const d = box('(min-width: 1024px)');
    expect(d).toMatch(/grid-column:\s*2/);
    expect(d).not.toMatch(/(^|[;\s])(width|height):/);
  });
  it('stage stays absolute with inset 0', () => {
    const stage = css.match(/\.room-stage\s*\{([^}]*)\}/)![1];
    expect(stage).toMatch(/position:\s*absolute/);
    expect(stage).toMatch(/inset:\s*0/);
  });
});
