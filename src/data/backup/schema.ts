import { z } from 'zod';
import { HEX_COLOR_RE, type Session, type Settings } from '../database';
import type { Solve } from '../../features/solves/practice-solve';
import { inspectionPenalty } from '../../core/timer/inspection';
import type { Reconstruction } from '../../core/cube/reconstruction';
import { parseReconstruction } from './reconstruction-schema';
export const MAX_BYTES = 128 * 1024 * 1024;
export const MAX_SESSIONS = 1000,
  MAX_SOLVES = 100000;
const id = z.uuid().regex(/^[0-9a-f-]+$/);
const date = z.iso
  .datetime({ precision: 3 })
  .refine(
    (v) => Number.isFinite(Date.parse(v)) && new Date(v).toISOString() === v,
  );
const ms = z.int().min(0).max(86400000);
const base = {
  id,
  revision: z.int().positive(),
  puzzleType: z.literal('333'),
  createdAt: date,
  updatedAt: date,
};
const session = z.strictObject({
  ...base,
  name: z
    .string()
    .max(80)
    .refine((s) => s.trim().length > 0),
  archivedAt: date.nullable(),
  importRank: z.int().positive().optional(),
});
const solve = z
  .strictObject({
    ...base,
    sessionId: id,
    solvedAt: date,
    deletedAt: date.nullable(),
    durationMs: z.number().min(0).max(86400000),
    source: z.enum([
      'MANUAL',
      'CSTIMER',
      'KEYBOARD',
      'TOUCH',
      'MOUSE',
      'SMART_CUBE',
      'BLUETOOTH_TIMER',
    ]),
    clockSource: z.enum(['DISPATCH', 'HARDWARE']).nullable(),
    interrupted: z.boolean(),
    penalty: z.enum(['NONE', 'PLUS2', 'DNF']),
    penaltyReason: z.enum(['NONE', 'INSPECTION', 'MANUAL_OVERRIDE']),
    inspectionMs: ms.nullable(),
    scramble: z.string().max(4096),
    orientation: z.literal('U_WHITE_F_GREEN'),
    generator: z.string().max(100),
    comment: z.string().max(2000),
  })
  .refine(
    (s) =>
      (s.source === 'MANUAL' || s.source === 'CSTIMER'
        ? s.clockSource === null && s.inspectionMs === null
        : s.source === 'BLUETOOTH_TIMER'
          ? s.clockSource === 'HARDWARE' && !!s.scramble.trim()
          : s.clockSource === 'DISPATCH' && !!s.scramble.trim()) &&
      (s.penaltyReason === 'MANUAL_OVERRIDE' ||
        (s.penaltyReason === 'NONE'
          ? s.penalty === 'NONE' &&
            (s.inspectionMs === null || s.inspectionMs < 15000)
          : s.inspectionMs !== null &&
            s.penalty !== 'NONE' &&
            inspectionPenalty(s.inspectionMs) === s.penalty)),
  );
const flag = z.boolean();
const hexColor = z
  .string()
  .regex(HEX_COLOR_RE)
  .transform((v) => v.toLowerCase())
  .nullable()
  .default(null);
