import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import Papa from 'papaparse';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { Database } from '../../src/data/database';
import { repositories } from '../../src/data/repositories';
import { manual } from '../../src/features/solves/practice-solve';
import { Statistics } from '../../src/core/statistics';
import { detect, readImport } from '../../src/data/backup/detect';
import { catalog, convert } from '../../src/data/backup/cstimer';
import { selectBackup, importChoices } from '../../src/data/backup/selection';
import { csvBackup } from '../../src/data/backup/csv';
import { snapshot, pack, csvFile } from '../../src/data/backup/export';
import { prepare, commit } from '../../src/data/backup/import';
import { replaceable, MAX_BYTES } from '../../src/data/backup/schema';
const txt = readFileSync('tests/fixtures/cstimer-native.txt', 'utf8');
const db = new Database('universal-test-' + crypto.randomUUID());
const other = new Database('universal-other-' + crypto.randomUUID());
const merge = { mode: 'merge', confirmed: true, applySettings: false } as const;
beforeEach(async () => {
  await db.open();
  await other.open();
});
afterEach(async () => {
  await db.delete();
  await other.delete();
});
const mappings = (choices: ReturnType<typeof catalog>) =>
  choices.map((c) => ({ key: c.key, name: c.name, confirmed: true }));

it.each([
  ['native.txt', 'text/plain'],
  ['NATIVE.TXT', ''],
  ['data.json', 'application/json'],
  ['anything.bin', 'application/octet-stream'],
])('detects csTimer content from %s with MIME %s', async (name, mime) => {
  const source = await readImport(
    new File([' \uFEFF\r\n' + txt + ' \r\n'], name, { type: mime }),
  );
  expect(source.format).toBe('CSTIMER_JSON');
  expect(importChoices(source).map((c) => c.key)).toEqual([
    'session3',
    'session10',
    'session100',
  ]);
  const backup = await selectBackup(
    source,
    importChoices(source).map((c) => ({
      key: c.key,
      name: c.name,
      confirmed: true,
    })),
  );
  expect(backup.solves.map((s) => s.durationMs)).toEqual([
    20978, 20978, 26237, 2011002,
  ]);
  expect(backup.solves.map((s) => s.penalty)).toEqual([
    'NONE',
    'PLUS2',
    'DNF',
    'NONE',
  ]);
  expect(backup.solves[0]?.solvedAt).toBe('2025-11-06T13:18:32.000Z');
});

it('reports unknown, malformed JSON, missing columns, invalid UTF-8 and size separately', async () => {
  expect(detect('ordinary text').format).toBe('UNKNOWN');
  expect(() => detect('{"session1": nope}')).toThrow('json');
  expect(() => detect('solveId,durationMs\nx,12')).toThrow('csv-columns');
  await expect(readImport(new File(['notes'], 'notes.TXT'))).rejects.toThrow(
    'txt-format',
  );
  await expect(
    readImport(new File([new Uint8Array([0xff])], 'data.txt')),
  ).rejects.toThrow('encoding');
  const f = new File([''], 'huge.txt');
  Object.defineProperty(f, 'size', { value: MAX_BYTES + 1 });
  await expect(readImport(f)).rejects.toThrow('size');
});

it('csTimer first import, repeat and 100 appended solves keep ties and add only new rows', async () => {
  await repositories(db).sessions.initialize();
  const groups = catalog(JSON.parse(txt) as unknown),
    picks = mappings(groups);
  const incoming = await convert(groups, picks);
  await commit(db, await prepare(db, incoming), merge);
  const original = await db.solves.toArray();
  const repeat = await prepare(db, await convert(groups, picks));
  expect(repeat.summary.duplicateSolves).toBe(4);
  expect((await commit(db, repeat, merge)).solves).toBe(0);
  groups
    .find((g) => g.key === 'session3')!
    .rows.push(
      ...Array.from({ length: 100 }, (_, i) => [
        [0, 20978],
        'U B',
        'new ' + i,
        1762435153,
      ]),
    );
  const increment = await prepare(db, await convert(groups, picks));
  expect(increment.summary.addedSolves).toBe(100);
  await commit(db, increment, merge);
  expect(await db.solves.count()).toBe(104);
  for (const row of original) expect(await db.solves.get(row.id)).toEqual(row);
  const id = incoming.sessions[0]!.id;
  const same = await repositories(db).solves.listBySession(id);
  expect(same.slice(0, 2).map((s) => s.penalty)).toEqual(['NONE', 'PLUS2']);
});

