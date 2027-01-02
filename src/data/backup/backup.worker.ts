import { Database } from '../database';
import { replaceable, validate } from './schema';
import { readImport } from './detect';
import { importChoices, selectBackup, type Loaded } from './selection';
import { commit, prepare, type Prepared } from './import';
import { readSnapshot, pack, jsonFile, csvFile } from './export';
import {
  gzipFile,
  mergeReconstructions,
  readReconstructionImport,
  readReconstructions,
  reconstructionFile,
  type ReconstructionFile,
} from './reconstructions';
import type { Job, Reply } from './jobs';

let pending: Prepared | undefined;
let source: Loaded | undefined;
let reconstructionSource: ReconstructionFile | undefined;
async function reconstructionPreview(
  db: Database,
  file: ReconstructionFile,
): Promise<Reply> {
  const merge = await db.transaction('r', db.solves, db.reconstructions, () =>
    mergeReconstructions(db, file.items, true),
  );
  return {
    kind: 'reconstruction-preview',
    appVersion: file.appVersion,
    exportedAt: file.exportedAt,
    total: file.items.length,
    withGyro: file.items.filter((r) => r.gyro).length,
    merge,
  };
}
function catalogReply(): Reply {
  if (!source) throw Error('confirm');
  return {
    kind: 'catalog',
    format: source.format,
    legacyEscapes: source.format === 'CUBISION_CSV' && source.legacyEscapes,
    choices: importChoices(source),
  };
}
function previewReply(): Reply {
  if (!source || !pending) throw Error('confirm');
  return {
    kind: 'preview',
    summary: pending.summary,
    cs: source.format === 'CSTIMER_JSON',
    format: source.format,
    legacyEscapes: source.format === 'CUBISION_CSV' && source.legacyEscapes,
    unsupported: importChoices(source).filter((s) => s.support === 'no').length,
  };
}
async function execute(db: Database, job: Job): Promise<Reply> {
  switch (job.action) {
    case 'export': {
      const format = job.format;
      const withMoves = format === 'json' && !!job.selection.reconstructions;
      const gyroFile = format === 'reconstructions';
      const { data, linked } = await db.transaction(
        'r',
        [db.sessions, db.solves, db.settings, db.reconstructions],
        async () => {
          const data = await readSnapshot(db);
          if (!withMoves && !gyroFile) return { data, linked: [] };
          const selected = job.selection.ids && new Set(job.selection.ids);
          const sessionIds = new Set(
            data.sessions
              .filter(
                (s) =>
                  (selected ? selected.has(s.id) : true) &&
                  (job.selection.archived || s.archivedAt === null),
              )
              .map((s) => s.id),
          );
          const ids = new Set(
            data.solves
              .filter((s) => sessionIds.has(s.sessionId))
              .map((s) => s.id),
          );
          return {
            data,
            linked: await readReconstructions(db, ids, gyroFile),
          };
        },
      );
      const b = pack(
        data,
        { ...job.selection, reconstructions: withMoves },
        linked,
      );
      const stamp = b.exportedAt
        .slice(0, 19)
        .replace('T', '-')
        .replaceAll(':', '');
      if (gyroFile) {
        const exported = new Set(b.solves.map((s) => s.id));
        const items = linked.filter((r) => exported.has(r.solveId));
        if (!items.length) throw Error('no-reconstructions');
        return {
          kind: 'file',
          blob: await gzipFile(reconstructionFile(items, b.exportedAt)),
          filename: 'cubision-reconstructions-' + stamp + '.json.gz',
          date: b.exportedAt,
          full: false,
          format,
        };
      }
      const json = format === 'json';
      return {
        kind: 'file',
        blob: json ? jsonFile(b) : csvFile(b),
        filename: json
          ? 'cubision-backup-' + stamp + '.json'
          : 'cubision-solves-' + stamp.slice(0, 10) + '.csv',
        date: b.exportedAt,
        full: json && replaceable(b),
        format,
      };
    }
    case 'open': {
      pending = undefined;
      source = undefined;
      reconstructionSource = undefined;
      const reconstructions = await readReconstructionImport(job.file);
      if (reconstructions) {
        reconstructionSource = reconstructions;
        return reconstructionPreview(db, reconstructions);
      }
      source = await readImport(job.file);
      if (source.format !== 'CUBISION_JSON') return catalogReply();
      pending = await prepare(db, source.backup);
      return previewReply();
    }
    case 'choose':
      return catalogReply();
    case 'map': {
      pending = undefined;
      if (!source) throw Error('confirm');
      let b = await selectBackup(source, job.selection);
      if (job.targetId) {
        const target = await db.sessions.get(job.targetId);
        if (!target || target.archivedAt || target.puzzleType !== '333')
          throw Error('selection');
        b = validate({
          ...b,
          scope: 'selected',
          settings: null,
          sessions: [target],
          solves: b.solves.map((s) => ({ ...s, sessionId: target.id })),
          counts: { sessions: 1, solves: b.solves.length },
        });
      }
      pending = await prepare(db, b, source.format === 'CUBISION_CSV');
      return previewReply();
    }
    case 'commit': {
      if (!pending) throw Error('confirm');
      const result = await commit(db, pending, job.decision);
      pending = undefined;
      const unsupported = source
        ? importChoices(source).filter((s) => s.support === 'no').length
        : 0;
      source = undefined;
      return { kind: 'done', ...result, unsupported };
    }
    case 'commit-reconstructions': {
      const file = reconstructionSource;
      if (!file) throw Error('confirm');
      const merge = await db.transaction(
        'rw',
        db.solves,
        db.reconstructions,
        () => mergeReconstructions(db, file.items),
      );
      reconstructionSource = undefined;
      return { kind: 'reconstruction-done', merge };
    }
  }
}
self.onmessage = async ({ data }: { data: { name: string; job: Job } }) => {
  const db = new Database(data.name);
  try {
    await db.open();
    self.postMessage(await execute(db, data.job));
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'error';
    self.postMessage({
      kind: 'error',
      reason: /quota/i.test(reason) ? 'quota' : reason,
    });
  } finally {
    db.close();
  }
};
