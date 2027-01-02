import type { Database } from '../database';
import { validate, replaceable, type Backup } from './schema';
import { compare, clone, unchanged } from './conflicts';
import { snapshot, readSnapshot } from './export';
import { mergeReconstructions } from './reconstructions';
export type Mode = 'merge' | 'clone' | 'replace';
export interface Decision {
  mode: Mode;
  applySettings: boolean;
  confirmed: boolean;
}
export async function prepare(db: Database, b: Backup, portable = false) {
  const local = await snapshot(db);
  const {
    duplicates,
    conflicts,
    examples,
    sessions,
    solves,
    duplicateSolves,
    conflictSolves,
  } = compare(local, b, portable);
  return {
    data: b,
    local,
    portable,
    summary: {
      version: b.schemaVersion,
      app: b.appVersion,
      date: b.exportedAt,
      sessions: b.sessions.length,
      solves: b.solves.length,
      archived: b.sessions.filter((s) => s.archivedAt).length,
      duplicates,
      duplicateSolves,
      conflictSolves,
      conflicts,
      examples,
      addedSessions: sessions.length,
      addedSolves: solves.length,
      replaceable: replaceable(b),
      reconstructions: b.reconstructions?.length ?? 0,
      hasSettings: !!b.settings,
      oldSessions: local.sessions.length,
      oldSolves: local.solves.length,
    },
  };
}
export type Prepared = Awaited<ReturnType<typeof prepare>>;
export async function commit(
  db: Database,
  preview: Prepared,
  decision: Decision,
) {
  const b = validate(preview.data);
  const { mode, applySettings, confirmed } = decision;
  if (
    !confirmed ||
    !['merge', 'clone', 'replace'].includes(mode) ||
    (mode === 'replace' && !replaceable(b))
  )
    throw Error('confirm');
  const copies = mode === 'clone' ? clone(b) : null;
  const tables = [db.sessions, db.solves, db.settings, db.reconstructions];
  return db.transaction('rw', tables, async () => {
    const local = await readSnapshot(db);
    if (!unchanged(preview.local, local)) throw Error('stale');
    const diff = compare(local, b, preview.portable);
    const rows = copies ?? (mode === 'replace' ? b : diff);
    if (mode === 'replace') {
      await db.solves.clear();
      await db.sessions.clear();
      // Keep reconstructions (and their gyro) only for solve IDs that survive.
      const kept = new Set(b.solves.map((s) => s.id));
      await db.reconstructions.filter((r) => !kept.has(r.solveId)).delete();
    }
    await db.sessions.bulkAdd(rows.sessions);
    await db.solves.bulkAdd(rows.solves);
    const incoming = copies
      ? (b.reconstructions ?? []).flatMap((r) => {
          const solveId = copies.solveIds.get(r.solveId);
          return solveId ? [{ ...r, solveId }] : [];
        })
      : (b.reconstructions ?? []);
    const linked = await mergeReconstructions(db, incoming);
    if (mode === 'merge') {
      const changed = new Set(rows.solves.map((s) => s.sessionId));
      const parents = local.sessions
        .filter((s) => changed.has(s.id))
        .map((s) => ({
          ...s,
          revision: s.revision + 1,
          updatedAt: new Date().toISOString(),
        }));
      if (parents.length) await db.sessions.bulkPut(parents);
    }
    if (mode === 'replace' && b.settings) await db.settings.put(b.settings);
    else if (mode === 'merge' && applySettings && b.settings) {
      const parent = await db.sessions.get(b.settings.activeSessionId);
      if (!parent || parent.archivedAt) throw Error('selection');
      await db.settings.put({
        ...b.settings,
        revision: (local.settings?.revision ?? 0) + 1,
      });
    }
    return {
      sessions: rows.sessions.length,
      solves: rows.solves.length,
      reconstructions: linked.added + linked.upgraded,
      skipped: mode === 'merge' ? diff.duplicates + diff.conflicts : 0,
      duplicates: mode === 'merge' ? diff.duplicateSolves : 0,
      conflicts: mode === 'merge' ? diff.conflictSolves : 0,
      merged:
        mode === 'merge'
          ? new Set(
              rows.solves
                .filter((s) => local.sessions.some((p) => p.id === s.sessionId))
                .map((s) => s.sessionId),
            ).size
          : 0,
      sessionIds: (copies ?? b).sessions
        .filter((s) => !s.archivedAt)
        .map((s) => s.id),
    };
  });
}
