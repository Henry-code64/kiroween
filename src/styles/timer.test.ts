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

const small = '(max-width: 480px)';
const tablet = '(min-width: 600px) and (max-width: 1023px)';
const desktop = '(min-width: 1024px)';

describe('timer panel', () => {
  it('has no max-width below 1024px and 480px from 1024px', () => {
    expect(decls(pages, '.timer')).not.toMatch(/max-width/);
    expect(decls(pages, '.timer', desktop)).toMatch(/max-width:\s*480px/);
  });
  it('has 16px padding at 480px and below', () => {
    expect(decls(pages, '.timer', small)).toMatch(/padding:\s*calc\(var\(--space\) \* 2\)/);
  });
  it('has two columns on tablets', () => {
    expect(decls(pages, '.timer', tablet)).toMatch(/grid-template-columns:\s*1fr auto/);
  });
});

describe('timer side', () => {
  it('is a grid of 144px and 1fr with a 24px gap', () => {
    const rule = decls(pages, '.timer__side');
    expect(rule).toMatch(/display:\s*grid/);
    expect(rule).toMatch(/grid-template-columns:\s*144px 1fr/);
    expect(rule).toMatch(/gap:\s*calc\(var\(--space\) \* 3\)/);
  });
  it('has a 16px gap at 480px and below', () => {
    expect(decls(pages, '.timer__side', small)).toMatch(/gap:\s*calc\(var\(--space\) \* 2\)/);
  });
  it('swaps border-top for border-left on tablets', () => {
    const rule = decls(pages, '.timer__side', tablet);
    expect(rule).toMatch(/border-top:\s*0/);
    expect(rule).toMatch(/border-left:\s*var\(--border\)/);
  });
});

describe('phone fit (T13)', () => {
  it('lets the hint span the whole row in every phase and width', () => {
    expect(decls(pages, '.timer__side > p')).toMatch(/grid-column:\s*1 \/ -1/);
  });
  it('puts two equal preset columns at 480px and below, Custom on its own row', () => {
    const rule = decls(pages, '.presets', small);
    expect(rule).toMatch(/display:\s*grid/);
    expect(rule).toMatch(/grid-template-columns:\s*1fr 1fr;/);
    expect(decls(pages, '.presets .btn', small)).toMatch(/padding:\s*0 4px/);
    expect(decls(pages, '.presets .btn', small)).toMatch(/white-space:\s*nowrap/);
    expect(decls(pages, '.presets .btn:last-child', small)).toMatch(/grid-column:\s*1 \/ -1/);
  });
  it('trims the timer gaps at 480px and below in 8px steps', () => {
    expect(decls(pages, '.timer', small)).toMatch(/gap:\s*calc\(var\(--space\) \* 2\)/);
    expect(decls(pages, '.timer__main', small)).toMatch(/gap:\s*var\(--space\)/);
    expect(decls(pages, '.timer__side', small)).toMatch(/padding-top:\s*calc\(var\(--space\) \* 2\)/);
  });
  it('places the phone rules after the base rules, so they win', () => {
    const css = strip(pages);
    const media = css.lastIndexOf('@media (max-width: 480px)');
    expect(media).toBeGreaterThan(css.indexOf('\n.presets {'));
    expect(media).toBeGreaterThan(css.indexOf('\n.timer__main {'));
    expect(css.slice(media)).toMatch(/\.presets \{[^}]*display:\s*grid/);
  });
});

describe('timer start buttons', () => {
  it('is a grid, and two equal columns for study and break', () => {
    expect(decls(pages, '.timer__start')).toMatch(/display:\s*grid/);
    for (const phase of ['study', 'break']) {
      const rule = decls(pages, `.timer[data-phase='${phase}'] .timer__start`);
      expect(rule).toMatch(/grid-template-columns:\s*1fr 1fr/);
    }
  });
});

