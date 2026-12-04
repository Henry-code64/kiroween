/// <reference types="node" />
// P1: Shop tab labels and the coin pill use the body font so "C" is not read as "O".
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const components = read('./components.css');
const base = read('./base.css');

const decls = (css: string, selector: string) =>
  [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter((m) => m[1].trim() === selector)
    .map((m) => m[2])
    .join('\n');

describe('P1 Shop tab and coin pill fonts', () => {
  it('.tab uses bold 16px body font and never the display font', () => {
    const rule = decls(components, '.tab');
    expect(rule).toMatch(/font:\s*700 16px\/1 var\(--font-body\)/);
    expect(rule).not.toMatch(/--font-display/);
  });

  it('.coin-pill uses bold 16px body font with tabular-nums, colour kept', () => {
    const rule = decls(components, '.coin-pill');
    expect(rule).toMatch(/font:\s*700 16px\/1 var\(--font-body\)/);
    expect(rule).toMatch(/font-variant-numeric:\s*tabular-nums/);
    expect(rule).toMatch(/color:\s*var\(--slime\)/);
    expect(rule).not.toMatch(/--font-display/);
  });

  it('the active tab keeps its colours', () => {
    const rule = decls(components, ".tab[aria-pressed='true']");
    // Selected tab: amber border + underline on a --wall-light panel. Amber fill is for actions only.
    expect(rule).toMatch(/background:\s*var\(--wall-light\)/);
    expect(rule).toMatch(/border-color:\s*var\(--lamp\)/);
    expect(rule).toMatch(/box-shadow:\s*inset 0 -6px 0 var\(--lamp\)/);
    expect(rule).toMatch(/color:\s*var\(--bone\)/);
    expect(rule).not.toMatch(/background:\s*var\(--lamp\)/);
  });

  it('page title h1 still uses the display font', () => {
    expect(decls(base, 'h1')).toMatch(/var\(--font-display\)/);
  });

  it('no later rule puts the display font back on tabs or the pill', () => {
    const pages = read('./pages.css');
    const motion = read('./motion.css');
    for (const css of [pages, motion]) {
      for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        if (/\.tab\b|\.coin-pill/.test(m[1]) && !m[1].includes('coin-pop')) {
          expect(m[2]).not.toMatch(/--font-display/);
        }
      }
    }
  });
});
