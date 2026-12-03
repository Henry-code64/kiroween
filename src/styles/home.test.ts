/// <reference types="node" />
// Read the files from disk: Vitest replaces CSS imports, even `?raw`, with an empty string.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (name: string) => readFileSync(new URL(`./${name}`, import.meta.url), 'utf8');
const components = read('components.css');
const pages = read('pages.css');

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

/** Left and right padding of a rule: from `padding-left/right` or the shorthand (1 to 4 values). */
function sidePadding(rule: string): { left?: string; right?: string } {
  const out: { left?: string; right?: string } = {};
  const short = rule.match(/(?:^|[;\s])padding:\s*([^;]+)/);
  if (short) {
    const v: string[] = [];
    let depth = 0;
    let cur = '';
    for (const ch of short[1].trim()) {
      if (ch === '(') depth++;
      if (ch === ')') depth--;
      if (ch === ' ' && depth === 0) {
        v.push(cur);
        cur = '';
      } else cur += ch;
    }
    v.push(cur);
    const right = v.length === 1 ? v[0] : v[1];
    const left = v.length === 4 ? v[3] : right;
    out.left = left;
    out.right = right;
  }
  const l = rule.match(/padding-left:\s*([^;]+)/);
  const r = rule.match(/padding-right:\s*([^;]+)/);
  if (l) out.left = l[1].trim();
  if (r) out.right = r[1].trim();
  return out;
}

const wide = '(min-width: 768px)';
const desktop = '(min-width: 1024px)';

describe('home frame', () => {
  const hero = decls(pages, '.hero');
  it('has a border and shadow and no viewport height', () => {
    expect(hero).toMatch(/border:\s*var\(--border\)/);
    expect(hero).toMatch(/box-shadow:\s*var\(--shadow\)/);
    expect(hero).not.toMatch(/min-height/);
    expect(hero).not.toMatch(/border-bottom/);
    // The sign-in dialog (T5) must cap its height with 100vh, so only that rule may use it.
    const withoutDialog = strip(pages).replace(/\.account-form\s*\{[^{}]*\}/g, '');
    expect(withoutDialog).not.toMatch(/\b\d*(vh|svh|dvh)\b/);
  });
  it('has two columns from 1024px', () => {
    expect(decls(pages, '.hero', desktop)).toMatch(/grid-template-columns:\s*minmax\(360px, 480px\) 1fr/);
  });
  it('drops the old top and bottom rows', () => {
    expect(strip(pages)).not.toMatch(/\.hero__top|\.hero__bottom/);
  });
  it('has a bar, a status group and left-aligned actions', () => {
    expect(decls(pages, '.hero__bar')).toMatch(/display:\s*flex/);
    expect(decls(pages, '.hero__bar')).toMatch(/flex-wrap:\s*wrap/);
    expect(decls(pages, '.hero__bar', desktop)).toMatch(/grid-column:\s*1 \/ -1/);
    expect(decls(pages, '.hero__status')).toMatch(/margin-left:\s*auto/);
    expect(decls(pages, '.hero__actions')).toMatch(/justify-content:\s*flex-start/);
  });
  it('has no absolute pieces left in the hero rows', () => {
    for (const sel of ['.hero__bar', '.hero__status', '.hero__timer', '.hero__actions']) {
      for (const media of ['', desktop]) {
        const rule = decls(pages, sel, media);
        if (sel === '.hero__actions') continue; // relative: anchors the pop-out note
        expect(rule).not.toMatch(/position:\s*absolute/);
      }
    }
  });
  it('has no 96px padding on the timer column', () => {
    expect(decls(pages, '.hero__timer')).toMatch(/padding:\s*calc\(var\(--space\) \* 2\)/);
    expect(decls(pages, '.hero__timer', desktop)).not.toMatch(/padding/);
  });
});

describe('page column (A3)', () => {
  it('shares one rule for home, page and foot hiding when empty', () => {
    expect(decls(pages, '.home')).toBe(decls(pages, '.page'));
    expect(decls(pages, '.home')).toBe(decls(pages, '.foot'));
    expect(decls(pages, '.foot:empty')).toMatch(/display:\s*none/);
  });
  it('uses the nav max-width', () => {
    expect(decls(components, '.nav__inner')).toMatch(/max-width:\s*var\(--page-width\)/);
    expect(decls(pages, '.home')).toMatch(/max-width:\s*var\(--page-width\)/);
  });
  it('matches the nav side padding below 768px', () => {
    const nav = sidePadding(decls(components, '.nav__inner'));
    const home = sidePadding(decls(pages, '.home'));
    expect(nav.left).toBeDefined();
    expect(home).toEqual(nav);
  });
  it('matches the nav side padding from 768px', () => {
    const nav = sidePadding(decls(components, '.nav__inner', wide));
    const home = sidePadding(decls(pages, '.home', wide));
    expect(nav.left).toBe('calc(var(--space) * 3)');
    expect(home).toEqual(nav);
  });
});

describe('room fit', () => {
  it('is 208px high below 512px', () => {
    expect(decls(pages, '.room-fit', '(max-width: 511px)')).toMatch(/height:\s*208px/);
  });
  it('keeps the 256 / 192 shape up to 400px between 512px and 1023px', () => {
    const rule = decls(pages, '.room-fit', '(min-width: 512px) and (max-width: 1023px)');
    expect(rule).toMatch(/aspect-ratio:\s*256 \/ 192/);
    expect(rule).toMatch(/max-height:\s*400px/);
  });
  it('has a night background and sits in column 2 from 1024px', () => {
    expect(decls(pages, '.room-fit')).toMatch(/background:\s*var\(--night\)/);
    const rule = decls(pages, '.room-fit', desktop);
    expect(rule).toMatch(/grid-column:\s*2/);
    expect(rule).toMatch(/min-height:\s*480px/);
  });
});

describe('reward and editor', () => {
  it('keeps the reward in the page flow', () => {
    const rule = decls(pages, '.room-reward');
    expect(rule).not.toMatch(/position|transform|left:|bottom:/);
    expect(rule).toMatch(/border:\s*3px solid var\(--slime\)/);
  });
  it('limits the editor height only from 1024px', () => {
    expect(decls(pages, '.room-editor')).not.toMatch(/max-height|overflow/);
    expect(decls(pages, '.room-editor', desktop)).toMatch(/max-height:\s*560px/);
    expect(decls(pages, '.room-editor', desktop)).toMatch(/overflow-y:\s*auto/);
  });
});