describe('timer numbers use Atkinson with tabular figures (R6.5)', () => {
  const cases: [string, string, string][] = [
    ['.timer__readout', '64px', 'readout'],
    ['.timer-pill', '24px', 'pill'],
    ['.wheel__item', '24px', 'wheel item'],
  ];
  it.each(cases)('%s', (selector, size) => {
    const rule = decls(pages, selector);
    expect(rule).toMatch(new RegExp(`font:\\s*400 ${size}/1 var\\(--font-body\\)`));
    expect(rule).toMatch(/font-variant-numeric:\s*tabular-nums/);
  });
  it('keeps the selected wheel item at 32px', () => {
    expect(decls(pages, ".wheel__item[aria-selected='true']")).toMatch(/font-size:\s*32px/);
  });
  it('dims a paused readout with --bone-dim', () => {
    expect(decls(pages, '.timer[data-paused] .timer__readout')).toMatch(/color:\s*var\(--bone-dim\)/);
  });
  it('shows the status word at 16px bold', () => {
    const rule = decls(pages, '.timer__status');
    expect(rule).toMatch(/font-size:\s*16px/);
    expect(rule).toMatch(/font-weight:\s*700/);
  });
});

describe('wheel', () => {
  it('gets a lamp border on hover and focus-within', () => {
    expect(decls(pages, '.wheel:hover')).toMatch(/border-color:\s*var\(--lamp\)/);
    expect(decls(pages, '.wheel:focus-within')).toMatch(/border-color:\s*var\(--lamp\)/);
  });
  it('labels the unit "min"', () => {
    expect(decls(pages, '.wheel__band::after')).toMatch(/content:\s*'min'/);
  });
  it('draws the unit in --bone-dim at 14px (R6.4)', () => {
    const rule = decls(pages, '.wheel__band::after');
    expect(rule).toMatch(/color:\s*var\(--bone-dim\)/);
    expect(rule).toMatch(/font:\s*400 14px\/1 var\(--font-body\)/);
  });
  it('keeps the wheel 144px wide with 48px rows', () => {
    expect(decls(pages, '.wheel')).toMatch(/width:\s*144px/);
    expect(decls(pages, '.wheel__item')).toMatch(/height:\s*48px/);
  });
  it('keeps start buttons on 48px rows', () => {
    expect(decls(pages, '.timer__start')).toMatch(/grid-auto-rows:\s*48px/);
  });
  it('never sets outline or keyframes in timer and webcam rules (R20.2)', () => {
    expect(strip(pages)).not.toMatch(/@keyframes/);
    for (const sel of ['.wheel', '.wheel__list', '.wheel__item', '.timer', '.webcam__panel', '.webcam__live']) {
      expect(decls(pages, sel)).not.toMatch(/outline/);
    }
  });
});

describe('webcam', () => {
  it('keeps the setup box in the page flow', () => {
    for (const sel of ['.webcam', '.webcam__panel', '.webcam-slot', '.webcam__list']) {
      const rule = decls(pages, sel);
      expect(rule).not.toMatch(/position:\s*absolute/);
      expect(rule).not.toMatch(/margin-left:\s*auto/);
    }
    expect(decls(pages, '.webcam__panel')).toMatch(/max-width:\s*420px/);
  });
  it('has a slot and a bullet list', () => {
    expect(decls(pages, '.webcam-slot')).toMatch(/display:\s*grid/);
    expect(decls(pages, '.webcam__list')).toMatch(/list-style:\s*disc/);
  });
  it('keeps the live view', () => {
    expect(decls(pages, '.webcam__live')).toMatch(/width:\s*224px/);
  });
});

describe('no new motion, only known tokens', () => {
  const css = strip(pages);
  it('adds no transition or animation to timer and webcam rules', () => {
    const selectors = [
      '.timer', '.timer__main', '.timer__side', '.timer__start', '.timer__readout',
      '.timer__status', '.wheel', '.wheel__item', '.wheel__band::after',
      '.webcam-slot', '.webcam', '.webcam__panel', '.webcam__list', '.webcam__live',
    ];
    for (const sel of selectors) {
      expect(decls(pages, sel)).not.toMatch(/transition|animation/);
    }
  });
  it('uses only variables that tokens.css defines', () => {
    const defined = new Set([...tokens.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]));
    for (const m of css.matchAll(/var\((--[\w-]+)/g)) {
      expect(defined.has(m[1]), m[1]).toBe(true);
    }
  });
});
