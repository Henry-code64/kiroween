/// <reference types="node" />
// Declarations this test checks (T5). Each assertion below matches exactly one of them:
//   pages.css      .account-form        max-height: calc(100vh - var(--space) * 12);
//   pages.css      .account-form        overflow-y: auto;
//   pages.css      .account-form label  font-size: 14px;
//   pages.css      .account-form input  min-height: 48px;
//   pages.css      .account-form input  border: var(--border);
//   components.css .nav__links          flex-wrap: wrap;
//   components.css .nav__links [role='status']  flex-basis: 100%;
// Also: no width or min-width over 327px and no overflow-x other than hidden or visible
// in any .account-form rule.
// Read the files from disk: Vitest replaces CSS imports with an empty string.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (name: string) =>
  readFileSync(new URL(`./${name}`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const pages = read('pages.css');
const components = read('components.css');

/** Bodies of every top-level rule whose selector list contains `selector`. */
function bodies(css: string, selector: string): string[] {
  const out: string[] = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  for (const m of css.matchAll(re)) {
    const sels = m[1].split(',').map((s) => s.trim().replace(/\s+/g, ' '));
    if (sels.includes(selector)) out.push(m[2]);
  }
  return out;
}
const body = (css: string, selector: string) => bodies(css, selector).join('\n');

describe('sign-in dialog CSS', () => {
  it('scrolls up and down inside the dialog', () => {
    const form = body(pages, '.account-form');
    expect(form).toMatch(/max-height:\s*calc\(100vh - var\(--space\) \* 12\);/);
    expect(form).toMatch(/overflow-y:\s*auto;/);
    expect(form.match(/overflow-y/g)).toHaveLength(1);
  });

  it('keeps labels, inputs and width within the 375px screen', () => {
    expect(body(pages, '.account-form label')).toMatch(/font-size:\s*14px;/);
    const input = body(pages, '.account-form input');
    expect(input).toMatch(/min-height:\s*48px;/);
    expect(input).toMatch(/border:\s*var\(--border\);/);
    const all = ['.account-form', '.account-form label', '.account-form input'].map((s) => body(pages, s)).join('\n');
    for (const m of all.matchAll(/(?:^|[\s;])(?:min-)?width:\s*(\d+)px/g)) {
      expect(Number(m[1])).toBeLessThanOrEqual(327);
    }
    for (const m of all.matchAll(/overflow-x:\s*([a-z-]+)/g)) {
      expect(['hidden', 'visible']).toContain(m[1]);
    }
  });

  it('wraps the nav links and gives the save error its own line', () => {
    expect(body(components, '.nav__links')).toMatch(/flex-wrap:\s*wrap;/);
    expect(body(components, ".nav__links [role='status']")).toMatch(/flex-basis:\s*100%;/);
  });
});
