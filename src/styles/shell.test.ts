/// <reference types="node" />
// Read the files from disk: Vitest replaces CSS imports, even `?raw`, with an empty string.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (name: string) => readFileSync(new URL(`./${name}`, import.meta.url), 'utf8');
const base = read('base.css');
const components = read('components.css');

const strip = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');

/** Declarations of a selector, outside any media query (media = '') or inside the given one. */
function decls(css: string, selector: string, media = ''): string {
  const text = strip(css);
  const out: string[] = [];
  const stack: string[] = [];
  let buf = '';
  let body = '';
  let inRule: string | null = null;
  for (const ch of text) {
    if (ch === '{') {
      const head = buf.trim().replace(/\s+/g, ' ');
      if (inRule === null && head.startsWith('@media')) stack.push(head.slice(6).trim());
      else inRule = head;
      buf = '';
      body = '';
    } else if (ch === '}') {
      if (inRule !== null) {
        const current = stack[stack.length - 1] ?? '';
        if (current === media && inRule.split(',').map((s) => s.trim()).includes(selector)) {
          out.push(body);
        }
        inRule = null;
      } else {
        stack.pop();
      }
      buf = '';
      body = '';
    } else if (inRule !== null) body += ch;
    else buf += ch;
  }
  return out.join(';').replace(/\s+/g, ' ');
}

const wide = '(min-width: 768px)';

describe('skip link', () => {
  const rule = decls(base, '.skip-link');
  it('sits off screen and above the nav', () => {
    expect(rule).toMatch(/position:\s*absolute/);
    expect(rule).toMatch(/top:\s*-72px/);
    expect(rule).toMatch(/min-height:\s*48px/);
    expect(rule).toMatch(/background:\s*var\(--lamp\)/);
  });
  it('moves into view on focus', () => {
    expect(decls(base, '.skip-link:focus')).toMatch(/top:\s*var\(--space\)/);
  });
  it('has no transition', () => {
    expect(rule).not.toMatch(/transition|animation/);
    expect(decls(base, '.skip-link:focus')).not.toMatch(/transition|animation/);
  });
});

describe('notice', () => {
  it('is a flat bordered block', () => {
    const rule = decls(base, '.notice');
    expect(rule).toMatch(/background:\s*var\(--night\)/);
    expect(rule).toMatch(/border:\s*var\(--border\)/);
  });
  it('colours only the border for ok and error', () => {
    expect(decls(base, '.notice--ok')).toMatch(/border-color:\s*var\(--slime\)/);
    expect(decls(base, '.notice--error')).toMatch(/border-color:\s*var\(--ember\)/);
    expect(decls(base, '.notice--ok')).not.toMatch(/(^|[;\s])color:/);
    expect(decls(base, '.notice--error')).not.toMatch(/(^|[;\s])color:/);
  });
});

describe('nav', () => {
  it('is 56px high with 16px padding on phones', () => {
    const rule = decls(components, '.nav__inner');
    expect(rule).toMatch(/height:\s*56px/);
    expect(rule).toMatch(/padding:\s*0 calc\(var\(--space\) \* 2\)/);
  });
  it('is 64px high with 24px padding from 768px', () => {
    const rule = decls(components, '.nav__inner', wide);
    expect(rule).toMatch(/height:\s*64px/);
    expect(rule).toMatch(/padding:\s*0 calc\(var\(--space\) \* 3\)/);
  });
  it('trims link padding below 768px and restores it above', () => {
    expect(decls(components, '.nav__link')).toMatch(/padding:\s*0 var\(--space\)(;|$)/);
    expect(decls(components, '.nav__link', wide)).toMatch(/padding:\s*0 calc\(var\(--space\) \* 2\)/);
  });
  it('shows the current page with a background and the underline', () => {
    const rule = decls(components, ".nav__link[aria-current='page']");
    expect(rule).toMatch(/background:\s*var\(--wall-light\)/);
    expect(rule).toMatch(/border-bottom-color:\s*var\(--lamp\)/);
  });
  it('makes the brand 16px below 480px and 24px above', () => {
    expect(decls(components, '.nav__brand')).toMatch(/font:\s*700 16px/);
    expect(decls(components, '.nav__brand', '(min-width: 480px)')).toMatch(/font-size:\s*24px/);
  });
});

describe('card', () => {
  it('has 8px padding on phones and 16px from 768px', () => {
    expect(decls(components, '.card')).toMatch(/padding:\s*var\(--space\)(;|$)/);
    expect(decls(components, '.card', wide)).toMatch(/padding:\s*calc\(var\(--space\) \* 2\)/);
  });
});
