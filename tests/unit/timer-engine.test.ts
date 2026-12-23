import { beforeEach, describe, expect, it } from 'vitest';
import {
  MAX_DURATION_MS,
  TimerEngine,
  type TimerEvent,
} from '../../src/core/timer/timer-engine';
import { formatDuration } from '../../src/core/timer/format-duration';

describe('TimerEngine — pure Node / injected monotonic clock', () => {
  let nowMs: number;
  let id: number;
  let engine: TimerEngine;
  const down: TimerEvent = { type: 'DOWN', input: 'space', source: 'KEYBOARD' };
  const up: TimerEvent = { type: 'UP', input: 'space' };
  const tick: TimerEvent = { type: 'TICK' };
  const state = () => engine.getSnapshot();

  beforeEach(() => {
    nowMs = 0;
    id = 0;
    engine = new TimerEngine({ now: () => nowMs }, () => `attempt-${++id}`);
  });

  function start(startMs = 1000): void {
    nowMs = startMs - 300;
    engine.dispatch(down);
    nowMs = startMs;
    engine.dispatch(up);
    expect(state().state).toBe('RUNNING');
  }

  it('measures 1000 consecutive solves without rendering frames', () => {
    for (let i = 0; i < 1000; i++) {
      const begin = nowMs + 1000;
      start(begin);
      nowMs += i % 2 ? 61000.25 : 3600001.75;
      engine.dispatch(down);
      expect(state().result?.durationMs).toBe(nowMs - begin);
      engine.dispatch(up);
    }
  });

  it('starts IDLE without a fabricated result', () => {
    expect(state()).toEqual({
      state: 'IDLE',
      durationMs: 0,
      interrupted: false,
      clockInvalid: false,
      needsReview: false,
      result: null,
    });
    expect(Object.isFrozen(state())).toBe(true);
  });

  it.each([0, 100, 299])(
    'releases too early at %d ms without creating a solve',
    (releaseMs) => {
      engine.dispatch(down);
      expect(state().state).toBe('HOLDING');
      nowMs = releaseMs;
      engine.dispatch(up);
      expect(state().state).toBe('IDLE');
      expect(state().result).toBeNull();
    },
  );

  it('reaches READY at 300 ms but does not auto-start after a long hold', () => {
    engine.dispatch(down);
    nowMs = 299;
    engine.dispatch(tick);
    expect(state().state).toBe('HOLDING');
    nowMs = 300;
    engine.dispatch(tick);
    expect(state().state).toBe('READY');
    nowMs = 40_000;
    engine.dispatch(tick);
    expect(state().state).toBe('READY');
    engine.dispatch(up);
    expect(state().state).toBe('RUNNING');
    expect(state().durationMs).toBe(0);
  });

  it.each([300, 301])(
    'starts at %d ms even without a READY frame',
    (releaseMs) => {
      engine.dispatch(down);
      nowMs = releaseMs;
      engine.dispatch(up);
      expect(state().state).toBe('RUNNING');
    },
  );

  it('freezes raw stop-start and a stable result exactly once (TC-001/002)', () => {
    start(1000.2);
    nowMs = 13_345.9;
    engine.dispatch(down);
    const result = state().result;
    expect(result).toEqual({
      id: 'attempt-1',
      durationMs: nowMs - 1000.2,
      source: 'KEYBOARD',
      clockSource: 'DISPATCH',
      interrupted: false,
    });
    expect(Object.isFrozen(result)).toBe(true);
    engine.dispatch(down);
    engine.dispatch({ type: 'DOWN', input: 'pointer:2', source: 'TOUCH' });
    nowMs += 400;
    engine.dispatch(tick);
    expect(state().result).toBe(result);
    expect(state().state).toBe('STOPPED');
    engine.dispatch(up);
    engine.dispatch(down);
    expect(state().state).toBe('STOPPED'); // pointer:2 still down
    engine.dispatch(up);
    engine.dispatch({ type: 'UP', input: 'pointer:2' });
    engine.dispatch(down);
    expect(state().state).toBe('HOLDING');
  });

  it('ignores repeats both while holding and running', () => {
    engine.dispatch(down);
    nowMs = 200;
    engine.dispatch({ ...down, repeat: true });
    nowMs = 300;
    engine.dispatch(up);
    expect(state().state).toBe('RUNNING');
    nowMs = 700;
    engine.dispatch({ ...down, repeat: true });
    expect(state().state).toBe('RUNNING');
    engine.dispatch(down);
    expect(state().result?.durationMs).toBe(400);
  });

  it('ignores invalid transitions and duplicate up', () => {
    engine.dispatch(up);
    engine.dispatch({ type: 'RESOLVE' });
    engine.dispatch({ type: 'CANCEL', input: 'pointer:9' });
    engine.dispatch(tick);
    expect(state().state).toBe('IDLE');
    start();
    engine.dispatch(up);
    engine.dispatch({ type: 'RESOLVE' });
    expect(state().state).toBe('RUNNING');
  });

  it('measures independently of render frequency / wall clock', () => {
    start(1000.2);
    nowMs = 5000;
    engine.dispatch(tick);
    expect(state().durationMs).toBe(3999);
    nowMs = 22_345.9;
    engine.dispatch(down);
    expect(state().result?.durationMs).toBe(nowMs - 1000.2);
  });

  it('supports consecutive solves without stop-up rearming', () => {
    const results = [];
    for (let index = 0; index < 4; index++) {
      start(1000 + index * 20_000);
      nowMs += 12_345;
      engine.dispatch(down);
      results.push(state().result);
      engine.dispatch(up);
      expect(state().state).toBe('STOPPED');
    }
    expect(results.map((result) => result?.durationMs)).toEqual([
      12_345, 12_345, 12_345, 12_345,
    ]);
    expect(new Set(results.map((result) => result?.id)).size).toBe(4);
  });

  it('keeps last result on early release of the next hold', () => {
    start();
    nowMs += 1200;
    engine.dispatch(down);
    engine.dispatch(up);
    const previous = state().result;
    engine.dispatch(down);
    nowMs += 299;
    engine.dispatch(up);
    expect(state().state).toBe('STOPPED');
    expect(state().result).toBe(previous);
  });

  it('enforces pointer ownership and ignores mixed releases (TC-005)', () => {
    engine.dispatch({ type: 'DOWN', input: 'pointer:1', source: 'TOUCH' });
    engine.dispatch(down);
    nowMs = 500;
    engine.dispatch(up);
    expect(state().state).toBe('HOLDING');
    engine.dispatch({ type: 'UP', input: 'pointer:1' });
    expect(state().state).toBe('RUNNING');
    nowMs = 1000;
    engine.dispatch(down);
    expect(state().result?.source).toBe('TOUCH');
  });

  it.each([100, 500])(
    'pointer cancellation at %d ms never starts',
    (cancelMs) => {
      engine.dispatch({ type: 'DOWN', input: 'pointer:1', source: 'TOUCH' });
      nowMs = cancelMs;
      engine.dispatch(tick);
      engine.dispatch({ type: 'CANCEL', input: 'pointer:99' });
      expect(['HOLDING', 'READY']).toContain(state().state);
      engine.dispatch({ type: 'CANCEL', input: 'pointer:1' });
      engine.dispatch({ type: 'UP', input: 'pointer:1' });
      expect(state().state).toBe('IDLE');
      expect(state().result).toBeNull();
    },
  );

  it.each([100, 500])('focus loss cancels holding/ready at %d ms', (blurMs) => {
    engine.dispatch(down);
    nowMs = blurMs;
    engine.dispatch(tick);
    engine.dispatch({ type: 'INTERRUPT' });
    engine.dispatch(up);
    expect(state().state).toBe('IDLE');
  });

  it('focus loss during a solve keeps clock running and requires review (TC-003)', () => {
    start();
    nowMs = 5000;
    engine.dispatch({ type: 'INTERRUPT' });
    expect(state().state).toBe('RUNNING');
    nowMs = 10_000;
    engine.dispatch(down);
    expect(state().result?.durationMs).toBe(9000);
    expect(state().result?.interrupted).toBe(true);
    expect(state().needsReview).toBe(true);
    engine.dispatch(up);
    engine.dispatch(down);
    expect(state().state).toBe('STOPPED');
    engine.dispatch(up);
    engine.dispatch({ type: 'RESOLVE' });
    engine.dispatch(down);
    expect(state().state).toBe('HOLDING');
  });

  it('explicit reset clears result but latches any still-held input', () => {
    start();
    engine.dispatch(down);
    engine.dispatch({ type: 'RESET' });
    expect(state().state).toBe('IDLE');
    expect(state().result).toBeNull();
    engine.dispatch(down);
    expect(state().state).toBe('IDLE');
    engine.dispatch(up);
    engine.dispatch(down);
    expect(state().state).toBe('HOLDING');
  });

  it.each([NaN, Infinity, -1, 999])(
    'rejects invalid/backwards running clock %s, never creates a suspect result',
    (invalidMs) => {
      start();
      nowMs = invalidMs;
      engine.dispatch(tick);
      expect(state().clockInvalid).toBe(true);
      nowMs = 3000;
      engine.dispatch(down);
      expect(state().state).toBe('STOPPED');
      expect(state().result).toBeNull();
      expect(state().needsReview).toBe(true);
    },
  );

  it('rejects out-of-range duration, accepts exact 24 h', () => {
    start();
    nowMs = 1000 + MAX_DURATION_MS;
    engine.dispatch(down);
    expect(state().result?.durationMs).toBe(MAX_DURATION_MS);
    engine.dispatch(up);
    start(nowMs + 1000);
    nowMs += MAX_DURATION_MS + 1;
    engine.dispatch(down);
    expect(state().result).toBeNull();
    expect(state().clockInvalid).toBe(true);
  });

  it('zero hold still requires a distinct down/up', () => {
    engine = new TimerEngine({ now: () => nowMs }, () => 'zero', 0);
    engine.dispatch(down);
    expect(state().state).toBe('READY');
    engine.dispatch(up);
    expect(state().state).toBe('RUNNING');
  });

  it.each([-1, 49, 1050, NaN])('validates hold configuration %s', (holdMs) => {
    expect(() => new TimerEngine({ now: () => 0 }, () => 'id', holdMs)).toThrow(
      RangeError,
    );
  });
});

describe('duration display — raw remains ms, display truncates to cs', () => {
  it.each([
    [0, '0.00'],
    [12_349, '12.34'],
    [59_999, '59.99'],
    [60_000, '1:00.00'],
    [3_723_456, '1:02:03.45'],
    [86_400_000, '24:00:00.00'],
  ])('formats %i as %s', (durationMs, expected) => {
    expect(formatDuration(Number(durationMs))).toBe(expected);
  });
});
