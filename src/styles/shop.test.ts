/// <reference types="node" />
// Read the files from disk: Vitest replaces CSS imports, even `?raw`, with an empty string.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (name: string) => readFileSync(new URL(`./${name}`, import.meta.url), 'utf8');
const pages = read('pages.css');
const tokens = read('tokens.css');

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

const phone = '(max-width: 767px)';
const wide = '(min-width: 768px)';

describe('shop head', () => {
  it('puts the title and coin pill on row 1', () => {
    const rule = decls(pages, '.shop__head');
    expect(rule).toMatch(/display:\s*flex/);
    expect(rule).toMatch(/flex-wrap:\s*wrap/);
    expect(rule).toMatch(/justify-content:\s*space-between/);
  });
  it('gives the tabs their own row', () => {
    expect(decls(pages, '.shop__head > .tabs')).toMatch(/flex-basis:\s*100%/);
  });
});

describe('sub-category select', () => {
  it('is 48px high and full width', () => {
    const rule = decls(pages, '.sidebar__select');
    expect(rule).toMatch(/min-height:\s*48px/);
    expect(rule).toMatch(/width:\s*100%/);
    expect(rule).toMatch(/border:\s*var\(--border\)/);
  });
  it('gets a lamp border on hover', () => {
    expect(decls(pages, '.sidebar__select:hover')).toMatch(/border-color:\s*var\(--lamp\)/);
  });
  it('is hidden from 768px', () => {
    expect(decls(pages, '.sidebar__select', wide)).toMatch(/display:\s*none/);
  });
  it('has no transition', () => {
    expect(decls(pages, '.sidebar__select')).not.toMatch(/transition|animation/);
  });
});

describe('sidebar list', () => {
  it('is hidden below 768px when the tab has many sub-categories', () => {
    expect(decls(pages, '.sidebar--long .sidebar__list', phone)).toMatch(/display:\s*none/);
  });
  it('is not hidden from 768px', () => {
    expect(decls(pages, '.sidebar--long .sidebar__list', wide)).not.toMatch(/display:\s*none/);
  });
  it('keeps a thin strip with no bottom padding when short', () => {
    const rule = decls(pages, '.sidebar--short .sidebar__list', phone);
    expect(rule).toMatch(/padding-bottom:\s*0/);
    expect(rule).toMatch(/scrollbar-width:\s*thin/);
  });
});

describe('grid', () => {
  it('has 144px columns below 768px and 176px from 768px', () => {
    expect(decls(pages, '.grid', phone)).toMatch(/minmax\(144px, 1fr\)/);
    expect(decls(pages, '.grid', wide)).toMatch(/minmax\(176px, 1fr\)/);
  });
  it('keeps selected cards clear of the buy bar', () => {
    const rule = decls(pages, '.grid > li');
    expect(rule).toMatch(/scroll-margin-bottom:\s*120px/);
    expect(rule).toMatch(/align-self:\s*start/);
  });
});

describe('buy bar', () => {
  it('is a sticky compact row below 768px', () => {
    const rule = decls(pages, '.buybar', phone);
    expect(rule).toMatch(/position:\s*sticky/);
    expect(rule).toMatch(/bottom:\s*0/);
    expect(rule).toMatch(/flex-wrap:\s*nowrap/);
    expect(rule).toMatch(/padding:\s*var\(--space\) calc\(var\(--space\) \* 2\)/);
    expect(rule).toMatch(/margin:\s*0 calc\(var\(--space\) \* -2\)/);
  });
  it('has padding of 16px or less in every value below 768px', () => {
    const rule = decls(pages, '.buybar', phone);
    const padding = /padding:\s*([^;]+)/.exec(rule)?.[1] ?? '';
    expect(padding).not.toMatch(/\* ([3-9])\)/);
  });
  it('shows the name at 16px below 768px and 24px otherwise', () => {
    expect(decls(pages, '.buybar__name', phone)).toMatch(/font-size:\s*16px/);
    expect(decls(pages, '.buybar__name')).toMatch(/font:\s*700 24px/);
  });
  it('does not shrink its button', () => {
    expect(decls(pages, '.buybar .btn')).toMatch(/flex:\s*none/);
  });
  it('stays sticky 16px above the bottom from 768px', () => {
    const rule = decls(pages, '.buybar');
    expect(rule).toMatch(/position:\s*sticky/);
    expect(rule).toMatch(/bottom:\s*calc\(var\(--space\) \* 2\)/);
  });
});

describe('shop page', () => {
  it('leaves 72px at the bottom for the last row', () => {
    expect(decls(pages, '.page--shop')).toMatch(/padding-bottom:\s*calc\(var\(--space\) \* 9\)/);
  });
});

describe('shop rules follow the system', () => {
  const css = strip(pages);
  it('adds no animation to the new shop rules', () => {
    for (const sel of ['.shop__head', '.sidebar__select', '.sidebar__list', '.grid', '.grid > li', '.buybar', '.page--shop']) {
      expect(decls(pages, sel)).not.toMatch(/animation/);
    }
  });
  it('uses only variables that tokens.css defines', () => {
    const defined = new Set([...tokens.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]));
    for (const m of css.matchAll(/var\((--[\w-]+)/g)) {
      expect(defined.has(m[1]), m[1]).toBe(true);
    }
  });
});
