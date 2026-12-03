/// <reference types="node" />
// Read the files from disk: Vitest replaces CSS imports, even `?raw`, with an empty string.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (name: string) => readFileSync(new URL(`./${name}`, import.meta.url), 'utf8');
const base = read('base.css');
const components = read('components.css');
const pages = read('pages.css');

const strip = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');

const files: Record<string, string> = {
  'base.css': strip(base),
  'components.css': strip(components),
  'pages.css': strip(pages),
};

describe.each(Object.entries(files))('%s follows the design rules', (_name, css) => {
  it('has no !important', () => {
    expect(css).not.toMatch(/!\s*important/);
  });

  it('has no gradient or blur', () => {
    expect(css).not.toMatch(/gradient/i);
    expect(css).not.toMatch(/blur\(/i);
  });

  it('has no raw colours', () => {
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(css).not.toMatch(/\b(rgb|rgba|hsl|hsla)\(/i);
  });

  it('has no font size below 14px', () => {
    const sizes = [
      ...[...css.matchAll(/font-size:\s*(\d+(?:\.\d+)?)px/g)].map((m) => Number(m[1])),
      ...[...css.matchAll(/(?:^|[;{\s])font:[^;}]*?(\d+(?:\.\d+)?)px/g)].map((m) => Number(m[1])),
    ];
    for (const size of sizes) expect(size).toBeGreaterThanOrEqual(14);
  });

  it('uses border-radius 0 only', () => {
    for (const m of css.matchAll(/border-radius:\s*([^;}]+)/g)) {
      expect(m[1].trim()).toBe('0');
    }
  });

  it('uses opacity only on locked card sprites', () => {
    for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (/(^|[;\s])opacity\s*:/.test(m[2])) {
        expect(m[1].trim().replace(/\s+/g, ' ')).toBe('.card--locked .card__sprite');
      }
    }
  });
});
