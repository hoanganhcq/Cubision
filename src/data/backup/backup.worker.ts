import { Database } from '../database';
import { replaceable, validate } from './schema';
import { readImport } from './detect';
import { importChoices, selectBackup, type Loaded } from './selection';
import { commit, prepare, type Prepared } from './import';
import { snapshot, pack, jsonFile, csvFile } from './export';
import type { Job, Reply } from './jobs';

let pending: Prepared | undefined;
let source: Loaded | undefined;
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
      const b = pack(await snapshot(db), job.selection);
      const format = job.format;
      const json = format === 'json';
      const stamp = b.exportedAt
        .slice(0, 19)
        .replace('T', '-')
        .replaceAll(':', '');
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
