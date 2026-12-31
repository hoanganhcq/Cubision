import { it, expect } from 'vitest';
import { advance, round, packet, dnf, cue } from '../../src/core/timer/battle';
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
