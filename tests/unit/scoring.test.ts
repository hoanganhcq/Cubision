import { it, expect } from 'vitest';
import { round } from '../../src/core/timer/battle';
import { score, goal, stats } from '../../src/core/timer/scoring';
it('scores displayed centiseconds only after both finishes, including +2 and DNF', () => {
  const r = round(0, false, false);
  const a = r.lanes[0]!,
    b = r.lanes[1]!;
  Object.assign(a, { startMs: 0, stopMs: 10001, moves: 40 });
  expect(score(r)).toBeNull();
  Object.assign(b, { startMs: 0, stopMs: 10009 });
  expect(score(r)?.winner).toBeNull();
  b.stopMs = 11000;
  expect(score(r)?.winner).toBe(0);
  a.plus = true;
  expect(score(r)).toMatchObject({ winner: 1, gapCs: 100 });
  b.dnf = true;
  const row = {
    ...score(r)!,
    names: [],
    id: 'a',
    matchId: 'm',
    round: 1,
    created: 0,
    format: '3',
    scramble: 'U',
  };
  const manual = { ...row, ...score(r, ['keyboard', 'smart'])! };
  expect(manual.results[0]).toMatchObject({
    method: 'keyboard',
    moves: null,
    tps: null,
  });
  expect(stats([manual], 0)).toMatchObject({ moves: '—', tps: '—' });
  expect(stats([manual, row], 0)).toMatchObject({ moves: '40.0', tps: '4.00' });
  expect(stats([row], 0)).toMatchObject({
    best: '12.00',
    mean: '12.00',
    rate: 100,
    wins: 1,
    tps: '4.00',
  });
  expect(stats([row], 1).best).toBe('—');
  a.dnf = true;
  expect(score(r)?.winner).toBeNull();
});
it('maps win thresholds', () =>
  expect(['3', '5', '7', 'target', 'endless'].map((f) => goal(f, 8))).toEqual([
    2,
    3,
    4,
    8,
    Infinity,
  ]));
