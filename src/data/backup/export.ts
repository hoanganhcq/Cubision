import { CSV_ENCODING, formula } from './csv';
import { initial, type Database } from '../database';
import { formatDuration } from '../../core/timer/format-duration';
import { MAX_BYTES, validate, type Backup, type Snapshot } from './schema';
import type { Reconstruction } from '../../core/cube/reconstruction';

export interface Selection {
  ids?: string[];
  settings: boolean;
  archived: boolean;
  /** JSON only: embed move reconstructions (never gyro) for exported solves. */
  reconstructions?: boolean;
}
export const full: Selection = { settings: true, archived: true };
export async function readSnapshot(db: Database): Promise<Snapshot> {
  const [sessions, solves, saved] = await Promise.all([
    db.sessions.toArray(),
    db.solves.toArray(),
    db.settings.get('global'),
  ]);
  return {
    sessions,
    solves,
    settings: saved ? { ...initial, ...saved } : null,
  };
}
export function snapshot(db: Database) {
  return db.transaction('r', db.sessions, db.solves, db.settings, () =>
    readSnapshot(db),
  );
}
export function pack(
  data: Snapshot,
  options: Selection = full,
  reconstructions: readonly Reconstruction[] = [],
): Backup {
  const selected = options.ids && new Set(options.ids);
  const sessions = data.sessions.filter(
    (s) =>
      (!selected || selected.has(s.id)) && (options.archived || !s.archivedAt),
  );
  const ids = new Set(sessions.map((s) => s.id));
  if (selected && (!ids.size || ids.size !== selected.size))
    throw Error('selection');
  const solves =
    selected || !options.archived
      ? data.solves.filter((s) => ids.has(s.sessionId))
      : data.solves;
  const settings =
    options.settings && data.settings ? { ...data.settings } : null;
  if (settings && !ids.has(settings.activeSessionId)) {
    if (!selected && options.archived)
      throw Error('schema:settings.activeSessionId');
    const first = sessions.find((s) => !s.archivedAt);
    if (!first) throw Error('selection');
    settings.activeSessionId = first.id;
  }
  const exported = new Set(solves.map((s) => s.id));
  const picked = options.reconstructions
    ? reconstructions
        .filter((r) => exported.has(r.solveId))
        .map((r) => (r.gyro ? { ...r, gyro: null } : r))
    : [];
  // Omitted entirely when empty so the file stays readable by older v1 builds.
  const linked = picked.length ? picked : null;
  return {
    format: 'cubision-backup',
    schemaVersion: 1,
    appVersion: import.meta.env.APP_VERSION,
    exportedAt: new Date().toISOString(),
    scope: !selected && options.archived ? 'all' : 'selected',
    counts: linked
      ? {
          sessions: sessions.length,
          solves: solves.length,
          reconstructions: linked.length,
        }
      : { sessions: sessions.length, solves: solves.length },
    sessions,
    solves,
    settings,
    ...(linked ? { reconstructions: linked } : {}),
  };
}
export function jsonFile(b: Backup) {
  validate(b);
  const blob = new Blob([JSON.stringify(b)], {
    type: 'application/json;charset=utf-8',
  });
  if (blob.size > MAX_BYTES) throw Error('size');
  return blob;
}
function escapeCell(value: string | number) {
  if (typeof value === 'number') return String(value);
  const safe =
    formula.test(value) || value.startsWith("'") ? "'" + value : value;
  return '"' + safe.replaceAll('"', '""') + '"';
}
export function csvFile(data: Snapshot) {
  const names = new Map(data.sessions.map((s) => [s.id, s.name]));
  const count = new Map<string, number>();
  const rows = [
    'solveId,sessionId,sessionName,puzzleType,solveNumber,durationMs,originalTime,penalty,effectiveTimeMs,formattedResult,inspectionMs,scramble,comment,source,solvedAt,csvTextEncoding',
  ];
  for (const s of data.solves.filter((s) => !s.deletedAt).sort(compareSolves)) {
    const n = (count.get(s.sessionId) ?? 0) + 1;
    count.set(s.sessionId, n);
    const ms = s.durationMs + (s.penalty === 'PLUS2' ? 2000 : 0);
    rows.push(
      [
        s.id,
        s.sessionId,
        names.get(s.sessionId) ?? '',
        s.puzzleType,
        n,
        s.durationMs,
        formatDuration(s.durationMs) + (Math.floor(s.durationMs) % 10),
        s.penalty,
        s.penalty === 'DNF' ? '' : ms,
        s.penalty === 'DNF' ? 'DNF' : formatDuration(ms),
        s.inspectionMs ?? '',
        s.scramble,
        s.comment,
        s.source,
        s.solvedAt,
        CSV_ENCODING,
      ]
        .map(escapeCell)
        .join(','),
    );
  }
  return new Blob(['\uFEFF', rows.join('\r\n'), '\r\n'], {
    type: 'text/csv;charset=utf-8',
  });
}
export function compareSolves(
  a: { solvedAt: string; id: string },
  b: { solvedAt: string; id: string },
) {
  return a.solvedAt.localeCompare(b.solvedAt) || a.id.localeCompare(b.id);
}