it('session metadata and selection: nested JSON, rank, explicit events, rename, missing timestamp details', async () => {
  const source = detect(readFileSync('tests/fixtures/cstimer.json', 'utf8'));
  expect(source.format).toBe('CSTIMER_JSON');
  const choices = importChoices(
    await readImport(
      new File(
        [
          JSON.stringify({
            session10: [[[0, 10], 'R', '']],
            session100: [],
            session3: [],
          }),
        ],
        'data.txt',
      ),
    ),
  );
  expect(choices.map((c) => c.key)).toEqual([
    'session3',
    'session10',
    'session100',
  ]);
  expect(choices[1]?.errors).toContain('timestamp:session10.1');
  if (source.format !== 'CSTIMER_JSON') throw Error();
  expect(source.choices.map((c) => c.support)).toEqual([
    'no',
    'yes',
    'unknown',
    'yes',
  ]);
  const m = { key: 'session1', name: 'Tên mới', confirmed: false };
  const b = await selectBackup(source, [m]);
  expect(b.sessions).toHaveLength(1);
  expect(b.sessions[0]?.name).toBe('Tên mới');
  await expect(
    selectBackup(source, [{ ...m, key: 'session3' }]),
  ).rejects.toThrow('selection');
  await expect(
    selectBackup(source, [{ ...m, key: 'session2', confirmed: true }]),
  ).rejects.toThrow('selection');
});

