import Papa from 'papaparse';
import { validate, type Backup, MAX_SOLVES, MAX_SESSIONS } from './schema';
import type { Session } from '../database';
import type { Solve } from '../../features/solves/practice-solve';

export const CSV_ENCODING = 'cubision-apostrophe-v1';
export const formula = /^[\s\p{Cc}]*[=+@\-＝＋＠－]|^[\t\r\n]/u;
const required = [
  'solveId',
  'sessionId',
  'sessionName',
  'puzzleType',
  'durationMs',
  'penalty',
  'solvedAt',
];
export function csvRows(text: string) {
  const result = Papa.parse<string[]>(text, {
    delimitersToGuess: [',', ';'],
    skipEmptyLines: 'greedy',
  });
  if (result.errors.length)
    throw Error(
      'csv:' +
        ((result.errors[0]?.row ?? 0) + 1) +
        ' ' +
        result.errors[0]?.code,
    );
  const [header, ...rows] = result.data;
  if (!header) throw Error('csv-columns');
  const fields = header.map((h) => h.trim());
  if (
    new Set(fields).size !== fields.length ||
    required.some((k) => !fields.includes(k))
  )
    throw Error(
      'csv-columns:' + required.filter((k) => !fields.includes(k)).join(', '),
    );
  if (rows.length > MAX_SOLVES) throw Error('size');
  return rows.map((values, i) => {
    if (values.length !== fields.length) throw Error('csv:' + String(i + 2));
    return Object.fromEntries(fields.map((k, j) => [k, values[j] ?? '']));
  });
}
export function looksLikeCsv(text: string) {
  const head =
    Papa.parse<string[]>(text, {
      preview: 1,
      delimitersToGuess: [',', ';'],
      skipEmptyLines: 'greedy',
    }).data[0] ?? [];
  return head.some((v) =>
    ['solveId', 'sessionId', 'durationMs'].includes(v.trim()),
  );
}
export function csvBackup(text: string): {
  backup: Backup;
  legacyEscapes: boolean;
} {
  const rows = csvRows(text),
    sessions = new Map<string, Session>(),
    solves: Solve[] = [];
  let legacyEscapes = false;
  for (const [index, row] of rows.entries()) {
    const path = 'row ' + (index + 2);
    const encoded = row.csvTextEncoding === CSV_ENCODING;
    if (row.csvTextEncoding && !encoded) throw Error('csv-encoding:' + path);
    const string = (key: string) => {
      const value = row[key] ?? '';
      if (
        encoded &&
        value.startsWith("'") &&
        (value[1] === "'" || formula.test(value.slice(1)))
      )
        return value.slice(1);
      if (!encoded && value.startsWith("'") && formula.test(value.slice(1)))
        legacyEscapes = true;
      return value;
    };
    const integer = (key: string, optional = false) => {
      const value = row[key] ?? '';
      if (optional && !value) return null;
      if (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)))
        throw Error('schema:' + path + '.' + key);
      return Number(value);
    };
    const solvedAt = string('solvedAt');
    const rawDuration = row.durationMs ?? '';
    if (!rawDuration.trim()) throw Error('schema:' + path + '.durationMs');
    const durationMs = Number(rawDuration);
    if (!/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(rawDuration))
      throw Error('schema:' + path + '.durationMs');
    const inspectionMs = integer('inspectionMs', true);
    const source =
      string('source') || (inspectionMs === null ? 'MANUAL' : 'KEYBOARD');
    const raw = {
      id: string('solveId'),
      sessionId: string('sessionId'),
      durationMs,
      inspectionMs,
      puzzleType: string('puzzleType'),
      penalty: string('penalty'),
      source,
      solvedAt,
      createdAt: solvedAt,
      updatedAt: solvedAt,
      revision: 1,
      deletedAt: null,
      comment: string('comment'),
      scramble: string('scramble'),
      penaltyReason: 'MANUAL_OVERRIDE',
      clockSource:
        source === 'MANUAL' || source === 'CSTIMER'
          ? null
          : source === 'BLUETOOTH_TIMER'
            ? 'HARDWARE'
            : 'DISPATCH',
      interrupted: false,
      generator: 'CSV',
      orientation: 'U_WHITE_F_GREEN',
    };
    // Reuse the native domain validator rather than casting arbitrary CSV values.
    const parent = {
      id: raw.sessionId,
      name: string('sessionName'),
      puzzleType: raw.puzzleType,
      createdAt: solvedAt,
      updatedAt: solvedAt,
      archivedAt: null,
      revision: 1,
    };
    let validated: Backup;
    try {
      validated = validate({
        format: 'cubision-backup',
        schemaVersion: 1,
        appVersion: 'CSV',
        exportedAt: new Date().toISOString(),
        scope: 'selected',
        counts: { sessions: 1, solves: 1 },
        sessions: [parent],
        solves: [raw],
        settings: null,
      });
    } catch (e) {
      throw Error(
        'csv:' + path + ' ' + (e instanceof Error ? e.message : 'schema'),
        { cause: e },
      );
    }
    const solve = validated.solves[0]!,
      session = validated.sessions[0]!;
    const existing = sessions.get(session.id);
    if (existing) {
      if (
        existing.name !== session.name ||
        existing.puzzleType !== session.puzzleType
      )
        throw Error('csv:' + path + ' session');
      existing.createdAt =
        existing.createdAt < solvedAt ? existing.createdAt : solvedAt;
      existing.updatedAt =
        existing.updatedAt > solvedAt ? existing.updatedAt : solvedAt;
    } else sessions.set(session.id, session);
    if (sessions.size > MAX_SESSIONS) throw Error('size');
    solves.push(solve);
  }
  if (!sessions.size) throw Error('no-sessions');
  const backup = validate({
    format: 'cubision-backup',
    schemaVersion: 1,
    appVersion: 'CSV',
    exportedAt: new Date().toISOString(),
    scope: 'selected',
    counts: { sessions: sessions.size, solves: solves.length },
    sessions: [...sessions.values()],
    solves,
    settings: null,
  });
  return { backup, legacyEscapes };
}
