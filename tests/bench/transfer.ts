import { Statistics, chartData } from '../../src/core/statistics';
import { Database } from '../../src/data/database';
import { repositories } from '../../src/data/repositories';
import { manual } from '../../src/features/solves/practice-solve';
import {
  snapshot,
  pack,
  jsonFile,
  csvFile,
} from '../../src/data/backup/export';
import { parse, validate } from '../../src/data/backup/schema';
import { prepare, commit } from '../../src/data/backup/import';
import { catalog, convert } from '../../src/data/backup/cstimer';

// Only fresh, isolated browser databases. No application data or benchmark fixtures persist.
self.onmessage = async ({ data: n }: MessageEvent<number>) => {
  const source = new Database('bench-source-' + crypto.randomUUID());
  const target = new Database('bench-target-' + crypto.randomUUID());
  try {
    const initStart = performance.now();
    const { activeSessionId } =
      await repositories(source).sessions.initialize();
    await repositories(target).sessions.initialize();
    const initMs = performance.now() - initStart;
    const rows = Array.from({ length: n }, (_, i) => ({
      ...manual(
        12345 + (i % 100),
        i % 31 === 0 ? 'DNF' : i % 15 === 0 ? 'PLUS2' : 'NONE',
        "R U2 B' D F2 L' R' D' U' B2 L2 D2 L2 D2 F2 U R2 F2 L2 U2",
        'Tập luyện',
        activeSessionId,
      ),
      solvedAt: new Date(1700000000000 + i * 1000).toISOString(),
    }));
    await source.solves.bulkAdd(rows);
    rows.length = 0;
    const t = () => performance.now();
    const repo = repositories(source);
    const loadStart = t();
    const list = await repo.solves.listBySession(activeSessionId);
    const loadMs = t() - loadStart;
    const statsStart = t();
    const stats = new Statistics(list);
    const statsMs = t() - statsStart;
    const chartStart = t();
    chartData(stats, 500);
    const chartMs = t() - chartStart;
    const a = t(),
      file = jsonFile(pack(await snapshot(source))),
      b = t();
    const text = await file.text();
    const c = t(),
      raw = parse(text),
      d = t(),
      backup = validate(raw),
      e = t();
    const preview = await prepare(target, backup);
    const f = t(),
      result = await commit(target, preview, {
        confirmed: true,
        mode: 'replace',
        applySettings: true,
      }),
      g = t();
    const csv = csvFile(
        pack(await snapshot(target), { settings: false, archived: true }),
      ),
      h = t();
    if (result.solves !== n || (await target.solves.count()) !== n)
      throw Error('count');
    const insertStart = t();
    const extra = await repo.solves.create(
      manual(12345.25, 'NONE', '', '', activeSessionId),
    );
    const inserted = t();
    await repo.solves.write({ ...extra, penalty: 'PLUS2' }, 'edit');
    const edited = t();
    const sessions = catalog({
      session1: Array.from({ length: n }, (_, i) => [
        [0, 10000 + (i % 123)],
        'R U',
        '',
        1700000000 + i,
      ]),
    });
    const cs = await convert(sessions, [
      { key: 'session1', name: 'Benchmark', confirmed: true },
    ]);
    await commit(target, await prepare(target, cs), {
      mode: 'merge',
      applySettings: false,
      confirmed: true,
    });
    const csImported = t();
    self.postMessage({
      n,
      initMs,
      loadMs,
      statsMs,
      chartMs,
      insertMs: inserted - insertStart,
      editMs: edited - inserted,
      csImportMs: csImported - edited,
      jsonMs: b - a,
      parseMs: d - c,
      validateMs: e - d,
      commitMs: g - f,
      csvMs: h - g,
      jsonBytes: file.size,
      csvBytes: csv.size,
    });
  } catch (e) {
    self.postMessage({ error: String(e) });
  } finally {
    await source.delete();
    await target.delete();
    self.postMessage('closed');
  }
};