async function csvFixture() {
  const repo = repositories(db),
    { activeSessionId: id } = await repo.sessions.initialize();
  const s = await repo.sessions.create('=SUM(1,2)');
  for (const [i, comment] of [
    'Việt, "quoted"\r\nline',
    '@formula',
    "'@literal",
    '\nline',
    ' +SUM(2,3)',
  ].entries()) {
    await repo.solves.create({
      ...manual(
        20978,
        i === 0 ? 'PLUS2' : i === 1 ? 'DNF' : 'NONE',
        'R U',
        comment,
        i % 2 ? id : s.id,
      ),
      solvedAt: new Date(1700000000000 + i * 1000).toISOString(),
    });
  }
  return pack(await snapshot(db));
}
it.each([',', ';'])(
  'CSV %s round-trip preserves source fields, apostrophes, statistics and original IDs',
  async (delimiter) => {
    const backup = await csvFixture(),
      text = await csvFile(backup).text();
    const rows = Papa.parse<string[]>(text, { skipEmptyLines: 'greedy' }).data;
    const incoming = csvBackup(
      '\uFEFF' + Papa.unparse(rows, { delimiter }),
    ).backup;
    expect(replaceable(incoming)).toBe(false);
    expect(csvBackup(text).legacyEscapes).toBe(false);
    const parsed = await prepare(db, incoming, true);
    expect(parsed.summary.duplicateSolves).toBe(5);
    expect(parsed.summary.conflictSolves).toBe(0);
    expect((await commit(db, parsed, merge)).solves).toBe(0);
    await repositories(other).sessions.initialize();
    await commit(other, await prepare(other, incoming, true), merge);
    for (const row of backup.solves) {
      const restored = await other.solves.get(row.id);
      expect(restored).toMatchObject({
        id: row.id,
        sessionId: row.sessionId,
        durationMs: row.durationMs,
        penalty: row.penalty,
        comment: row.comment,
        solvedAt: row.solvedAt,
        inspectionMs: row.inspectionMs,
        source: row.source,
      });
    }
    for (const session of incoming.sessions) {
      const a = await repositories(db).solves.listBySession(session.id),
        b = await repositories(other).solves.listBySession(session.id);
      expect(new Statistics(b).series.map((s) => s.best?.ms)).toEqual(
        new Statistics(a).series.map((s) => s.best?.ms),
      );
    }
  },
);
it('CSV reordered and optional columns; preserves ambiguous legacy quotes and validates every row', async () => {
  const backup = await csvFixture();
  const text = await csvFile(backup).text(),
    table = Papa.parse<string[]>(text, { skipEmptyLines: 'greedy' }).data;
  const reversed = table.map((r) => [...r].reverse());
  const source = csvBackup(Papa.unparse(reversed));
  expect(source.backup.solves).toHaveLength(5);
  const minimal =
    'solveId;sessionId;sessionName;puzzleType;durationMs;penalty;solvedAt;comment\r\n' +
    [
      crypto.randomUUID(),
      crypto.randomUUID(),
      'Việt',
      '333',
      '2011002',
      'PLUS2',
      '2025-11-06T13:18:32.000Z',
      "'@kept",
    ].join(';');
  expect(csvBackup(minimal).legacyEscapes).toBe(true);
  expect(csvBackup(minimal).backup.solves[0]?.comment).toBe("'@kept");
  const spaced = detect(minimal.replace("'@kept", 'note  '));
  expect(spaced.format).toBe('CUBISION_CSV');
  if (spaced.format === 'CUBISION_CSV')
    expect(spaced.backup.solves[0]?.comment).toBe('note  ');
  for (const invalid of [
    minimal.replace('2011002', '-1'),
    minimal.replace('PLUS2', 'BAD'),
    minimal.replace('2025-11-06T13:18:32.000Z', 'missing'),
    text + 'broken,row\n',
  ]) {
    expect(() => csvBackup(invalid)).toThrow();
  }
});
it('native JSON remains recognized, selected sessions cannot replace and preview never writes', async () => {
  const b = await csvFixture(),
    before = await snapshot(db),
    source = detect(JSON.stringify(b));
  expect(source.format).toBe('CUBISION_JSON');
  if (source.format !== 'CUBISION_JSON') throw Error();
  const one = await selectBackup(source, [
    { key: b.sessions[0]!.id, name: 'Đổi', confirmed: true },
  ]);
  expect(one.settings).toBeNull();
  expect(replaceable(one)).toBe(false);
  await prepare(db, one);
  expect(await snapshot(db)).toEqual(before);
});
it('CSV restores inspection and recalculates Ao5/12/50/100, while conflicts keep the local row', async () => {
  const repo = repositories(db),
    { activeSessionId: id } = await repo.sessions.initialize();
  for (let i = 0; i < 105; i++) {
    const penalty = i === 1 ? 'DNF' : i % 7 === 0 ? 'PLUS2' : 'NONE';
    await repo.solves.create({
      ...manual(10000.625 + i * 11, penalty, 'R U', '', id),
      source: 'KEYBOARD',
      clockSource: 'DISPATCH',
      inspectionMs: penalty === 'PLUS2' ? 15000 : 12000,
      solvedAt: new Date(1700000000000 + i * 1000).toISOString(),
    });
  }
  const incoming = csvBackup(await csvFile(await snapshot(db)).text()).backup;
  await repositories(other).sessions.initialize();
  await commit(other, await prepare(other, incoming, true), merge);
  const before = new Statistics(await repo.solves.listBySession(id));
  const after = new Statistics(
    await repositories(other).solves.listBySession(id),
  );
  expect(after.series.map((s) => [s.n, s.current, s.best?.ms])).toEqual(
    before.series.map((s) => [s.n, s.current, s.best?.ms]),
  );
  expect(
    after.series
      .filter((s) => [5, 12, 50, 100].includes(s.n))
      .every((s) => s.best !== null),
  ).toBe(true);
  expect((await other.solves.toArray()).map((s) => s.inspectionMs)).toEqual(
    (await db.solves.toArray()).map((s) => s.inspectionMs),
  );
  const row = incoming.solves[0]!;
  expect(row.durationMs % 1).toBe(0.625);
  expect((await other.solves.get(row.id))?.durationMs).toBe(row.durationMs);
  const old = await db.solves.get(row.id);
  incoming.solves[0] = { ...row, durationMs: row.durationMs + 1000 };
  const pending = await prepare(db, incoming, true);
  expect(pending.summary.conflictSolves).toBe(1);
  await commit(db, pending, merge);
  expect(await db.solves.get(row.id)).toEqual(old);
});
