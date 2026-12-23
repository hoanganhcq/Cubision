import { MAX_SESSIONS, MAX_SOLVES, object, parse, validate } from './schema';
import type { Session } from '../database';
import type { Solve } from '../../features/solves/practice-solve';

export interface Choice {
  key: string;
  name: string;
  rank: number;
  count: number;
  event: string;
  support: 'yes' | 'unknown' | 'no';
  invalid: number;
  errors: string[];
  bestMs: number | null;
  from: string;
  to: string;
}
export interface CsSession extends Choice {
  rows: unknown[];
}
export interface Mapping {
  key: string;
  name: string;
  confirmed: boolean;
}
function decode(value: unknown) {
  return typeof value === 'string' ? parse(value) : value;
}
// cs0x7f/cstimer: src/js/lib/{storage,tdconverter}.js and src/js/stats/stats.js.
export function catalog(data: unknown): CsSession[] {
  if (!object(data) || 'format' in data || 'schemaVersion' in data)
    throw Error('format');
  const props = decode(data.properties ?? {});
  if (!object(props)) throw Error('schema:properties');
  const meta = decode(props.sessionData ?? {});
  if (!object(meta)) throw Error('schema:sessionData');
  const list: CsSession[] = [];
  let total = 0;
  for (const [key, raw] of Object.entries(data)) {
    const match = /^session([1-9]\d*)$/.exec(key);
    if (!match) continue;
    const index = match[1]!;
    const m = meta[index] ?? {};
    const rows: unknown = decode(raw);
    if (!Array.isArray(rows) || !object(m)) throw Error('schema:' + key);
    total += rows.length;
    if (total > MAX_SOLVES || list.length >= MAX_SESSIONS) throw Error('size');
    const type = (object(m.opt) ? m.opt.scrType : undefined) ?? m.scr;
    const event = typeof type === 'string' ? type : '';
    const support = event === '333' ? 'yes' : !event ? 'unknown' : 'no';
    list.push({
      key,
      name:
        typeof m.name === 'string' && m.name.trim()
          ? m.name
          : 'csTimer Session ' + index,
      rank:
        typeof m.rank === 'number' && Number.isSafeInteger(m.rank) && m.rank > 0
          ? m.rank
          : Number(index),
      event,
      support,
      count: rows.length,
      rows,
      ...summarize(rows, key),
    });
  }
  if (!list.length) throw Error('format');
  return list.sort(
    (a, b) =>
      a.rank - b.rank || Number(a.key.slice(7)) - Number(b.key.slice(7)),
  );
}
function readRow(row: unknown, path: string) {
  if (
    !Array.isArray(row) ||
    !Array.isArray(row[0]) ||
    typeof row[1] !== 'string' ||
    typeof row[2] !== 'string'
  )
    throw Error('schema:' + path);
  const [timing, scramble, comment, seconds] = row;
  if (
    typeof seconds !== 'number' ||
    !Number.isSafeInteger(seconds) ||
    seconds <= 0 ||
    seconds > 253402300799
  )
    throw Error('timestamp:' + path);
  const [penalty, durationMs] = timing;
  if (![0, 2000, -1].includes(penalty)) throw Error('penalty:' + path);
  if (
    typeof durationMs !== 'number' ||
    !Number.isSafeInteger(durationMs) ||
    durationMs < 0 ||
    durationMs > 86400000 ||
    scramble.length > 4096 ||
    comment.length > 2000
  )
    throw Error('schema:' + path);
  return {
    penalty,
    durationMs,
    scramble,
    comment,
    solvedAt: new Date(seconds * 1000).toISOString(),
  };
}
function summarize(rows: unknown[], key: string) {
  let invalid = 0,
    bestMs: number | null = null,
    from = '',
    to = '';
  const errors: string[] = [];
  rows.forEach((row, i) => {
    try {
      const r = readRow(row, key + '.' + (i + 1));
      if (!from || r.solvedAt < from) from = r.solvedAt;
      if (r.solvedAt > to) to = r.solvedAt;
      if (r.penalty !== -1) {
        const ms = r.durationMs + r.penalty;
        bestMs = bestMs === null ? ms : Math.min(bestMs, ms);
      }
    } catch (e) {
      invalid++;
      if (errors.length < 20)
        errors.push(e instanceof Error ? e.message : 'schema:' + key);
    }
  });
  return { invalid, errors, bestMs, from, to };
}
// UUIDv8: stable per source slot + first recorded solve. Row ordinal preserves ties.
async function identity(seed: string) {
  const bytes = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(seed),
  );
  return Array.from(new Uint8Array(bytes), (n) =>
    n.toString(16).padStart(2, '0'),
  ).join('');
}
function uuid(hex: string) {
  return (
    hex.slice(0, 8) +
    '-' +
    hex.slice(8, 12) +
    '-8' +
    hex.slice(13, 16) +
    '-a' +
    hex.slice(17, 20) +
    '-' +
    hex.slice(20, 32)
  );
}
export async function convert(list: CsSession[], selection: Mapping[]) {
  const sessions: Session[] = [],
    solves: Solve[] = [];
  if (!selection.length) throw Error('selection');
  for (const mapping of selection) {
    const group = list.find((s) => s.key === mapping.key);
    if (
      !group ||
      group.support === 'no' ||
      (group.support === 'unknown' && !mapping.confirmed)
    )
      throw Error('selection');
    const { rows, key, rank } = group;
    const first = rows[0];
    const hex = await identity(
      JSON.stringify([
        'csTimer',
        key,
        Array.isArray(first) ? first[3] : group.name,
        Array.isArray(first) ? first[1] : '',
      ]),
    );
    const sessionId = uuid(hex);
    let start = '',
      end = '';
    for (const [i, row] of rows.entries()) {
      const { penalty, durationMs, scramble, comment, solvedAt } = readRow(
        row,
        key + '.' + (i + 1),
      );
      if (!start || solvedAt < start) start = solvedAt;
      if (solvedAt > end) end = solvedAt;
      solves.push({
        id: uuid(i.toString(16).padStart(8, '0') + hex),
        sessionId,
        solvedAt,
        createdAt: solvedAt,
        updatedAt: solvedAt,
        deletedAt: null,
        revision: 1,
        source: 'CSTIMER',
        clockSource: null,
        inspectionMs: null,
        durationMs,
        interrupted: false,
        penalty: penalty === 2000 ? 'PLUS2' : penalty === -1 ? 'DNF' : 'NONE',
        penaltyReason: 'MANUAL_OVERRIDE',
        puzzleType: '333',
        orientation: 'U_WHITE_F_GREEN',
        generator: 'csTimer',
        scramble,
        comment,
      });
    }
    const createdAt = start || '1970-01-01T00:00:00.000Z';
    sessions.push({
      id: sessionId,
      importRank: rank,
      name: mapping.name.trim(),
      puzzleType: '333',
      createdAt,
      updatedAt: end || createdAt,
      archivedAt: null,
      revision: 1,
    });
  }
  return validate({
    format: 'cubision-backup',
    schemaVersion: 1,
    appVersion: 'csTimer',
    exportedAt: new Date().toISOString(),
    scope: 'selected',
    counts: { sessions: sessions.length, solves: solves.length },
    sessions,
    solves,
    settings: null,
  });
}
