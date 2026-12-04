import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(join(__dirname, 'pages.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

/** Returns the body of every `@media <query> { ... }` block, matching braces. */
function mediaBlocks(query: string): string[] {
  const out: string[] = [];
  const head = `@media ${query}`;
  let from = 0;
  for (;;) {
    const at = css.indexOf(head, from);
    if (at < 0) return out;
    const open = css.indexOf('{', at);
    let depth = 1;
    let i = open + 1;
    while (depth > 0 && i < css.length) {
      if (css[i] === '{') depth++;
      else if (css[i] === '}') depth--;
      i++;
    }
    out.push(css.slice(open + 1, i - 1));
    from = i;
  }
}

/** Returns the declarations of the first rule with exactly this selector, or ''. */
function rule(block: string, selector: string): string {
  const esc = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = new RegExp(`(?:^|\\})\\s*${esc}\\s*\\{([^}]*)\\}`).exec(block);
  return m ? m[1] : '';
}

const desktop = mediaBlocks('(min-width: 1024px)').filter((b) => b.includes('.presets'));
const phone = mediaBlocks('(max-width: 480px)').filter((b) => b.includes('.presets'));

describe('Home timer presets at desktop widths (>= 1024px)', () => {
  it('has a desktop block that styles the presets', () => {
    expect(desktop).toHaveLength(1);
  });

  it('lays presets in two columns, not one per row', () => {
    const r = rule(desktop[0], '.presets');
    expect(r).toMatch(/display:\s*grid/);
    expect(r).toMatch(/grid-template-columns:\s*1fr 1fr/);
  });

  it('lets an odd last preset (Custom) span a full row', () => {
    const r = rule(desktop[0], '.presets .btn:last-child:nth-child(odd)');
    expect(r).toMatch(/grid-column:\s*1\s*\/\s*-1/);
  });

  it('keeps preset buttons from overflowing their column', () => {
    const r = rule(desktop[0], '.presets .btn');
    expect(r).toMatch(/min-width:\s*0/);
    expect(r).toMatch(/white-space:\s*nowrap/);
  });

  it('tightens timer spacing so Start session and webcam buttons fit at 800px high', () => {
    expect(rule(desktop[0], '.timer')).toMatch(/gap:/);
    expect(rule(desktop[0], '.timer__side')).toMatch(/padding-top:/);
  });

  it('never hides or disables anything in the desktop block', () => {
    expect(desktop[0]).not.toMatch(/display:\s*none/);
    expect(desktop[0]).not.toMatch(/visibility:\s*hidden/);
    expect(desktop[0]).not.toMatch(/pointer-events:\s*none/);
    expect(desktop[0]).not.toMatch(/!important/);
  });
});

describe('Home timer presets at phone and tablet widths are unchanged', () => {
  it('keeps the phone two-column grid with Custom on its own row', () => {
    expect(phone).toHaveLength(1);
    expect(rule(phone[0], '.presets')).toMatch(/grid-template-columns:\s*1fr 1fr/);
    expect(rule(phone[0], '.presets .btn:last-child')).toMatch(/grid-column:\s*1\s*\/\s*-1/);
  });

  it('keeps the base presets rule as a wrapping flex row', () => {
    const base = css.slice(css.indexOf('.presets {'));
    const r = base.slice(0, base.indexOf('}'));
    expect(r).toMatch(/display:\s*flex/);
    expect(r).toMatch(/flex-wrap:\s*wrap/);
  });

  it('adds no new preset rule between 481px and 1023px', () => {
    const q = css.match(/@media \(min-width: (?:5\d\d|6\d\d|7\d\d)px\)[^{]*\{/g) ?? [];
    for (const head of q) {
      const [block] = mediaBlocks(head.replace('@media ', '').replace(/\s*\{$/, ''));
      expect(block).not.toContain('.presets');
    }
  });

  it('keeps the tablet two-column timer layout', () => {
    const tablet = mediaBlocks('(min-width: 600px) and (max-width: 1023px)').find((b) =>
      b.includes('.timer {'),
    );
    expect(rule(tablet ?? '', '.timer')).toMatch(/grid-template-columns:\s*1fr auto/);
  });
});
