import { elapsedMs, type Round } from './battle';
import { formatDuration } from './format-duration';
export type BattleInput = 'smart' | 'keyboard' | 'timer';
export function goal(format: string, n: number) {
  return format === 'endless'
    ? Infinity
    : format === 'target'
      ? n
      : (Number(format) + 1) / 2;
}
export function score(r: Round, inputs: readonly BattleInput[] = []) {
  if (r.lanes.some((l) => l.stopMs === null)) return null;
  const results = r.lanes.map((l, i) => {
    const raw = elapsedMs(l, l.stopMs!);
    const method = inputs[i] ?? 'smart';
    const smart = method === 'smart';
    const cs = l.dnf ? null : Math.floor((raw + (l.plus ? 2000 : 0)) / 10);
    return {
      rawMs: raw,
      cs,
      method,
      moves: smart ? l.moves : null,
      tps: !smart ? null : raw ? (1000 * l.moves) / raw : 0,
      plus: l.plus,
      early: l.early,
    };
  });
  const a = results[0]!.cs,
    b = results[1]!.cs;
  return {
    results,
    winner: a === b ? null : (a ?? Infinity) < (b ?? Infinity) ? 0 : 1,
    gapCs: a === null || b === null ? null : Math.abs(a - b),
  };
}
export type Row = NonNullable<ReturnType<typeof score>> & {
  id: string;
  matchId: string;
  round: number;
  names: string[];
  scramble: string;
  created: number;
  format: string;
};
export function time(v: Row['results'][number]) {
  return v.cs === null
    ? 'DNF'
    : formatDuration(v.cs * 10) + (v.plus ? ' (+2)' : '');
}
export function stats(rows: Row[], i: number) {
  const valid = rows.map((r) => r.results[i]!).filter((v) => v.cs !== null);
  const avg = (fn: (v: (typeof valid)[number]) => number) =>
    valid.reduce((sum, v) => sum + fn(v), 0) / valid.length;
  const measured = valid.filter((v) => v.moves != null && v.tps != null);
  const wins = rows.filter((r) => r.winner === i).length;
  return {
    wins,
    rate: rows.length ? Math.round((100 * wins) / rows.length) : 0,
    best: valid.length
      ? formatDuration(
          valid.reduce((min, v) => Math.min(min, v.cs!), Infinity) * 10,
        )
      : '—',
    mean: valid.length
      ? formatDuration(Math.round(avg((v) => v.cs!)) * 10)
      : '—',
    moves: measured.length
      ? (measured.reduce((n, v) => n + v.moves!, 0) / measured.length).toFixed(
          1,
        )
      : '—',
    tps: measured.length
      ? (measured.reduce((n, v) => n + v.tps!, 0) / measured.length).toFixed(2)
      : '—',
  };
}