const settings = z.strictObject({
  key: z.literal('global'),
  revision: z.int().positive(),
  activeSessionId: id,
  selectedPuzzleType: z.literal('333'),
  theme: z.enum(['dark', 'light', 'system']),
  language: z.enum(['vi', 'en']),
  reminderDays: z.literal([0, 7, 30]),
  hints: flag,
  pb: flag,
  reduced: flag,
  keepAwake: flag.default(false),
  inspectionEnabled: flag,
  smartInspectionEnabled: flag.default(false),
  inspectionSoundEnabled: flag,
  volume: z.int().min(0).max(100),
  visual: flag,
  countdown: flag,
  holdDurationMs: z.literal([0, 150, 300, 500, 750, 1000]),
  precision: z.literal([2, 3]),
  scale: z.int().min(70).max(125),
  font: z.enum(['mono', 'sans']),
  timerColor: hexColor,
  mode: z.enum(['full', 'tenths', 'seconds', 'hidden']),
  autoFocus: flag,
  quick: flag,
  scrambleSize: z.int().min(16).max(32),
  scrambleColor: hexColor,
  scrambleSound: flag.default(true),
  reconstruction: flag.default(true),
  reconstructionGyro: flag.default(false),
  preview: flag,
  focusScramble: flag,
  metrics: z
    .array(z.literal([3, 5, 12, 50, 100]))
    .max(5)
    .refine((a) => new Set(a).size === a.length),
  accent: z.enum(['lavender', 'mint', 'blue']),
  panelTransparency: z.int().min(0).max(100).nullable().default(null),
  compact: flag,
  left: flag,
  right: flag,
});
export interface Snapshot {
  sessions: Session[];
  solves: Solve[];
  settings: Settings | null;
}
const envelope = z.strictObject({
  format: z.literal('cubision-backup'),
  schemaVersion: z.literal(1),
  appVersion: z.string().min(1).max(100),
  exportedAt: date,
  scope: z.enum(['all', 'selected']),
  counts: z.strictObject({
    sessions: z.int().nonnegative(),
    solves: z.int().nonnegative(),
    reconstructions: z.int().nonnegative().optional(),
  }),
  sessions: z.array(z.unknown()).max(MAX_SESSIONS),
  solves: z.array(z.unknown()).max(MAX_SOLVES),
  settings: settings.nullable(),
  // Optional so files without it stay byte-compatible with earlier v1 readers.
  reconstructions: z.array(z.unknown()).max(MAX_SOLVES).optional(),
});
export interface Backup extends Snapshot {
  format: 'cubision-backup';
  schemaVersion: 1;
  appVersion: string;
  exportedAt: string;
  scope: 'all' | 'selected';
  counts: {
    sessions: number;
    solves: number;
    reconstructions?: number | undefined;
  };
  reconstructions?: Reconstruction[] | undefined;
}
export function object(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
export function parse(text: string): unknown {
  try {
    return JSON.parse(text, (key, val: unknown) => {
      if (['__proto__', 'prototype', 'constructor'].includes(key))
        throw Error();
      return val;
    });
  } catch {
    throw Error('json');
  }
}
export function validate(data: unknown): Backup {
  if (
    object(data) &&
    ((Array.isArray(data.solves) && data.solves.length > MAX_SOLVES) ||
      (Array.isArray(data.sessions) && data.sessions.length > MAX_SESSIONS))
  )
    throw Error('size');
  if (
    object(data) &&
    data.format === 'cubision-backup' &&
    data.schemaVersion !== 1
  )
    throw Error('version');
  const parsed = envelope.safeParse(data);
  if (!parsed.success)
    throw Error('schema:' + parsed.error.issues[0]?.path.join('.'));
  const b = parsed.data;
  if (
    b.counts.sessions !== b.sessions.length ||
    b.counts.solves !== b.solves.length ||
    (b.counts.reconstructions ?? 0) !== (b.reconstructions?.length ?? 0)
  )
    throw Error('counts');
  let errors = 0,
    first = '';
  function invalid(path: string) {
    errors++;
    first ||= path;
  }
  const sessions: Session[] = [],
    solves: Solve[] = [];
  const parents = new Set<string>(),
    ids = new Set<string>();
  for (const [i, v] of b.sessions.entries()) {
    const r = session.safeParse(v);
    if (!r.success) {
      invalid('sessions.' + i + '.' + r.error.issues[0]?.path.join('.'));
      continue;
    }
    if (parents.has(r.data.id)) {
      invalid('sessions.' + i + '.id');
      continue;
    }
    parents.add(r.data.id);
    sessions.push(r.data);
  }
  for (const [i, v] of b.solves.entries()) {
    const r = solve.safeParse(v);
    if (!r.success) {
      invalid('solves.' + i + '.' + r.error.issues[0]?.path.join('.'));
      continue;
    }
    if (ids.has(r.data.id) || !parents.has(r.data.sessionId)) {
      invalid('solves.' + i + '.' + (ids.has(r.data.id) ? 'id' : 'sessionId'));
      continue;
    }
    ids.add(r.data.id);
    solves.push(r.data);
  }
  let reconstructions: Reconstruction[] | undefined;
  if (b.reconstructions) {
    reconstructions = [];
    const linked = new Set<string>();
    for (const [i, v] of b.reconstructions.entries()) {
      const r = parseReconstruction(v);
      if (!r.ok) {
        invalid('reconstructions.' + i + '.' + r.path);
        continue;
      }
      if (linked.has(r.value.solveId) || !ids.has(r.value.solveId)) {
        invalid('reconstructions.' + i + '.solveId');
        continue;
      }
      linked.add(r.value.solveId);
      reconstructions.push(r.value);
    }
  }
  if (errors)
    throw Error(
      'records:' +
        first +
        ':' +
        errors +
        ':' +
        (sessions.length + solves.length + (reconstructions?.length ?? 0)),
    );
  if (
    b.settings &&
    !sessions.some((s) => s.id === b.settings?.activeSessionId && !s.archivedAt)
  )
    throw Error('schema:settings.activeSessionId');
  const result: Backup = {
    format: b.format,
    schemaVersion: b.schemaVersion,
    appVersion: b.appVersion,
    exportedAt: b.exportedAt,
    scope: b.scope,
    counts: b.counts,
    sessions,
    solves,
    settings: b.settings,
  };
  if (reconstructions) result.reconstructions = reconstructions;
  return result;
}
export function replaceable(b: Backup) {
  return b.scope === 'all' && !!b.settings && b.sessions.length > 0;
}
