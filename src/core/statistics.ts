import type { Solve } from '../features/solves/practice-solve';
export type Point = Pick<
  Solve,
  'id' | 'sessionId' | 'solvedAt' | 'durationMs' | 'penalty'
>;
export const sizes = [1, 3, 5, 12, 50, 100] as const;
export type Size = (typeof sizes)[number];
export const label = (n: Size) =>
  n === 1 ? 'Single' : n === 3 ? 'Mo3' : 'Ao' + n;
// null = DNF; undefined = insufficient data. Finite rolling scores are ms on BR-008's 10ms grid.
export type Score = number | null | undefined;
export const effective = (p: Pick<Point, 'durationMs' | 'penalty'>) =>
  p.penalty === 'DNF'
    ? null
    : p.durationMs + (p.penalty === 'PLUS2' ? 2000 : 0);
export function score(p: Pick<Point, 'durationMs' | 'penalty'>) {
  const ms = effective(p);
  return ms === null ? null : Math.floor(ms / 10) * 10;
}
const trim = (n: Size) => (n < 5 ? 0 : Math.ceil(n * 0.05));
export interface RecordPB {
  n: Size;
  ms: number;
  end: Point;
  rows: Point[];
  gain: number | null;
}
export function breakdown(rows: readonly Point[], n: Size) {
  const ordered = rows
    .map((p, i) => ({ p, i, v: score(p) }))
    .sort((a, b) => (a.v ?? Infinity) - (b.v ?? Infinity) || a.i - b.i);
  const k = trim(n);
  const removed = new Set(
    ordered.filter((_, i) => i < k || i >= n - k).map((x) => x.i),
  );
  return rows.map((p, i) => ({ p, removed: removed.has(i) }));
}
// Sliding multiset: ranked values only; original chronological IDs remain in rows.
// Each update touches at most n (<= 100) slots. A record materializes its window on demand.
export class Series {
  values: (number | null)[] = [];
  records: RecordPB[] = [];
  private sorted: number[] = [];
  private sum = 0;
  constructor(readonly n: Size) {}
  get best() {
    return this.records.at(-1);
  }
  get current() {
    return this.values.at(-1);
  }
  add(rows: readonly Point[], i: number) {
    const n = this.n,
      a = this.sorted;
    const v = score(rows[i]!) ?? Infinity;
    if (i >= n) {
      const old = score(rows[i - n]!) ?? Infinity;
      a.splice(a.indexOf(old), 1);
      if (isFinite(old)) this.sum -= old;
    }
    let lo = 0,
      hi = a.length;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (a[m]! <= v) lo = m + 1;
      else hi = m;
    }
    a.splice(lo, 0, v);
    if (isFinite(v)) this.sum += v;
    if (i + 1 < n) return;
    const k = trim(n);
    let sum = this.sum;
    for (let j = 0; j < k; j++) {
      const high = a[n - 1 - j]!;
      sum -= a[j]! + (isFinite(high) ? high : 0);
    }
    const result =
      a[n - 1 - k] === Infinity
        ? null
        : Math.round(sum / ((n - 2 * k) * 10)) * 10;
    this.values[i] = result;
    const previous = this.best;
    if (result !== null && (!previous || result < previous.ms))
      this.records.push({
        n,
        ms: result,
        end: rows[i]!,
        get rows() {
          return rows.slice(i + 1 - n, i + 1);
        },
        gain: previous ? previous.ms - result : null,
      });
  }
  at(rows: readonly Point[], i: number): Detail | undefined {
    const ms = this.values[i];
    if (ms === undefined) return;
    return {
      ms,
      n: this.n,
      end: rows[i]!,
      rows: rows.slice(i + 1 - this.n, i + 1),
      gain: null,
    };
  }
}
// Input is chronological (solvedAt,id), one session, no tombstones.
export class Statistics {
  series = sizes.map((n) => new Series(n));
  index = new Map<string, number>();
  rows: Point[] = [];
  constructor(rows: readonly Point[] = []) {
    for (const p of rows) this.append(p);
  }
  append(p: Point) {
    const i = this.rows.length;
    this.index.set(p.id, i);
    this.rows.push(p);
    for (const s of this.series) s.add(this.rows, i);
  }
  metric(n: Size) {
    return this.series.find((s) => s.n === n)!;
  }
}
export function allTime(records: readonly RecordPB[], n: Size) {
  return records
    .filter((r) => r.n === n)
    .sort(
      (a, b) =>
        a.ms - b.ms ||
        a.end.solvedAt.localeCompare(b.end.solvedAt) ||
        a.end.id.localeCompare(b.end.id),
    )[0];
}
export function summary(rows: readonly Point[]) {
  const times: number[] = [];
  let raw = 0,
    plus = 0;
  for (const p of rows) {
    const t = effective(p);
    if (t === null) continue;
    times.push(t);
    raw += p.durationMs;
    if (p.penalty === 'PLUS2') plus++;
  }
  times.sort((a, b) => a - b);
  const valid = times.length,
    total = rows.length,
    mid = Math.floor(valid / 2);
  const mean = valid ? times.reduce((a, b) => a + b, 0) / valid : undefined;
  return {
    valid,
    total,
    plus,
    dnf: total - valid,
    raw: valid ? raw : undefined,
    mean,
    median: valid
      ? (times[mid]! + times[Math.floor((valid - 1) / 2)]!) / 2
      : undefined,
    sd:
      mean === undefined
        ? undefined
        : Math.sqrt(times.reduce((a, t) => a + (t - mean) ** 2, 0) / valid),
    success: total ? valid / total : undefined,
    worst: times.at(-1),
  };
}
export function subX(rows: readonly Point[], seconds: number) {
  let count = 0,
    current = 0,
    longest = 0;
  for (const p of rows) {
    const t = effective(p);
    if (t !== null && t < seconds * 1000) {
      count++;
      current++;
      longest = Math.max(current, longest);
    } else current = 0;
  }
  return {
    count,
    current,
    longest,
    total: rows.length,
    rate: rows.length ? count / rows.length : undefined,
  };
}
export function chartData(stats: Statistics, limit: number) {
  const start = Math.max(0, stats.rows.length - (limit || stats.rows.length));
  const rows = stats.rows.slice(start);
  const times = rows.map(effective).filter((t) => t !== null);
  let min = Infinity,
    max = 0;
  for (const t of times) {
    min = Math.min(min, t);
    max = Math.max(max, t);
  }
  const width = Math.max(100, Math.ceil((max - min) / 1500) * 100);
  const bins = new Map<number, number>();
  for (const t of times) {
    const b = Math.floor(t / width) * width;
    bins.set(b, (bins.get(b) ?? 0) + 1);
  }
  return {
    start,
    rows,
    valid: times.length,
    width,
    bins: [...bins].sort((a, b) => a[0] - b[0]),
    lines: stats.series
      .filter((s) => s.n !== 3)
      .map((s) => ({
        n: s.n,
        data: Array.from(
          { length: rows.length },
          (_, i) => s.values[start + i] ?? null,
        ),
        records: s.records.filter((r) => stats.index.get(r.end.id)! >= start),
      })),
  };
}
export type Detail = Omit<RecordPB, 'ms'> & { ms: number | null };
