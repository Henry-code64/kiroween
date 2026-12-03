/// <reference types="node" />
import { readFileSync } from 'node:fs';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  ALERT_REPEAT_MS,
  SHAKE_MS,
  initialAlertState,
  shouldShake,
  stepAlert,
  type AlertState,
} from './angryAlert';

const on = (nowMs: number) => ({ nowMs, angry: true, studying: true });

describe('constants', () => {
  it('uses 10 s repeat and a shake under 500 ms', () => {
    expect(ALERT_REPEAT_MS).toBe(10_000);
    expect(SHAKE_MS).toBeLessThan(500);
  });
});

describe('stepAlert', () => {
  it('plays at the start of a run', () => {
    const r = stepAlert(initialAlertState, on(1000));
    expect(r.play).toBe(true);
    expect(r.state).toEqual({ startedMs: 1000, plays: 1 });
  });

  it('does not play again right after the first play', () => {
    const first = stepAlert(initialAlertState, on(1000));
    const r = stepAlert(first.state, on(1250));
    expect(r.play).toBe(false);
    expect(r.state).toEqual(first.state);
  });

  it('does not play at 9999 ms after the start', () => {
    const first = stepAlert(initialAlertState, on(1000));
    const r = stepAlert(first.state, on(1000 + ALERT_REPEAT_MS - 1));
    expect(r.play).toBe(false);
    expect(r.state.plays).toBe(1);
  });

  it('plays at exactly 10000 ms after the start', () => {
    const first = stepAlert(initialAlertState, on(1000));
    const r = stepAlert(first.state, on(1000 + ALERT_REPEAT_MS));
    expect(r.play).toBe(true);
    expect(r.state).toEqual({ startedMs: 1000, plays: 2 });
  });

  it('never plays a third time', () => {
    let s: AlertState = initialAlertState;
    let plays = 0;
    for (const t of [0, 10_000, 10_250, 20_000, 60_000, 1_000_000]) {
      const r = stepAlert(s, on(t));
      s = r.state;
      if (r.play) plays++;
    }
    expect(plays).toBe(2);
    expect(s.plays).toBe(2);
  });

  it('starts a new run after the slime stops being angry', () => {
    const a = stepAlert(initialAlertState, on(0));
    const b = stepAlert(a.state, on(10_000));
    expect(b.state.plays).toBe(2);
    const calm = stepAlert(b.state, { nowMs: 11_000, angry: false, studying: true });
    expect(calm.state).toEqual(initialAlertState);
    const again = stepAlert(calm.state, on(12_000));
    expect(again.play).toBe(true);
    expect(again.state).toEqual({ startedMs: 12_000, plays: 1 });
  });

  it('gives no repeat when the player is back before 10 s', () => {
    const a = stepAlert(initialAlertState, on(0));
    const back = stepAlert(a.state, { nowMs: 5000, angry: false, studying: true });
    expect(back.play).toBe(false);
    expect(back.state).toEqual(initialAlertState);
    // Still calm at 10 s: no play.
    const later = stepAlert(back.state, { nowMs: 10_000, angry: false, studying: true });
    expect(later.play).toBe(false);
    expect(later.state).toEqual(initialAlertState);
  });

  it('does not play and resets when studying turns false mid-run', () => {
    const a = stepAlert(initialAlertState, on(0));
    const r = stepAlert(a.state, { nowMs: 10_000, angry: true, studying: false });
    expect(r.play).toBe(false);
    expect(r.state).toEqual(initialAlertState);
  });

  it('does not play when angry but not studying, from the initial state', () => {
    const r = stepAlert(initialAlertState, { nowMs: 0, angry: true, studying: false });
    expect(r.play).toBe(false);
    expect(r.state).toEqual(initialAlertState);
  });

  it('does not play when studying but not angry', () => {
    const r = stepAlert(initialAlertState, { nowMs: 0, angry: false, studying: true });
    expect(r.play).toBe(false);
    expect(r.state).toEqual(initialAlertState);
  });

  it('does not mutate the input state or the initial state', () => {
    const before = { ...initialAlertState };
    stepAlert(initialAlertState, on(5));
    expect(initialAlertState).toEqual(before);
    const s: AlertState = { startedMs: 0, plays: 1 };
    stepAlert(s, on(10_000));
    expect(s).toEqual({ startedMs: 0, plays: 1 });
  });

  it('treats non-finite nowMs as no change while active', () => {
    for (const bad of [NaN, Infinity, -Infinity]) {
      expect(stepAlert(initialAlertState, on(bad))).toEqual({ state: initialAlertState, play: false });
      const mid: AlertState = { startedMs: 0, plays: 1 };
      const r = stepAlert(mid, on(bad));
      expect(r.play).toBe(false);
      expect(r.state).toEqual(mid);
    }
  });

  it('still ends the run on a non-finite nowMs when no longer active', () => {
    const mid: AlertState = { startedMs: 0, plays: 1 };
    const r = stepAlert(mid, { nowMs: NaN, angry: false, studying: true });
    expect(r.play).toBe(false);
    expect(r.state).toEqual(initialAlertState);
  });

  it('handles negative and zero times', () => {
    const a = stepAlert(initialAlertState, on(-5000));
    expect(a.play).toBe(true);
    expect(stepAlert(a.state, on(-5000 + ALERT_REPEAT_MS)).play).toBe(true);
  });

  it('does not repeat if the clock goes backwards', () => {
    const a = stepAlert(initialAlertState, on(50_000));
    expect(stepAlert(a.state, on(0)).play).toBe(false);
  });
});

