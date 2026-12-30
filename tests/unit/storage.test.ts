import 'fake-indexeddb/auto';
import { it, expect, afterEach } from 'vitest';
import { Database } from '../../src/data/database';
import { repositories } from '../../src/data/repositories';
import {
  manual,
  parseTime,
  bestSingle,
} from '../../src/features/solves/practice-solve';
const db = new Database('test-' + crypto.randomUUID());
const repo = repositories(db);
afterEach(async () => {
  await db.delete();
  await db.open();
});
it('initializes once, reopens and restores preferences across connections', async () => {
  const second = repositories(new Database(db.name));
  const [a, b] = await Promise.all([
    repo.sessions.initialize(),
    second.sessions.initialize(),
  ]);
  expect(a).toEqual(b);
  expect(await repo.sessions.list()).toHaveLength(1);
  await repo.settings.update({ theme: 'light' });
  second.close();
  db.close();
  await db.open();
  expect((await repo.sessions.initialize()).theme).toBe('light');
});
it('rename, archive, restore and cascade deletion including last session', async () => {
  const prefs = await repo.sessions.initialize();
  await expect(repo.sessions.create('  ')).rejects.toThrow();
  const s = await repo.sessions.create(' A ');
  expect(s.name).toBe('A');
  await repo.sessions.change(s, 'rename', 'B');
  const get = async () => {
    const item = await repo.sessions.getById(s.id);
    if (!item) throw Error();
    return item;
  };
  expect((await get()).name).toBe('B');
  await repo.settings.update({ activeSessionId: s.id });
  await repo.sessions.change(await get(), 'archive');
  expect((await repo.settings.load())?.activeSessionId).toBe(
    prefs.activeSessionId,
  );
  await repo.sessions.change(await get(), 'restore');
  await repo.settings.update({ activeSessionId: s.id });
  await repo.solves.create(manual(1000, 'NONE', '', '', s.id));
  expect(await repo.solves.countBySession(prefs.activeSessionId)).toBe(0);
  await repo.sessions.change(await get(), 'delete');
  expect(await db.solves.count()).toBe(0);
  for (const last of await repo.sessions.list())
    await repo.sessions.change(last, 'delete');
  expect(await repo.sessions.list()).toHaveLength(1);
  expect((await repo.sessions.initialize()).activeSessionId).not.toBe(
    prefs.activeSessionId,
  );
});
it('idempotency, stale edits, raw preservation, rollback and undo', async () => {
  const { activeSessionId: id } = await repo.sessions.initialize();
  const a = manual(12345, 'NONE', '', 'note', id);
  await expect(
    repo.solves.create({ ...a, sessionId: 'bad' }),
  ).rejects.toThrow();
  await expect(repo.solves.create({ ...a, durationMs: -1 })).rejects.toThrow();
  await Promise.all([repo.solves.create(a), repo.solves.create(a)]);
  expect(await repo.solves.countBySession(id)).toBe(1);
  const b = await repo.solves.write(
    { ...a, penalty: 'PLUS2', comment: 'ok' },
    'edit',
  );
  expect(bestSingle([b])).toBe(1434);
  await expect(repo.solves.write(a, 'delete')).rejects.toThrow();
  const deleted = await repo.solves.write(b, 'delete');
  expect(await repo.solves.countBySession(id)).toBe(0);
  expect(await repo.solves.write(deleted, 'undo')).toMatchObject({
    id: a.id,
    solvedAt: a.solvedAt,
    durationMs: 12345,
    comment: 'ok',
  });
  await expect(
    db.transaction('rw', db.solves, db.sessions, async () => {
      await repo.solves.create({ ...a, id: 'rollback' });
      throw new DOMException('full', 'QuotaExceededError');
    }),
  ).rejects.toThrow();
  expect(await repo.solves.getById('rollback')).toBeUndefined();
});
it('10k indexed session snapshot, latest, best and single insert', async () => {
  const { activeSessionId: id } = await repo.sessions.initialize();
  const data = Array.from({ length: 10000 }, (_, i) => ({
    ...manual(i + 1000, 'NONE', '', '', id),
    solvedAt: new Date(1700000000000 + i).toISOString(),
  }));
  await db.solves.bulkAdd(data);
  const start = performance.now();
  const list = await repo.solves.listBySession(id);
  expect(list).toHaveLength(10000);
  expect(await repo.solves.countBySession(id)).toBe(10000);
  expect(bestSingle(list)).toBe(100);
  expect((await repo.solves.getLatestBySession(id))?.durationMs).toBe(10999);
  console.log('10k snapshot + best + latest (ms)', performance.now() - start);
  await repo.solves.create(manual(500, 'NONE', '', '', id));
  expect(await db.solves.count()).toBe(10001);
}, 60000);
it('manual formats', () => {
  expect(['12.34', '12.345', '1:23.45', '1:23.456'].map(parseTime)).toEqual([
    12340, 12345, 83450, 83456,
  ]);
  for (const bad of ['-1.00', '1:60.23', 'NaN', '1.2', '1.2345', ''])
    expect(parseTime(bad)).toBeNull();
});
it('merges old v1 preferences and resets settings without touching session or solve IDs', async () => {
  const { activeSessionId } = await repo.sessions.initialize();
  const result = manual(12345, 'PLUS2', '', 'old', activeSessionId);
  await repo.solves.create(result);
  await db.table('settings').put({
    key: 'global',
    activeSessionId,
    selectedPuzzleType: '333',
    theme: 'light',
    inspectionEnabled: true,
    inspectionSoundEnabled: true,
    holdDurationMs: 500,
    revision: 7,
  });
  db.close();
  await db.open();
  expect(await repo.sessions.initialize()).toMatchObject({
    activeSessionId,
    theme: 'light',
    inspectionEnabled: true,
    holdDurationMs: 500,
    language: 'vi',
    precision: 2,
    timerColor: null,
    scrambleColor: null,
    panelTransparency: null,
    scrambleSound: true,
  });
  await repo.settings.update({
    language: 'en',
    quick: false,
    timerColor: '#A3E635',
    scrambleColor: '#38BDF8',
    panelTransparency: 75,
    scrambleSound: false,
  });
  expect(await repo.settings.load()).toMatchObject({
    timerColor: '#a3e635',
    scrambleColor: '#38bdf8',
    panelTransparency: 75,
    scrambleSound: false,
  });
  expect(await repo.settings.reset()).toMatchObject({
    activeSessionId,
    language: 'vi',
    theme: 'dark',
    holdDurationMs: 300,
    autoFocus: true,
    timerColor: null,
    scrambleColor: null,
    panelTransparency: null,
    scrambleSound: true,
  });
  expect(await repo.solves.getById(result.id)).toEqual(result);
});
it('rejects invalid preferences without partial writes', async () => {
  const old = await repo.sessions.initialize();
  for (const patch of [
    { scale: 126 },
    { volume: -1 },
    { scrambleSize: 15 },
    { timerColor: '' },
    { timerColor: '#abc' },
    { timerColor: 'blue' },
    { scrambleColor: '' },
    { scrambleColor: '#fff' },
    { scrambleColor: 'red' },
    { panelTransparency: -1 },
    { panelTransparency: 101 },
    { panelTransparency: 12.5 },
    { metrics: [5, 5] as [5, 5] },
  ]) {
    await expect(repo.settings.update(patch)).rejects.toThrow();
    expect(await repo.settings.load()).toEqual(old);
  }
});
