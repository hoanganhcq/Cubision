import { it, expect } from 'vitest';
import {
  advance,
  round,
  packet,
  dnf,
  cue,
  elapsedMs,
  timerStart,
  timerStop,
} from '../../src/core/timer/battle';
import { score } from '../../src/core/timer/scoring';
it.each([14999, 15000, 16999, 17000])('Classic inspection %i', (ms) => {
  const r = round(200, true, false),
    a = r.lanes[0]!,
    b = r.lanes[1]!;
  expect(cue(r, 8200)).toContain('8s');
  expect(cue(r, 12200)).toContain('12s');
  packet(r, a, 300, true, false);
  packet(r, a, 501.25, true, true);
  packet(r, b, 200 + ms, true, false);
  expect(a.stopMs).toBe(501.25);
  expect(a.moves).toBe(2);
  expect(b.plus).toBe(ms >= 15000 && ms < 17000);
  expect(b.dnf).toBe(ms >= 17000);
});
it.each([true, false])('Race common GO and false start %s', (inspection) => {
  const r = round(0, inspection, true),
    go = inspection ? 18000 : 3000;
  expect(cue(r, go - 1000)).toBe('1');
  advance(r, go + 300);
  expect(r.lanes.map((l) => l.startMs)).toEqual([go, go]);
  const other = round(0, inspection, true);
  packet(other, other.lanes[0]!, go - 1, true, false);
  expect(other.lanes[0]?.early).toBe(true);
  packet(other, other.lanes[1]!, go, true, false);
  expect(other.lanes[1]?.plus).toBe(false);
  dnf(other.lanes[1]!, go + 100);
  expect(other.lanes.every((l) => l.dnf)).toBe(true);
});
it('Classic keeps a late player outside the first inspection and freezes results', () => {
  const r = round(100, true, false, 1);
  const waiting = r.lanes[0]!,
    first = r.lanes[1]!;
  packet(r, first, 200, true, false);
  packet(r, first, 2500, true, true);
  advance(r, 30000);
  expect(waiting.stopMs).toBeNull();
  expect(waiting.dnf).toBe(false);
  waiting.readyMs = 31000;
  packet(r, waiting, 46000, true, false);
  expect(waiting.plus).toBe(true);
  expect(first.stopMs).toBe(2500);
});
it('marks post-solve overshoot move within 450ms as +2 in Battle', () => {
  const r = round(0, false, false),
    a = r.lanes[0]!,
    b = r.lanes[1]!;
  packet(r, a, 100, true, false);
  packet(r, a, 1000, true, true);
  expect(a.stopMs).toBe(1000);
  expect(a.plus).toBe(false);
  packet(r, a, 1350, true, false);
  expect(a.plus).toBe(true);
  expect(a.stopMs).toBe(1000);
  packet(r, b, 100, true, false);
  packet(r, b, 1000, true, true);
  packet(r, b, 1600, true, false);
  expect(b.plus).toBe(false);
});

it('Bluetooth timer Classic keeps the exact hardware time and inspection penalty', () => {
  const r = round(1000.3, true, false, 0),
    a = r.lanes[0]!,
    b = r.lanes[1]!;
  timerStart(r, a, 16500.7);
  expect(a.plus).toBe(true);
  expect(elapsedMs(a, 17500.7)).toBeCloseTo(1000);
  // Our clock says 10.05 s; the hardware time wins and is not rounded down.
  timerStop(a, 9870, 26550.7);
  timerStop(a, 1, 26600);
  expect(elapsedMs(a, 99999)).toBe(9870);
  b.readyMs = 30000;
  timerStart(r, b, 47001);
  expect(b.dnf).toBe(true);
  expect(b.runMs).toBeNull();
  expect(score(r, ['timer', 'smart'])?.results[0]).toMatchObject({
    cs: 1187,
    method: 'timer',
    moves: null,
    tps: null,
  });
});
it('Bluetooth timer ignores stray stops and falls back to arrival time', () => {
  const r = round(0, false, false),
    a = r.lanes[0]!;
  timerStop(a, 5000, 100);
  expect(a.stopMs).toBeNull();
  timerStart(r, a, 200);
  timerStop(a, null, 8200);
  expect(elapsedMs(a, 0)).toBe(8000);
});
it('Bluetooth timer restarted mid-solve still counts from the first start', () => {
  const r = round(0, false, false),
    a = r.lanes[0]!;
  timerStart(r, a, 100);
  timerStart(r, a, 9100);
  timerStop(a, 500, 9700);
  expect(elapsedMs(a, 0)).toBe(9500);
});
it('Bluetooth timer Race counts from GO and catches early lifts in the countdown', () => {
  const r = round(0, true, true),
    a = r.lanes[0]!,
    b = r.lanes[1]!;
  // Inspection phase: an accidental start neither counts nor disqualifies.
  timerStart(r, a, 5000);
  timerStop(a, 700, 5800);
  expect([a.stopMs, a.dnf]).toEqual([null, false]);
  timerStart(r, b, 17999);
  expect([b.early, b.dnf]).toEqual([true, true]);
  timerStart(r, a, 18250);
  timerStop(a, 10000, 28400);
  expect(elapsedMs(a, 0)).toBe(10250);
});
