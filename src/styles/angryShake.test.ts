/// <reference types="node" />
// Read the file from disk: Vitest replaces CSS imports, even `?raw`, with an empty string.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('./motion.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

function topBlocks(text: string): { head: string; body: string }[] {
  const out: { head: string; body: string }[] = [];
  let depth = 0;
  let start = 0;
  let bodyStart = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '{') {
      if (depth === 0) bodyStart = i + 1;
      depth++;
    } else if (text[i] === '}') {
      depth--;
      if (depth === 0) {
        out.push({ head: text.slice(start, bodyStart - 1).trim(), body: text.slice(bodyStart, i) });
        start = i + 1;
      }
    }
  }
  return out;
}

const blocks = topBlocks(css);
const keyframes = blocks.filter((b) => b.head.startsWith('@keyframes angry-shake'));
const rules = blocks.filter((b) => b.head === '.home[data-shake]');
const rule = rules[0];
const reduced = blocks.find((b) => /^@media\s*\(prefers-reduced-motion:\s*reduce\)/.test(b.head));

describe('angry shake rules in motion.css', () => {
  it('has exactly one angry-shake keyframes rule', () => {
    expect(keyframes).toHaveLength(1);
    expect(keyframes[0].head).toBe('@keyframes angry-shake');
    expect(css.match(/@keyframes\s+angry-shake\b/g)).toHaveLength(1);
  });

  it('has exactly one .home[data-shake] rule that uses angry-shake', () => {
    expect(rules).toHaveLength(1);
    expect(rule.body).toMatch(/animation:[^;]*\bangry-shake\b/);
  });

  it('lasts under 500 ms (R7)', () => {
    const m = rule.body.match(/animation:[^;]*?(\d+(?:\.\d+)?)(ms|s)\b/);
    expect(m).not.toBeNull();
    const ms = m![2] === 's' ? Number(m![1]) * 1000 : Number(m![1]);
    expect(ms).toBeGreaterThan(0);
    expect(ms).toBeLessThan(500);
  });

  it('uses steps() timing, never eased', () => {
    expect(rule.body).toMatch(/steps\(\s*\d+\s*\)/);
    expect(rule.body).not.toMatch(/\bease\b|\bease-(in|out|in-out)\b|\blinear\b|cubic-bezier/);
  });

  it('plays once, never loops', () => {
    expect(rule.body).not.toMatch(/infinite|iteration-count/);
    expect(rule.body).not.toMatch(/animation:[^;]*\s\d+\s*(;|$|both|forwards)/);
  });

  it('moves at most 4 px in every translate value (R8)', () => {
    const values = [...keyframes[0].body.matchAll(/translate[XY]?\(([^)]*)\)/g)].flatMap((m) =>
      m[1].split(',').map((v) => v.trim()),
    );
    expect(values.length).toBeGreaterThanOrEqual(4);
    for (const v of values) {
      const mm = v.match(/^(-?\d+(?:\.\d+)?)(px)?$/);
      expect(mm, `unexpected value: ${v}`).not.toBeNull();
      if (mm![2] === undefined) expect(Number(mm![1])).toBe(0);
      expect(Math.abs(Number(mm![1]))).toBeLessThanOrEqual(4);
    }
  });

  it('moves at least once, so the shake is visible', () => {
    const nums = [...keyframes[0].body.matchAll(/translate\(([^)]*)\)/g)]
      .flatMap((m) => m[1].split(','))
      .map((v) => Math.abs(Number.parseFloat(v)));
    expect(Math.max(...nums)).toBeGreaterThan(0);
  });

  it('keyframes contain only transform', () => {
    const decls = [...keyframes[0].body.matchAll(/\{([^}]*)\}/g)].flatMap((m) =>
      m[1].split(';').map((d) => d.trim()).filter(Boolean),
    );
    expect(decls.length).toBeGreaterThan(0);
    for (const d of decls) expect(d.split(':')[0].trim()).toBe('transform');
  });

  it('starts and ends at rest (0% and 100% are translate(0, 0))', () => {
    const body = keyframes[0].body;
    expect(body).toMatch(/0%\s*\{\s*transform:\s*translate\(\s*0(px)?\s*,\s*0(px)?\s*\)/);
    expect(body).toMatch(/100%\s*\{\s*transform:\s*translate\(\s*0(px)?\s*,\s*0(px)?\s*\)/);
  });

  it('sets animation: none for .home[data-shake] in the reduced-motion block (R9)', () => {
    expect(reduced).toBeDefined();
    const inner = topBlocks(reduced!.body);
    const hit = inner.find((b) => b.head.split(',').map((s) => s.trim()).includes('.home[data-shake]'));
    expect(hit).toBeDefined();
    expect(hit!.body).toMatch(/animation:\s*none\s*;?/);
  });

  it('does not set pointer-events, position, overflow, opacity, filter or !important (R16)', () => {
    const text = `${rule.body}\n${keyframes[0].body}`;
    for (const prop of ['pointer-events', 'position', 'overflow', 'opacity', 'filter']) {
      expect(text, prop).not.toMatch(new RegExp(`(^|[;{\\s])${prop}\\s*:`));
    }
    expect(text).not.toMatch(/!\s*important/);
  });

  it('does not shake with other selectors or an infinite loop anywhere', () => {
    const users = blocks.filter((b) => /angry-shake/.test(b.body) && !b.head.startsWith('@keyframes'));
    expect(users.map((b) => b.head)).toEqual(['.home[data-shake]']);
  });

  it('keeps the existing motion rules', () => {
    for (const sel of ['.room-canvas', '.intro .room-canvas', '.lunge .room-canvas', '.coin-pop', '.tick-down', '.stamp--land', '.rift']) {
      expect(blocks.some((b) => b.head === sel)).toBe(true);
    }
  });
});
