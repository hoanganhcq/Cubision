import { Database } from '../database';
import { MAX_BYTES, parse, validate, object, replaceable } from './schema';
import { catalog, convert, type CsSession } from './cstimer';
import { commit, prepare, type Prepared } from './import';
import { snapshot, pack, jsonFile, csvFile } from './export';
import type { Job, Reply } from './jobs';

let pending: Prepared | undefined;
let choices: CsSession[] = [];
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
      choices = [];
      if (job.file.size > MAX_BYTES) throw Error('size');
      const data = parse(
        new TextDecoder('utf-8', { fatal: true }).decode(
          await job.file.arrayBuffer(),
        ),
      );
      if (object(data) && !('format' in data)) {
        choices = catalog(data);
        return {
          kind: 'catalog',
          choices: choices.map(
            ({ key, name, count, rank, event, support }) => ({
              key,
              name,
              count,
              rank,
              event,
              support,
            }),
          ),
        };
      }
      pending = await prepare(db, validate(data));
      return { kind: 'preview', summary: pending.summary, cs: false };
    }
    case 'map': {
      pending = undefined;
      pending = await prepare(db, await convert(choices, job.selection));
      return { kind: 'preview', summary: pending.summary, cs: true };
    }
    case 'commit': {
      if (!pending) throw Error('confirm');
      const result = await commit(db, pending, job.decision);
      pending = undefined;
      choices = [];
      return { kind: 'done', ...result };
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
