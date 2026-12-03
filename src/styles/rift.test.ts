/// <reference types="node" />
// Read the file from disk: Vitest replaces CSS imports, even `?raw`, with an empty string.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { RIFT_CLEANUP_MS, RIFT_MS } from '../core/rift';

const css = readFileSync(new URL('./motion.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

// Split the sheet into top-level blocks: { head, body }.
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
const riftBlocks = blocks.filter((b) => /\.rift(__|\b)|@keyframes rift-/.test(b.head) && !b.head.startsWith('@media'));
const riftCss = riftBlocks.map((b) => `${b.head}{${b.body}}`).join('\n');
const keyframes = riftBlocks.filter((b) => b.head.startsWith('@keyframes'));
const reduced = blocks.find((b) => /^@media\s*\(prefers-reduced-motion:\s*reduce\)/.test(b.head));

const polygons = (text: string) => [...text.matchAll(/polygon\(([^)]*)\)/g)].map((m) => m[1]);
const points = (poly: string) => poly.split(',').map((p) => p.trim().split(/\s+/));

describe('rift rules in motion.css', () => {
  it('finds the rift rules and two keyframes', () => {
    expect(riftBlocks.length).toBeGreaterThanOrEqual(5);
    expect(keyframes.map((k) => k.head).sort()).toEqual(['@keyframes rift-core', '@keyframes rift-rim']);
    for (const sel of ['.rift', '.rift__rim', '.rift__core']) {
      expect(riftCss).toContain(sel);
    }
  });

  it('never blocks the pointer', () => {
    const rift = riftBlocks.find((b) => b.head === '.rift');
    expect(rift?.body).toMatch(/pointer-events:\s*none/);
  });

  it('lasts 720ms', () => {
    const durations = [...riftCss.matchAll(/animation:\s*[\w-]+\s+(\d+(?:\.\d+)?m?s)/g)].map((m) => m[1]);
    expect(durations.length).toBeGreaterThan(0);
    for (const d of durations) expect(d).toBe('720ms');
  });

  it('CSS duration equals RIFT_MS and stays under one second (R4)', () => {
    const durations = [...riftCss.matchAll(/animation:\s*[\w-]+\s+(\d+(?:\.\d+)?)ms/g)].map((m) => Number(m[1]));
    expect(durations.length).toBeGreaterThan(0);
    for (const d of durations) {
      expect(d).toBe(RIFT_MS);
      expect(d).toBeLessThan(1000);
    }
    expect(RIFT_MS).toBeLessThan(RIFT_CLEANUP_MS);
    expect(RIFT_CLEANUP_MS).toBeLessThanOrEqual(1000);
  });

  it('moves in steps, never eased', () => {
    expect(riftCss).toMatch(/steps\(/);
    expect(riftCss).not.toMatch(/\bease\b|\bease-(in|out|in-out)\b/);
    expect(riftCss).not.toMatch(/\blinear\b/);
    expect(riftCss).not.toMatch(/cubic-bezier/);
  });

  it('keeps the same polygon point count in every keyframe', () => {
    const counts = polygons(keyframes.map((k) => k.body).join('\n')).map((p) => points(p).length);
    expect(counts.length).toBeGreaterThanOrEqual(6);
    expect(new Set(counts).size).toBe(1);
    const base = polygons(riftCss).map((p) => points(p).length);
    expect(new Set([...base, ...counts]).size).toBe(1);
  });

  it('uses only --wall-light and --shadow-hard as colours', () => {
    const vars = [...riftCss.matchAll(/var\((--[\w-]+)\)/g)].map((m) => m[1]);
    expect(vars.length).toBeGreaterThan(0);
    for (const v of vars) expect(['--wall-light', '--shadow-hard']).toContain(v);
    expect(riftCss).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(riftCss).not.toMatch(/\b(rgb|rgba|hsl|hsla)\(/i);
  });

  it('has no gradient, blur, filter, opacity, shadow, url or !important', () => {
    expect(riftCss).not.toMatch(/gradient/i);
    expect(riftCss).not.toMatch(/blur\(/i);
    expect(riftCss).not.toMatch(/filter/i);
    expect(riftCss).not.toMatch(/opacity/i);
    expect(riftCss).not.toMatch(/box-shadow/i);
    expect(riftCss).not.toMatch(/url\(/i);
    expect(riftCss).not.toMatch(/!\s*important/);
  });

  it('keeps the widest polygon x values between 3% and 97%', () => {
    for (const k of keyframes) {
      const open = k.body.match(/50%\s*\{[^}]*polygon\(([^)]*)\)/);
      expect(open).not.toBeNull();
      for (const [x] of points(open![1])) {
        const n = Number.parseFloat(x);
        expect(x.endsWith('%')).toBe(true);
        expect(n).toBeGreaterThanOrEqual(3);
        expect(n).toBeLessThanOrEqual(97);
      }
    }
  });

  it('plays once, never loops', () => {
    expect(riftCss).not.toMatch(/infinite|iteration-count/);
  });

  it('starts and ends closed (0% and 100% match, 50% is wider)', () => {
    for (const k of keyframes) {
      const all = polygons(k.body);
      expect(all).toHaveLength(3);
      expect(all[0]).toBe(all[2]);
      expect(all[1]).not.toBe(all[0]);
      expect(k.body).toMatch(/0%\s*\{/);
      expect(k.body).toMatch(/100%\s*\{/);
    }
  });

  it('the core opens narrower than the rim, so the rim shows as an edge', () => {
    const width = (name: string) => {
      const k = keyframes.find((b) => b.head === `@keyframes ${name}`)!;
      const xs = points(polygons(k.body)[1]).map(([x]) => Number.parseFloat(x));
      return Math.max(...xs) - Math.min(...xs);
    };
    expect(width('rift-core')).toBeLessThan(width('rift-rim'));
  });

  it('sits at z-index 1 and covers the room stage', () => {
    const rift = riftBlocks.find((b) => b.head === '.rift')!;
    expect(rift.body).toMatch(/position:\s*absolute/);
    expect(rift.body).toMatch(/inset:\s*0/);
    expect(rift.body).toMatch(/z-index:\s*1\s*;/);
  });

  it('keeps the existing motion rules', () => {
    for (const sel of ['.room-canvas', '.intro .room-canvas', '.lunge .room-canvas', '.coin-pop', '.tick-down', '.stamp--land']) {
      expect(blocks.some((b) => b.head === sel)).toBe(true);
    }
    expect(css).toContain('@keyframes lights-on');
    expect(css).toContain('@keyframes lunge');
  });

  it('is hidden inside the reduced-motion block', () => {
    expect(reduced).toBeDefined();
    expect(reduced!.body).toMatch(/\.rift\s*\{\s*display:\s*none;?\s*\}/);
  });
});
