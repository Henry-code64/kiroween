/// <reference types="node" />
// T9: source-read tests for angry-alert requirements the T2, T4 and T7 tests do not cover.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = (rel: string) => readFileSync(join(root, rel), 'utf8');
const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

const home = stripComments(read('src/pages/Home.tsx'));
const hook = stripComments(read('src/pages/useAngryAlert.ts'));
const sound = stripComments(read('src/pages/angrySound.ts'));
const core = stripComments(read('src/core/angryAlert.ts'));

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

describe('R12 and R16: Home wires the alert', () => {
  it('calls useAngryAlert with mood === "angry" and studying', () => {
    expect(home).toMatch(/import\s*\{\s*useAngryAlert\s*\}\s*from\s*'\.\/useAngryAlert'/);
    expect(home).toMatch(/useAngryAlert\(\s*mood === 'angry'\s*,\s*studying\s*\)/);
  });

  it('computes studying as study phase and not paused', () => {
    expect(home).toMatch(/const studying = timer\.timer\.phase === 'study' && !timer\.timer\.paused/);
  });

  it('calls the hook only once', () => {
    expect(home.match(/useAngryAlert\(/g)).toHaveLength(1);
  });

  it('sets data-shake on the .home element only', () => {
    expect(home.match(/data-shake/g)).toHaveLength(1);
    expect(home).toMatch(/<main id="main" className="home" data-shake=\{shaking \? '' : undefined\}>/);
  });

  it('does not set data-shake anywhere else in src (besides CSS and tests)', () => {
    const offenders = walk(join(root, 'src'))
      .filter((f) => /\.(tsx?|jsx?)$/.test(f) && !/\.test\.tsx?$/.test(f))
      .filter((f) => !f.endsWith('Home.tsx'))
      .filter((f) => stripComments(readFileSync(f, 'utf8')).includes('data-shake'));
    expect(offenders).toEqual([]);
  });
});

describe('R11: the hook stops the tone when the run ends', () => {
  it('calls the stop function in endRun, which runs when inactive and on cleanup', () => {
    expect(hook).toMatch(/const endRun = \(\) => \{[\s\S]*stopToneRef\.current\?\.\(\)[\s\S]*\}/);
    expect(hook).toMatch(/if \(!active\) \{\s*endRun\(\)/);
    expect(hook).toMatch(/return \(\) => \{[\s\S]*clearInterval\(id\)[\s\S]*endRun\(\)/);
  });

  it('only polls while angry and studying', () => {
    expect(hook).toMatch(/const active = angry && studying/);
    expect(hook).toMatch(/setInterval\(tick, TICK_MS\)/);
  });
});

describe('R9: reduced motion removes the shake but not the tone', () => {
  it('hook reads prefers-reduced-motion and gates only the shake', () => {
    expect(hook).toContain("prefers-reduced-motion: reduce");
    expect(hook).toMatch(/if \(shouldShake\(true, reduced\)\) \{[\s\S]*?setShaking\(true\)[\s\S]*?\n\s{6}\}\n\s{6}stopToneRef\.current\?\.\(\)\n\s{6}stopToneRef\.current = playAngryTone\(\)/);
  });
});

describe('R14: Demo Mode', () => {
  it('the hook does not import or use DEMO', () => {
    expect(hook).not.toMatch(/\bDEMO\b/);
    expect(hook).not.toMatch(/demoMode|core\/demo/);
  });

  it('the core timing does not import or use DEMO', () => {
    expect(core).not.toMatch(/\bDEMO\b|demoMode/);
  });
});

describe('R17: nothing is saved or sent', () => {
  const files: [string, string][] = [
    ['angryAlert.ts', core],
    ['angrySound.ts', sound],
    ['useAngryAlert.ts', hook],
  ];
  for (const [name, src] of files) {
    it(`${name} has no localStorage, sessionStorage, fetch(, dispatch( or cloud import`, () => {
      expect(src).not.toMatch(/localStorage|sessionStorage/);
      expect(src).not.toMatch(/\bfetch\(/);
      expect(src).not.toMatch(/dispatch\(/);
      expect(src).not.toMatch(/src\/cloud|\.\.\/cloud|\/cloud\//);
      expect(src).not.toMatch(/useGame|XMLHttpRequest|sendBeacon/);
    });
  }
});

describe('R15: core stays pure', () => {
  it('angryAlert.ts has no time, timers, DOM or forbidden imports', () => {
    expect(core).not.toMatch(/Date\.now|setTimeout|setInterval|Math\.random|\bwindow\b|\bdocument\b/);
    expect(core).not.toMatch(/from\s+'[^']*(room|pages|react)[^']*'/);
  });
});

describe('R10: sound made in code, no new asset or package', () => {
  it('no audio file anywhere under src/assets', () => {
    const audio = walk(join(root, 'src/assets')).filter((f) => /\.(mp3|wav|ogg|m4a|aac|flac|webm|opus|mid|midi)$/i.test(f));
    expect(audio).toEqual([]);
  });

  it('angrySound.ts imports nothing from assets or packages', () => {
    expect(sound).not.toMatch(/^\s*import\s/m);
    expect(sound).not.toMatch(/assets/);
    expect(sound).not.toMatch(/new Audio\(|<audio|\.mp3|\.wav|\.ogg/);
  });

  it('uses the Web Audio oscillator and gain', () => {
    expect(sound).toMatch(/createOscillator\(\)/);
    expect(sound).toMatch(/createGain\(\)/);
  });

  it('package.json has no audio package and no unexpected dependency', () => {
    const pkg = JSON.parse(read('package.json')) as { dependencies: Record<string, string>; devDependencies: Record<string, string> };
    const known = new Set([
      '@fontsource/atkinson-hyperlegible',
      '@fontsource/pixelify-sans',
      '@supabase/supabase-js',
      '@teachablemachine/pose',
      '@tensorflow-models/posenet',
      '@tensorflow/tfjs',
      'react',
      'react-dom',
      'zod',
      '@types/react',
      '@types/react-dom',
      '@vitejs/plugin-react',
      'fast-check',
      'typescript',
      'vite',
      'vitest',
    ]);
    const all = [...Object.keys(pkg.dependencies), ...Object.keys(pkg.devDependencies)];
    expect(all.filter((n) => !known.has(n))).toEqual([]);
    expect(all.filter((n) => /howler|tone|audio|sound|sfx|buzz|wavesurfer/i.test(n))).toEqual([]);
  });
});
