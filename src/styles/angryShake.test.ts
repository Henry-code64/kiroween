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
const rule = blocks.filter((b) => b.head === '.home[data-shake]');
const keyframes = blocks.filter((b) => b.head === '@keyframes angry-shake');
const reduced = blocks.find((b) => /^@media\s*\(prefers-reduced-motion:\s*reduce\)/.test(b.head));

describe('angry shake rules in motion.css', () => {
  it('has exactly one keyframes rule and one .home[data-shake] rule', () => {
    expect(keyframes).toHaveLength(1);
    expect(rule).toHaveLength(1);
    expect(css.match(/@keyframes\s+angry-shake/g)).toHaveLength(1);
  });

  it('uses the angry-shake animation on the rule', () => {
    expect(rule[0].body).toMatch(/animation:\s*angry-shake\s/);
  });

  it('lasts under 500 ms (R7)', () => {
    const m = rule[0].body.match(/animation:\s*angry-shake\s+(\d+(?:\.\d+)?)(ms|s)\b/);
    expect(m).not.toBeNull();
    const ms = m![2] === 's' ? Number(m![1]) * 1000 : Number(m![1]);
    expect(ms).toBeGreaterThan(0);
    expect(ms).toBeLessThan(500);
  });

  it('uses steps() timing, never eased (R7)', () => {
    expect(rule[0].body).toMatch(/steps\(\s*\d+/);
    expect(rule[0].body).not.toMatch(/\bease\b|\bease-(in|out|in-out)\b|\blinear\b|cubic-bezier/);
  });

  it('plays once, never loops (R7)', () => {
    expect(rule[0].body).not.toMatch(/infinite|iteration-count/);
    expect(rule[0].body).not.toMatch(/animation:[^;]*\s\d+\s*(;|$)/);
  });

  it('moves at most 4 px in every translate value (R7)', () => {
    const values = [...keyframes[0].body.matchAll(/translate\(\s*([^)]*)\)/g)].flatMap((m) =>
      m[1].split(',').map((v) => v.trim()),
    );
    expect(values.length).toBeGreaterThan(0);
    for (const v of values) {
      expect(v).toMatch(/^-?\d+(\.\d+)?(px)?$/);
      expect(Math.abs(Number.parseFloat(v))).toBeLessThanOrEqual(4);
    }
    expect(keyframes[0].body).not.toMatch(/translate(X|Y|3d)|scale|rotate|skew|matrix|perspective/);
  });

  it('starts and ends at rest, and has a real movement between', () => {
    expect(keyframes[0].body).toMatch(/0%\s*\{\s*transform:\s*translate\(0,\s*0\)/);
    expect(keyframes[0].body).toMatch(/100%\s*\{\s*transform:\s*translate\(0,\s*0\)/);
    expect(keyframes[0].body).toMatch(/translate\(-?[1-9]/);
  });

  it('changes only transform in the keyframes (R8)', () => {
    const props = [...keyframes[0].body.matchAll(/([a-z-]+)\s*:/g)].map((m) => m[1]);
    expect(props.length).toBeGreaterThan(0);
    for (const p of props) expect(p).toBe('transform');
  });

  it('has no flashing property in the keyframes or rule (R8)', () => {
    const text = `${rule[0].body}${keyframes[0].body}`;
    expect(text).not.toMatch(/opacity|filter|visibility|color|background|brightness|blur\(/i);
  });

  it('sets no pointer-events, position, overflow, opacity, filter or !important (R16)', () => {
    for (const bad of ['pointer-events', 'position', 'overflow', 'opacity', 'filter']) {
      expect(rule[0].body).not.toContain(bad);
    }
    expect(rule[0].body).not.toMatch(/!\s*important/);
    expect(keyframes[0].body).not.toMatch(/!\s*important/);
  });

  it('only the rule body is an animation declaration (nothing else shakes)', () => {
    const others = blocks.filter((b) => b.head !== '.home[data-shake]' && /angry-shake/.test(b.body));
    expect(others).toEqual([]);
    expect(css).not.toMatch(/\.nav[^{]*\[data-shake\]|\.room-stage[^{]*\[data-shake\]|body[^{]*\[data-shake\]/);
  });

  it('turns the animation off in the reduced-motion block (R9)', () => {
    expect(reduced).toBeDefined();
    const group = topBlocks(reduced!.body).find((b) => /\.home\[data-shake\]/.test(b.head));
    expect(group).toBeDefined();
    expect(group!.body).toMatch(/animation:\s*none/);
  });

  it('does not drop other reduced-motion rules', () => {
    const body = reduced!.body;
    for (const sel of ['.intro .room-canvas', '.lunge .room-canvas', '.stamp--land', '.tick-down', '.coin-pop', '.rift']) {
      expect(body).toContain(sel);
    }
  });

  it('keeps the existing rules', () => {
    for (const sel of ['.room-canvas', '.coin-pop', '.tick-down', '.stamp--land', '.rift']) {
      expect(blocks.some((b) => b.head === sel)).toBe(true);
    }
    expect(css).toContain('@keyframes lunge');
    expect(css).toContain('@keyframes rift-core');
  });
});
