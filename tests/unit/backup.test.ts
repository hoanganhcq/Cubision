import 'fake-indexeddb/auto';
import { afterEach, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { Database } from '../../src/data/database';
import { repositories } from '../../src/data/repositories';
import { manual } from '../../src/features/solves/practice-solve';
import { Statistics } from '../../src/core/statistics';
import { parse, validate, replaceable } from '../../src/data/backup/schema';
import {
  snapshot,
  pack,
  csvFile,
  jsonFile,
} from '../../src/data/backup/export';
import { commit, prepare } from '../../src/data/backup/import';
import { catalog, convert } from '../../src/data/backup/cstimer';
const db = new Database('test-' + crypto.randomUUID());
const repo = repositories(db);
const merge = { mode: 'merge', applySettings: false, confirmed: true } as const;
const replace = { ...merge, mode: 'replace' } as const;
afterEach(async () => {
  vi.restoreAllMocks();
  await db.delete();
  await db.open();
});
async function fixture(n = 3) {
  const { activeSessionId: id } = await repo.sessions.initialize();
  await repo.settings.update({
    theme: 'light',
    reminderDays: 7,
    timerColor: '#a3e635',
    scrambleColor: '#5eead4',
    panelTransparency: 65,
  });
  const archived = await repo.sessions.create('Đã lưu');
  const tomb = await repo.solves.create(
    manual(9999, 'NONE', '', '', archived.id),
  );
  await repo.solves.write(tomb, 'delete');
  await repo.sessions.change(
    (await repo.sessions.getById(archived.id))!,
    'archive',
  );
  const rows = Array.from({ length: n }, (_, i) => ({
    ...manual(
      12345 + i * 20,
      i === 1 ? 'DNF' : i === 0 ? 'PLUS2' : 'NONE',
      "R U'",
      'Ghi chú',
      id,
    ),
    solvedAt: new Date(1700000000000 + Math.floor(i / 2) * 1000).toISOString(),
  }));
  await db.solves.bulkAdd(rows);
  return pack(await snapshot(db));
}
it('empty database exports, but cannot replace', async () => {
  const b = validate(parse(await jsonFile(pack(await snapshot(db))).text()));
  expect(b.counts).toEqual({ sessions: 0, solves: 0 });
  expect(replaceable(b)).toBe(false);
});
it('scope, archive, settings, tombstones and full round trip with original rolling results', async () => {
  const b = await fixture(105);
  const id = b.settings!.activeSessionId;
  const one = pack(b, { ids: [id], archived: false, settings: false });
  expect(one.counts).toEqual({ sessions: 1, solves: 105 });
  expect(one.settings).toBeNull();
  expect(
    pack(b, {
      ids: b.sessions.map((s) => s.id),
      archived: true,
      settings: true,
    }).sessions,
  ).toHaveLength(2);
  expect(b.solves.some((s) => s.deletedAt)).toBe(true);
  const restored = validate(parse(await jsonFile(b).text()));
  expect(restored).toEqual(b);
  const {
    timerColor: _omittedTimer,
    scrambleColor: _omittedScramble,
    panelTransparency: _omittedTransparency,
    scrambleSound: _omittedSound,
    ...legacySettings
  } = b.settings!;
  void _omittedTimer;
  void _omittedScramble;
  void _omittedTransparency;
  void _omittedSound;
  expect(validate({ ...b, settings: legacySettings }).settings).toMatchObject({
    timerColor: null,
    scrambleColor: null,
    panelTransparency: null,
    scrambleSound: true,
  });
  const stats = async () =>
    new Statistics(await repo.solves.listBySession(id)).series.map((s) => [
      s.n,
      s.current,
      s.best?.ms,
    ]);
  const before = await stats();
  await repo.solves.create(manual(100, 'NONE', '', 'extra', id));
  await repo.settings.update({ language: 'en' });
  await commit(db, await prepare(db, restored), replace);
  expect(await stats()).toEqual(before);
  expect(await snapshot(db)).toEqual({
    sessions: b.sessions,
    solves: b.solves,
    settings: b.settings,
  });
});
it('preserves local conflicts, repeats without duplicates and intentionally clones with ordered ties', async () => {
  const b = await fixture(12);
  const current = b.settings!.activeSessionId;
  const original = await repo.solves.listBySession(current);
  const changed = b.solves.find((s) => !s.deletedAt)!;
  changed.comment = 'different';
  const preview = await prepare(db, b);
  expect(preview.summary.conflicts).toBe(1);
  expect((await repo.solves.getById(changed.id))?.comment).toBe('Ghi chú');
  await commit(db, preview, merge);
  expect(await repo.solves.listBySession(current)).toEqual(original);
  await commit(db, await prepare(db, b), { ...merge, mode: 'clone' });
  const other = (await repo.sessions.list()).find(
    (s) => s.id !== current && !s.archivedAt,
  )!;
  const copy = await repo.solves.listBySession(other.id);
  expect(copy.map((s) => s.durationMs)).toEqual(
    original.map((s) => s.durationMs),
  );
  expect(
    copy.every(
      (s) => s.sessionId === other.id && !b.solves.some((v) => v.id === s.id),
    ),
  ).toBe(true);
  expect((await repo.settings.load())?.activeSessionId).toBe(current);
});
it('blocks stale previews, partial replace, unconfirmed replace, and rolls back quota failure after clears', async () => {
  const b = await fixture();
  const preview = await prepare(db, b);
  await repo.settings.update({ theme: 'dark' });
  await expect(commit(db, preview, replace)).rejects.toThrow('stale');
  const before = await snapshot(db);
  await expect(
    commit(db, await prepare(db, { ...b, scope: 'selected' }), replace),
  ).rejects.toThrow('confirm');
  await expect(
    commit(db, await prepare(db, b), { ...replace, confirmed: false }),
  ).rejects.toThrow('confirm');
  vi.spyOn(db.solves, 'bulkAdd').mockImplementationOnce(() => {
    throw new DOMException('quota', 'QuotaExceededError');
  });
  await expect(commit(db, await prepare(db, b), replace)).rejects.toThrow(
    'quota',
  );
  expect(await snapshot(db)).toEqual(before);
});
it('detects a competing restore even when it reuses all revisions and dates', async () => {
  const b = await fixture();
  const pending = await prepare(db, b);
  const solve = b.solves[0]!;
  await db.solves.update(solve.id, { comment: 'another tab' });
  await expect(commit(db, pending, replace)).rejects.toThrow('stale');
  expect((await db.solves.get(solve.id))?.comment).toBe('another tab');
});
it('rejects malformed, unsafe, unsupported, duplicate, invalid fields and broken foreign keys', async () => {
  const b = await fixture();
  expect(() => validate({ ...b, solves: Array(100001) })).toThrow('size');
  for (const text of [
    'not json',
    '{"__proto__":{}}',
    '{"constructor":true}',
    '{"prototype":1}',
  ])
    expect(() => parse(text)).toThrow();
  for (const patch of [
    { format: 'other' },
    { schemaVersion: 2 },
    { sessions: [b.sessions[0], b.sessions[0]] },
    { counts: {} },
    { settings: { ...b.settings, theme: 'evil' } },
    { settings: { ...b.settings, timerColor: 'green' } },
    { settings: { ...b.settings, timerColor: '#12345' } },
    { settings: { ...b.settings, scrambleColor: 'red' } },
    { settings: { ...b.settings, scrambleColor: '#123' } },
    { settings: { ...b.settings, panelTransparency: -1 } },
    { settings: { ...b.settings, panelTransparency: 101 } },
    { settings: { ...b.settings, panelTransparency: 42.5 } },
    { settings: { ...b.settings, activeSessionId: crypto.randomUUID() } },
    { extra: 'unsafe' },
    { exportedAt: '2026-02-30T00:00:00.000Z' },
  ])
    expect(() => validate({ ...b, ...patch })).toThrow();
  for (const patch of [
    { id: 'bad' },
    { id: b.solves[1]!.id },
    { durationMs: -1 },
    { durationMs: NaN },
    { durationMs: Infinity },
    { solvedAt: 'wrong' },
    { penalty: 'foo' },
    { sessionId: crypto.randomUUID() },
    { source: 'evil' },
    { comment: undefined },
    { puzzleType: '444' },
  ]) {
    expect(() =>
      validate({
        ...b,
        solves: [{ ...b.solves[0], ...patch }, ...b.solves.slice(1)],
      }),
    ).toThrow();
  }
});
it('CSV BOM, quotes, newlines, literal formulae, raw +2 and DNF', async () => {
  const b = await fixture();
  for (const s of b.sessions) s.name = ' =SUM(1,2)';
  for (const s of b.solves) s.comment = '@cmd,"Việt"\nline';
  const file = csvFile(b);
  expect(
    Array.from(new Uint8Array(await file.slice(0, 3).arrayBuffer())),
  ).toEqual([239, 187, 191]);
  const csv = await file.text();
  expect(csv).toContain("' =SUM(1,2)");
  expect(csv).toContain('\'@cmd,""Việt""\nline');
  expect(csv).toContain('12345,"12.345","PLUS2",14345,"14.34"');
  expect(csv).toContain('12365,"12.365","DNF","","DNF"');
  expect(csv).not.toContain(b.solves.find((s) => s.deletedAt)!.id);
});
it('csTimer native fixture: rank, mapping, raw penalties, timestamp, rename and repeated merge', async () => {
  const groups = catalog(
    parse(readFileSync('tests/fixtures/cstimer.json', 'utf8')),
  );
  expect(groups.map((s) => s.support)).toEqual(['no', 'yes', 'unknown', 'yes']);
  const pick = { key: 'session1', name: 'Đổi tên', confirmed: false };
  const incoming = await convert(groups, [pick]);
  expect(incoming.solves[0]).toMatchObject({
    penalty: 'PLUS2',
    durationMs: 12345,
    comment: 'Hà Nội',
    solvedAt: '2023-11-14T22:13:20.000Z',
  });
  expect(incoming.solves[1]).toMatchObject({
    penalty: 'DNF',
    durationMs: 20123,
  });
  expect(incoming.sessions[0]?.name).toBe('Đổi tên');
  await repo.sessions.initialize();
  await commit(db, await prepare(db, incoming), merge);
  const again = await prepare(db, await convert(groups, [pick]));
  expect(again.summary.duplicates).toBe(4);
  await commit(db, again, merge);
  expect(await db.solves.count()).toBe(3);
  await expect(
    convert(groups, [{ ...pick, key: 'session2', confirmed: true }]),
  ).rejects.toThrow();
  await expect(
    convert(groups, [{ ...pick, key: 'session3' }]),
  ).rejects.toThrow();
  expect(
    (await convert(groups, [{ ...pick, key: 'session3', confirmed: true }]))
      .solves,
  ).toHaveLength(1);
  await expect(
    convert(catalog({ session1: [[[0, 1234], '', '']] }), [
      { ...pick, confirmed: true },
    ]),
  ).rejects.toThrow('timestamp');
});
