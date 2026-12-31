import { inspectionPenalty, warningAt } from './inspection';
export function lane(readyMs: number | null) {
  return {
    readyMs,
    startMs: null as number | null,
    stopMs: null as number | null,
    moves: 0,
    plus: false,
    dnf: false,
    early: false,
  };
}
export type Lane = ReturnType<typeof lane>;
export function round(
  at: number,
  inspection: boolean,
  race: boolean,
  firstReady?: number,
) {
  return {
    at,
    inspection,
    go: race ? at + (inspection ? 15000 : 0) + 3000 : null,
    lanes: [0, 1].map((i) =>
      lane(race || firstReady === undefined || firstReady === i ? at : null),
    ),
  };
}
export type Round = ReturnType<typeof round>;
export function advance(r: Round, now: number) {
  for (const l of r.lanes) {
    if (l.readyMs === null || l.stopMs !== null || l.startMs !== null) continue;
    if (r.go !== null) {
      if (now >= r.go) l.startMs = r.go;
    } else if (r.inspection && inspectionPenalty(now - l.readyMs) === 'DNF')
      dnf(l, l.readyMs + 17000);
  }
}
export function dnf(l: Lane, now: number) {
  if (l.readyMs === null || l.stopMs !== null) return;
  l.dnf = true;
  l.stopMs = now;
}
const POST_SOLVE_PLUS2_WINDOW_MS = 450;

export function packet(
  r: Round,
  l: Lane,
  now: number,
  move: boolean,
  solved: boolean,
) {
  advance(r, now);
  if (l.readyMs === null) return;
  if (l.stopMs !== null) {
    if (
      move &&
      !solved &&
      !l.dnf &&
      !l.plus &&
      l.startMs !== null &&
      now - l.stopMs >= 0 &&
      now - l.stopMs <= POST_SOLVE_PLUS2_WINDOW_MS
    ) {
      l.plus = true;
    }
    return;
  }
  if (move) {
    if (r.go !== null && now < r.go) {
      l.early = true;
      dnf(l, now);
      return;
    }
    if (l.startMs === null) {
      l.startMs = now;
      l.plus = r.inspection && inspectionPenalty(now - l.readyMs) === 'PLUS2';
    }
    l.moves++;
  }
  if (l.startMs !== null && solved) l.stopMs = now;
}
export function cue(r: Round, now: number) {
  const ms = now - r.at;
  if (r.go !== null && now >= r.go - 3000)
    return now < r.go
      ? String(Math.ceil((r.go - now) / 1000))
      : now < r.go + 900
        ? 'GO'
        : '';
  if (
    !r.inspection ||
    !r.lanes.some((l) => l.startMs === null && l.stopMs === null)
  )
    return '';
  return inspectionCue(ms);
}
export function inspectionCue(ms: number) {
  const warning = warningAt(ms);
  return (
    'Inspection · ' +
    (ms >= 15000
      ? '+2'
      : Math.ceil((15000 - ms) / 1000) +
        's' +
        (warning && ms - warning * 1000 < 1000 ? ' ⚠ ' + warning + 's' : ''))
  );
}
