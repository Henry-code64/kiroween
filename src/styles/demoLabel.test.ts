/// <reference types="node" />
// R4 / T7: the .demo-label rule is flat, quiet text that follows the design system.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('./components.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].includes('.demo-label'));
const body = rules.map((m) => m[2]).join('\n');

describe('R4 .demo-label style', () => {
  it('has exactly one rule, with a plain selector', () => {
    expect(rules).toHaveLength(1);
    expect(rules[0][1].trim()).toBe('.demo-label');
  });

  it('uses the body font at 14px or more', () => {
    expect(body).toMatch(/var\(--font-body\)/);
    const size = body.match(/font:[^;]*?(\d+(?:\.\d+)?)px/) ?? body.match(/font-size:\s*(\d+(?:\.\d+)?)px/);
    expect(size).not.toBeNull();
    expect(Number(size![1])).toBeGreaterThanOrEqual(14);
  });

  it('uses bone on wall with the design border and square corners', () => {
    expect(body).toMatch(/color:\s*var\(--bone\)\s*;/);
    expect(body).toMatch(/background:\s*var\(--wall\)\s*;/);
    expect(body).toMatch(/border:\s*var\(--border\)\s*;/);
    expect(body).toMatch(/border-radius:\s*0\s*;/);
  });

  it('has no animation, shadow, opacity, !important, raw colour or action colour', () => {
    expect(body).not.toMatch(/animation|transition|transform|box-shadow|text-shadow|opacity|filter/);
    expect(body).not.toMatch(/!\s*important/);
    expect(body).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/);
    expect(body).not.toMatch(/--lamp|--slime|--ember/);
  });

  it('has no hover, focus or active variants', () => {
    expect(css).not.toMatch(/\.demo-label\s*(:|\[)/);
  });

  it('takes padding and margin from --space multiples', () => {
    for (const prop of ['padding', 'margin']) {
      const m = body.match(new RegExp(`${prop}:\\s*([^;]+);`));
      expect(m).not.toBeNull();
      expect(m![1]).toMatch(/var\(--space\)/);
      expect(m![1]).not.toMatch(/\d+px/);
    }
  });
});
