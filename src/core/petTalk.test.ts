import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { nextTalkDelayMs, pokeLine, talkLine } from './petTalk';

const at = (h: number, m: number) => new Date(2026, 11, 4, h, m, 0);
const timeText = (d: Date) =>
  `It's ${d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
const sweep = (fn: (r: number) => string) =>
  Array.from({ length: 100 }, (_, i) => fn(i / 100));

describe('talkLine', () => {
  it('gives the time on the hour', () => {
    const d = at(17, 0);
    for (const r of [0, 0.3, 0.99]) {
      expect(talkLine(d, { state: 'study' }, () => r)).toBe(timeText(d));
    }
  });

  it('can give a late line at night', () => {
    const lines = sweep((r) => talkLine(at(23, 15), { state: 'idle' }, () => r));
    expect(lines).toContain('It\'s late. Sleep soon?');
  });

  it('picks the greeting by hour at each boundary', () => {
    const greetings: Array<[number, string]> = [
      [4, "It's late. Sleep soon?"], [5, 'Good morning!'], [11, 'Good morning!'],
      [12, 'Good afternoon!'], [16, 'Good afternoon!'], [17, 'Good evening!'],
      [21, 'Good evening!'], [22, "It's late. Sleep soon?"], [0, "It's late. Sleep soon?"],
    ];
    for (const [h, g] of greetings) {
      expect(sweep((r) => talkLine(at(h, 7), { state: 'idle' }, () => r))).toContain(g);
    }
  });

  it('can give study lines with minutes left', () => {
    const lines = sweep((r) => talkLine(at(10, 7), { state: 'study', minutesLeft: 12 }, () => r));
    expect(lines).toContain("You've got this!");
    expect(lines).toContain('12 min left');
  });

  it('can give break lines and no study lines on break', () => {
    const lines = sweep((r) => talkLine(at(10, 7), { state: 'break', minutesLeft: 3 }, () => r));
    expect(lines).toContain('Drink some water');
    expect(lines).not.toContain("You've got this!");
  });

  it('can give spooky lines', () => {
    const lines = sweep((r) => talkLine(at(14, 7), { state: 'idle' }, () => r));
    expect(lines).toContain('Boo! Just me.');
  });

  it('keeps every line under 28 characters', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 23 }),
        fc.integer({ min: 0, max: 59 }),
        fc.constantFrom('study', 'break', 'idle'),
        fc.option(fc.integer({ min: 0, max: 999 }), { nil: undefined }),
        fc.double({ min: 0, max: 0.999999, noNaN: true }),
        (h, m, state, minutesLeft, r) =>
          talkLine(at(h, m), { state, minutesLeft }, () => r).length < 28,
      ),
    );
  });
});

describe('nextTalkDelayMs', () => {
  it('is between 30 and 60 seconds', () => {
    expect(nextTalkDelayMs(() => 0)).toBe(30000);
    expect(nextTalkDelayMs(() => 0.999999)).toBeLessThanOrEqual(60000);
    fc.assert(
      fc.property(fc.double({ min: 0, max: 0.999999, noNaN: true }), (r) => {
        const v = nextTalkDelayMs(() => r);
        return v >= 30000 && v <= 60000;
      }),
    );
  });
});

describe('pokeLine', () => {
  it('giggles or tells the time, never sends the user away, and fits the bubble', () => {
    for (let i = 0; i < 20; i++) {
      const line = pokeLine(new Date(2026, 11, 4, 18, 30), { state: 'study', minutesLeft: 12 }, () => i / 20)
      expect(line.length).toBeLessThan(28)
      expect(line.toLowerCase()).not.toContain('website')
    }
  })
})