describe('shouldShake truth table', () => {
  it.each([
    [true, false, true],
    [true, true, false],
    [false, false, false],
    [false, true, false],
  ])('play=%s reducedMotion=%s -> %s', (play, reduced, expected) => {
    expect(shouldShake(play, reduced)).toBe(expected);
  });
});

describe('properties', () => {
  const stepArb = fc.record({
    dt: fc.integer({ min: 0, max: 30_000 }),
    angry: fc.boolean(),
    studying: fc.boolean(),
  });

  it('plays at most twice in any run and never while studying is false', () => {
    fc.assert(
      fc.property(fc.array(stepArb, { maxLength: 80 }), (steps) => {
        let s: AlertState = initialAlertState;
        let t = 0;
        let playsInRun = 0;
        for (const st of steps) {
          t += st.dt;
          const r = stepAlert(s, { nowMs: t, angry: st.angry, studying: st.studying });
          if (!st.studying) expect(r.play).toBe(false);
          if (!(st.angry && st.studying)) {
            expect(r.state).toEqual(initialAlertState);
            playsInRun = 0;
          }
          if (r.play) playsInRun++;
          expect(playsInRun).toBeLessThanOrEqual(2);
          expect(r.state.plays).toBeLessThanOrEqual(2);
          s = r.state;
        }
      }),
    );
  });

  it('plays at most twice with arbitrary (even non-finite) times', () => {
    fc.assert(
      fc.property(fc.array(fc.oneof(fc.double({ noNaN: false }), fc.integer()), { maxLength: 60 }), (times) => {
        let s: AlertState = initialAlertState;
        let plays = 0;
        for (const t of times) {
          const r = stepAlert(s, on(t));
          if (r.play) plays++;
          s = r.state;
        }
        expect(plays).toBeLessThanOrEqual(2);
      }),
    );
  });

  it('never plays while studying is false for any state and time', () => {
    fc.assert(
      fc.property(
        fc.record({
          startedMs: fc.option(fc.double(), { nil: null }),
          plays: fc.constantFrom<0 | 1 | 2>(0, 1, 2),
        }),
        fc.double(),
        fc.boolean(),
        (state, nowMs, angry) => {
          const r = stepAlert(state, { nowMs, angry, studying: false });
          expect(r.play).toBe(false);
          expect(r.state).toEqual(initialAlertState);
        },
      ),
    );
  });

  it('second play comes no earlier than ALERT_REPEAT_MS after the first', () => {
    fc.assert(
      fc.property(fc.array(fc.integer({ min: 0, max: 5000 }), { maxLength: 40 }), (dts) => {
        let s: AlertState = initialAlertState;
        let t = 0;
        let first: number | null = null;
        for (const dt of dts) {
          t += dt;
          const r = stepAlert(s, on(t));
          if (r.play) {
            if (first === null) first = t;
            else expect(t - first).toBeGreaterThanOrEqual(ALERT_REPEAT_MS);
          }
          s = r.state;
        }
      }),
    );
  });
});

describe('purity (source read)', () => {
  const src = readFileSync(new URL('./angryAlert.ts', import.meta.url), 'utf8').replace(
    /\/\*[\s\S]*?\*\/|\/\/.*$/gm,
    '',
  );
  it.each(['Date.now', 'Math.random', 'window', 'document'])('does not use %s', (word) => {
    expect(src).not.toContain(word);
  });
  it('does not import from room, pages or React', () => {
    expect(src).not.toMatch(/from\s+['"][^'"]*(room|pages|react)/);
  });
});
