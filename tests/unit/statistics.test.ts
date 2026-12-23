import { it, expect } from 'vitest';
import {
  Statistics,
  Series,
  summary,
  breakdown,
  allTime,
  subX,
  chartData,
  sizes,
  type Point,
} from '../../src/core/statistics';
function rows(...values: number[]): Point[] {
  return values.map((v, i) => ({
    id: String(i).padStart(6, '0'),
    sessionId: 'a',
    solvedAt: '2026-12-23T00:00:00Z',
    durationMs: Math.abs(v) * 1000,
    penalty: v < 0 ? 'DNF' : 'NONE',
  }));
}
it.each([
  [[10, 11, 12, 13, 14], 12000],
  [[10, 11, 12, 13, -1], 12000],
  [[10, 11, 12, -1, -1], null],
  [[10, 10, 10, 10, 10], 10000],
  [[10, 11, 12], 11000],
  [[10, 11, -1], null],
] as const)('basic %j', (v, expected) =>
  expect(new Statistics(rows(...v)).metric(v.length).current).toBe(expected),
);
it('empty, insufficient, all DNF', () => {
  expect(summary([]).mean).toBeUndefined();
  expect(new Statistics(rows(1)).metric(5).current).toBeUndefined();
  expect(summary(rows(-1, -1))).toMatchObject({
    valid: 0,
    success: 0,
    median: undefined,
  });
});
it('session population, penalties, strict sub, streak reset', () => {
  const data = rows(10, 13, -1, 12, 12);
  data[1] = { ...data[1]!, penalty: 'PLUS2' };
  const s = summary(data);
  expect(s).toMatchObject({
    mean: 12250,
    median: 12000,
    raw: 47000,
    success: 0.8,
    plus: 1,
    worst: 15000,
  });
  expect(s.sd).toBeCloseTo(Math.sqrt(3187500));
  expect(subX(data, 15)).toMatchObject({
    count: 3,
    current: 2,
    longest: 2,
    total: 5,
  });
  expect(new Statistics(rows(1.009, 1.019, 1.019)).metric(3).current).toBe(
    1010,
  );
});
it('PB ties, stable trimmed IDs, deletion, edit and undo, no cross-session averaging', () => {
  const data = rows(10, 10, 10, 10, 10, 10);
  const stats = new Statistics(data);
  expect(stats.metric(5).records).toHaveLength(1);
  expect(
    breakdown(stats.metric(5).best!.rows, 5)
      .filter((r) => r.removed)
      .map((r) => r.p.id),
  ).toEqual(['000000', '000004']);
  const old = new Statistics(rows(14, 13, 12, 11, 10, 9));
  expect(old.metric(5).best?.gain).toBe(1000);
  expect(new Statistics(old.rows.slice(0, -1)).metric(5).best?.ms).toBe(12000);
  expect(new Statistics(old.rows).metric(5).best?.ms).toBe(11000);
  old.rows[5] = { ...old.rows[5]!, penalty: 'DNF' };
  expect(new Statistics(old.rows).metric(5).best?.ms).toBe(12000);
  const archived = new Statistics(
    rows(9, 9, 9, 9, 9).map((p) => ({ ...p, sessionId: 'archived' })),
  );
  expect(
    allTime([stats.metric(5).best!, archived.metric(5).best!], 5)?.end
      .sessionId,
  ).toBe('archived');
  expect(
    allTime([...stats.metric(12).records, ...archived.metric(12).records], 12),
  ).toBeUndefined();
});
it('seeded rolling oracle across page boundaries and incremental update', () => {
  let seed = 1234;
  const random = () =>
    ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const data = rows(
    ...Array.from({ length: 650 }, () =>
      random() < 0.04 ? -1 : Math.floor(random() * 50000) / 1000,
    ),
  );
  data.forEach((p, i) => {
    if (random() < 0.1) data[i] = { ...p, penalty: 'PLUS2' };
  });
  const stats = new Statistics(data.slice(0, 30));
  for (const p of data.slice(30)) stats.append(p);
  for (const n of sizes) {
    const k = n <= 3 ? 0 : Math.ceil(n * 0.05);
    for (let i = n - 1; i < data.length; i++) {
      const window = data
        .slice(i + 1 - n, i + 1)
        .map((p) =>
          p.penalty === 'DNF'
            ? Infinity
            : Math.floor(p.durationMs / 10) + (p.penalty === 'PLUS2' ? 200 : 0),
        )
        .sort((a, b) => a - b)
        .slice(k, n - k);
      const avg =
        Math.round(window.reduce((a, b) => a + b, 0) / window.length) * 10;
      expect(stats.metric(n).values[i]).toBe(isFinite(avg) ? avg : null);
    }
  }
  expect(chartData(stats, 50).lines[1]?.data.at(-1)).toBe(
    stats.metric(5).current,
  );
});
it('matches the latest window on 1000 independent seeded sessions', () => {
  let seed = 42;
  function draw() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed;
  }
  for (let sample = 0; sample < 1000; sample++) {
    const data = rows(
      ...Array.from({ length: draw() % 125 }, () => (draw() % 17) / 100),
    );
    data.forEach((p, i) => {
      const roll = draw() % 13;
      data[i] = {
        ...p,
        penalty: roll === 0 ? 'DNF' : roll < 3 ? 'PLUS2' : 'NONE',
      };
    });
    const stats = new Statistics(data);
    for (const n of sizes) {
      if (data.length < n) continue;
      const trim = n <= 3 ? 0 : Math.ceil(n / 20);
      const scores = data
        .slice(-n)
        .map((p) =>
          p.penalty === 'DNF'
            ? Infinity
            : Math.floor(p.durationMs / 10) + (p.penalty === 'PLUS2' ? 200 : 0),
        )
        .sort((a, b) => a - b)
        .slice(trim, n - trim);
      const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
      expect(stats.metric(n).current).toBe(
        isFinite(mean) ? Math.round(mean) * 10 : null,
      );
    }
  }
});
it('benchmark ms: initial, rolling, append, penalty rebuild, chart', () => {
  for (const length of [100, 1000, 10000, 50000]) {
    const data = rows(
      ...Array.from({ length }, (_, i) => 10 + ((i * 7919) % 1999) / 100),
    );
    const now = () => performance.now();
    const a = now();
    const stats = new Statistics(data);
    summary(data);
    const b = now();
    for (const n of sizes.slice(1)) {
      const series = new Series(n);
      data.forEach((_, i) => series.add(data, i));
    }
    const c = now();
    stats.append({ ...data[0]!, id: 'new' });
    const d = now();
    data[0] = { ...data[0]!, penalty: 'PLUS2' };
    const rebuilt = new Statistics(data);
    const e = now();
    const chart = chartData(rebuilt, 0);
    const f = now();
    expect(chart.rows).toHaveLength(length);
    console.log(
      'BENCH',
      length,
      [b - a, c - b, d - c, e - d, f - e].map((v) => v.toFixed(3)).join(' '),
    );
  }
}, 30000);
