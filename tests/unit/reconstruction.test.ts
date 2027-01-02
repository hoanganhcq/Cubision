import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { afterEach, describe, expect, it } from 'vitest';
import {
  analyzeReconstructionTimeline,
  checkReconstruction,
  decodeQuaternion,
  encodeQuaternion,
  gyroAt,
  mergeDisplayMoves,
  movesDoneAt,
  ReconstructionRecorder,
  replayStates,
  withoutGyro,
  type Reconstruction,
} from '../../src/core/cube/reconstruction';
import {
  applyAlgToFacelets,
  normalizeQuaternion,
  SOLVED_FACELETS,
} from '../../src/core/cube/smart-cube';
import { Database } from '../../src/data/database';
import { repositories } from '../../src/data/repositories';
import { manual, type Solve } from '../../src/features/solves/practice-solve';
import { parse, validate } from '../../src/data/backup/schema';
import { jsonFile, pack, snapshot } from '../../src/data/backup/export';
import { commit, prepare } from '../../src/data/backup/import';
import { parseReconstruction } from '../../src/data/backup/reconstruction-schema';
import {
  gunzip,
  gzipFile,
  mergeReconstructions,
  readReconstructionImport,
  readReconstructions,
  reconstructionFile,
} from '../../src/data/backup/reconstructions';

const CREATED = '2026-12-30T10:00:00.000Z';
const SCRAMBLE = "R U F'";
const SOLUTION = ['F', "U'", "R'"];

function record(
  solveId: string,
  gyro: 'record' | 'off' | 'unsupported' = 'off',
): Reconstruction {
  const rec = new ReconstructionRecorder();
  rec.start(
    applyAlgToFacelets(SOLVED_FACELETS, SCRAMBLE),
    1000,
    gyro,
    gyro === 'record' ? { x: 0, y: 0, z: 0, w: 1 } : null,
  );
  SOLUTION.forEach((m, i) => {
    rec.addGyro(
      { x: 0, y: Math.sin(i / 4), z: 0, w: Math.cos(i / 4) },
      1000 + i * 250 + 100,
    );
    rec.addMove(m, 1000 + i * 250 + 200);
  });
  const out = rec.finish(1800, solveId, CREATED);
  if (!out.ok) throw Error(out.reason);
  return out.record;
}

describe('recorder', () => {
  it('records offsets relative to the first move and verifies the solved end state', () => {
    const r = record('s1');
    expect(r.moves).toEqual(SOLUTION);
    expect(r.moveTimesMs).toEqual([200, 450, 700]);
    expect(r.endMs).toBe(800);
    expect(r.gyroStatus).toBe('OFF');
    expect(r.gyro).toBeNull();
    expect(replayStates(r).at(-1)).toBe(SOLVED_FACELETS);
    expect(checkReconstruction(r)).toBeNull();
  });

  it('thins gyro to ~30 Hz and quantizes within int16 precision', () => {
    const rec = new ReconstructionRecorder();
    rec.start(applyAlgToFacelets(SOLVED_FACELETS, 'R'), 0, 'record', null);
    const q = normalizeQuaternion({ x: 0.1, y: 0.7, z: -0.2, w: 0.6 });
    for (const t of [0, 10, 20, 40, 50, 90]) rec.addGyro(q, t);
    rec.addMove("R'", 100);
    const out = rec.finish(120, 's', CREATED);
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    expect(out.record.gyroStatus).toBe('RECORDED');
    expect(out.record.gyro?.timesMs).toEqual([0, 40, 90]);
    const back = decodeQuaternion(encodeQuaternion(q), 0);
    for (const k of ['x', 'y', 'z', 'w'] as const)
      expect(Math.abs(back[k] - q[k])).toBeLessThan(1e-4);
  });

  it('reports unsupported gyro and saves without it', () => {
    expect(record('a', 'unsupported').gyroStatus).toBe('UNSUPPORTED');
    const rec = new ReconstructionRecorder();
    rec.start(applyAlgToFacelets(SOLVED_FACELETS, 'U'), 0, 'record', null);
    rec.addMove("U'", 10);
    const out = rec.finish(20, 'b', CREATED);
    expect(out.ok && out.record.gyroStatus).toBe('UNSUPPORTED');
    expect(out.ok && out.record.gyro).toBeNull();
  });

  it('fails on resync, unknown start, unsolved end and over-long solves', () => {
    const start = applyAlgToFacelets(SOLVED_FACELETS, 'R');
    const rec = new ReconstructionRecorder();
    rec.start(start, 0, 'off');
    rec.checkSync(applyAlgToFacelets(SOLVED_FACELETS, 'U'));
    rec.addMove("R'", 5);
    expect(rec.finish(10, 's', CREATED)).toEqual({
      ok: false,
      reason: 'RESYNC',
    });

    rec.start('', 0, 'off');
    rec.addMove('R', 5);
    expect(rec.finish(10, 's', CREATED)).toEqual({
      ok: false,
      reason: 'RESYNC',
    });

    rec.start(start, 0, 'off');
    rec.addMove('R', 5);
    expect(rec.finish(10, 's', CREATED)).toEqual({
      ok: false,
      reason: 'INCOMPLETE',
    });

    rec.start(start, 0, 'off');
    rec.addMove("R'", 5);
    expect(rec.finish(11 * 60 * 1000, 's', CREATED)).toEqual({
      ok: false,
      reason: 'TOO_LONG',
    });
  });

  it('seeks by time and interpolates gyro', () => {
    const r = record('s', 'record');
    expect(movesDoneAt(r, 0)).toBe(0);
    expect(movesDoneAt(r, 450)).toBe(2);
    expect(movesDoneAt(r, 10_000)).toBe(3);
    const g = r.gyro!;
    const mid = (g.timesMs[1]! + g.timesMs[2]!) / 2;
    const q = gyroAt(r, mid);
    const a = decodeQuaternion(g.quats, 1);
    const b = decodeQuaternion(g.quats, 2);
    expect(q.y).toBeGreaterThan(Math.min(a.y, b.y));
    expect(q.y).toBeLessThan(Math.max(a.y, b.y));
    expect(gyroAt(withoutGyro(r), mid)).toEqual({ x: 0, y: 0, z: 0, w: 1 });
  });

  it('rejects tampered records on import', () => {
    const r = record('0b7b1a4e-7c9f-4a7a-9c51-8d8f3c1e2a10', 'record');
    expect(parseReconstruction(r).ok).toBe(true);
    expect(
      parseReconstruction({ ...r, moves: ['F', "U'", 'R'] }),
    ).toMatchObject({
      ok: false,
      path: 'moves',
    });
    expect(
      parseReconstruction({ ...r, moveTimesMs: [300, 200, 700] }),
    ).toMatchObject({ ok: false, path: 'moveTimesMs' });
    expect(
      parseReconstruction({
        ...r,
        gyro: { ...r.gyro!, quats: r.gyro!.quats.map(() => 40000) },
      }),
    ).toMatchObject({ ok: false, path: 'gyro.quats' });
    expect(parseReconstruction({ ...r, gyroStatus: 'OFF' })).toMatchObject({
      ok: false,
      path: 'gyroStatus',
    });
    expect(parseReconstruction({ ...r, extra: 1 }).ok).toBe(false);
  });

  it('analyzes CFOP phase groups, pauses and TPS curve for the replay timeline', () => {
    const r = record('timeline-1');
    const tl = analyzeReconstructionTimeline(r);
    expect(tl.groups.reduce((s, g) => s + g.moveCount, 0)).toBe(r.moves.length);
    expect(tl.pauseMs + tl.solvingMs).toBe(r.endMs);
    expect(tl.samples.length).toBeGreaterThanOrEqual(25);
    expect(tl.maxTps).toBeGreaterThanOrEqual(10);
    // Synthetic record with a 600ms pause between moves.
    const paused: Reconstruction = {
      ...r,
      moveTimesMs: [100, 750, 850],
      endMs: 900,
    };
    const ptl = analyzeReconstructionTimeline(paused);
    expect(ptl.pauses).toEqual([{ startMs: 100, endMs: 750 }]);
    expect(ptl.pauseMs).toBe(650);
    expect(ptl.solvingMs).toBe(250);
  });

  it('merges consecutive identical quarter-turns into half-turns without crossing rotations', () => {
    const moves = ['R', 'R', "U'", "U'", 'F', 'F', 'L', "L'"];
    const rots: Record<number, string[]> = { 5: ['y'] };
    const tokens = mergeDisplayMoves(
      0,
      moves.length,
      (i) => moves[i]!,
      (i) => moves[i]!,
      (i) => rots[i] ?? [],
    );
    expect(tokens.map((t) => t.label)).toEqual([
      'R2',
      'U2',
      'F',
      'F',
      'L',
      "L'",
    ]);
    expect(tokens[0]).toMatchObject({ startIndex: 0, endIndex: 2 });
    expect(tokens[1]).toMatchObject({ startIndex: 2, endIndex: 4 });
    expect(tokens[3]?.rotationsBefore).toEqual(['y']);
  });
});

const db = new Database('recon-' + crypto.randomUUID());
const repo = repositories(db);
afterEach(async () => {
  await db.delete();
  await db.open();
});
function smartSolve(sessionId: string): Solve {
  return {
    ...manual(12345, 'NONE', SCRAMBLE, '', sessionId),
    source: 'SMART_CUBE',
    clockSource: 'DISPATCH',
    penaltyReason: 'NONE',
  };
}

describe('storage', () => {
  it('upgrades a v1 database to v2 without touching existing rows', async () => {
    const name = 'recon-v1-' + crypto.randomUUID();
    const v1 = new Dexie(name);
    v1.version(1).stores({
      sessions: 'id,name,createdAt',
      solves:
        'id,sessionId,[sessionId+solvedAt+id],[sessionId+deletedAt],[puzzleType+solvedAt],solvedAt',
      settings: 'key',
    });
    const session = {
      id: crypto.randomUUID(),
      name: 'A',
      puzzleType: '333',
      createdAt: CREATED,
      updatedAt: CREATED,
      archivedAt: null,
      revision: 1,
    };
    const solve = smartSolve(session.id);
    await v1.table('sessions').add(session);
    await v1.table('solves').add(solve);
    v1.close();
    const v2 = new Database(name);
    await v2.open();
    expect(v2.verno).toBe(2);
    expect(await v2.solves.get(solve.id)).toEqual(solve);
    expect(await v2.sessions.get(session.id)).toEqual(session);
    expect(await v2.reconstructions.count()).toBe(0);
    await v2.delete();
  });

  it('writes the reconstruction in the solve transaction, idempotently', async () => {
    const { activeSessionId } = await repo.sessions.initialize();
    const solve = smartSolve(activeSessionId);
    const r = record(solve.id, 'record');
    await repo.solves.create(solve, r);
    await repo.solves.create(solve, r);
    expect(await repo.solves.getReconstruction(solve.id)).toEqual(r);
    expect(await db.reconstructions.count()).toBe(1);
  });

  it('never blocks the solve when the reconstruction is unusable', async () => {
    const { activeSessionId } = await repo.sessions.initialize();
    const solve = smartSolve(activeSessionId);
    await repo.solves.create(solve, { ...record(solve.id), moves: ['F'] });
    expect(await repo.solves.getById(solve.id)).toBeDefined();
    expect(await db.reconstructions.count()).toBe(0);
    const other = smartSolve(activeSessionId);
    await repo.solves.create(other, record('not-this-solve'));
    expect(await db.reconstructions.count()).toBe(0);
  });

  it('keeps reconstructions for soft-deleted solves and cascades session deletion', async () => {
    await repo.sessions.initialize();
    const s = await repo.sessions.create('B');
    const solve = smartSolve(s.id);
    await repo.solves.create(solve, record(solve.id));
    const row = (await repo.solves.getById(solve.id))!;
    await repo.solves.write(row, 'delete');
    expect(await db.reconstructions.count()).toBe(1);
    await repo.sessions.change((await repo.sessions.getById(s.id))!, 'delete');
    expect(await db.reconstructions.count()).toBe(0);
  });
});

describe('backup', () => {
  async function seeded() {
    const { activeSessionId } = await repo.sessions.initialize();
    const solves = [smartSolve(activeSessionId), smartSolve(activeSessionId)];
    await repo.solves.create(solves[0]!, record(solves[0]!.id, 'record'));
    await repo.solves.create(solves[1]!, record(solves[1]!.id));
    const data = await snapshot(db);
    const ids = new Set(data.solves.map((s) => s.id));
    return { data, solves, ids };
  }

  it('embeds moves without gyro only when asked, and round-trips', async () => {
    const { data, ids } = await seeded();
    const plain = pack(data);
    expect(plain.reconstructions).toBeUndefined();
    expect(plain.counts).toEqual({ sessions: 1, solves: 2 });
    const linked = await readReconstructions(db, ids, true);
    const b = pack(
      data,
      { settings: true, archived: true, reconstructions: true },
      linked,
    );
    expect(b.counts.reconstructions).toBe(2);
    expect(b.reconstructions?.every((r) => r.gyro === null)).toBe(true);
    expect(b.reconstructions?.some((r) => r.gyroStatus === 'RECORDED')).toBe(
      true,
    );
    expect(validate(parse(await jsonFile(b).text()))).toEqual(b);
  });

  it('rejects reconstructions that point to solves outside the backup', async () => {
    const { data, ids } = await seeded();
    const linked = await readReconstructions(db, ids, false);
    const b = pack(
      data,
      { settings: true, archived: true, reconstructions: true },
      linked,
    );
    const broken = {
      ...b,
      reconstructions: [
        { ...b.reconstructions![0]!, solveId: crypto.randomUUID() },
      ],
      counts: { ...b.counts, reconstructions: 1 },
    };
    expect(() => validate(broken)).toThrow(
      /^records:reconstructions\.0\.solveId/,
    );
  });

  it('replace keeps local gyro for surviving solves; merge and clone link records', async () => {
    const { data, ids, solves } = await seeded();
    const linked = await readReconstructions(db, ids, false);
    const b = validate(
      parse(
        await jsonFile(
          pack(
            data,
            { settings: true, archived: true, reconstructions: true },
            linked,
          ),
        ).text(),
      ),
    );
    await commit(db, await prepare(db, b), {
      mode: 'replace',
      applySettings: false,
      confirmed: true,
    });
    const kept = await repo.solves.getReconstruction(solves[0]!.id);
    expect(kept?.gyro).not.toBeNull();

    const result = await commit(db, await prepare(db, b), {
      mode: 'clone',
      applySettings: false,
      confirmed: true,
    });
    expect(result.reconstructions).toBe(2);
    expect(await db.reconstructions.count()).toBe(4);
    for (const r of await db.reconstructions.toArray())
      expect(await db.solves.get(r.solveId)).toBeDefined();

    await db.delete();
    await db.open();
    const merged = await commit(db, await prepare(db, b), {
      mode: 'merge',
      applySettings: false,
      confirmed: true,
    });
    expect(merged.reconstructions).toBe(2);
  });

  it('gzip reconstruction file restores gyro onto a moves-only copy', async () => {
    const { ids, solves } = await seeded();
    const full = await readReconstructions(db, ids, true);
    const blob = await gzipFile(reconstructionFile(full, CREATED));
    const bytes = new Uint8Array(await blob.arrayBuffer());
    expect(bytes[0]).toBe(0x1f);
    await db.reconstructions.put(withoutGyro(full.find((r) => r.gyro)!));
    const file = await readReconstructionImport(blob);
    expect(file?.count).toBe(2);
    const dry = await mergeReconstructions(db, file!.items, true);
    expect(dry).toEqual({ added: 0, upgraded: 1, skipped: 1, orphans: 0 });
    await db.transaction('rw', db.solves, db.reconstructions, () =>
      mergeReconstructions(db, file!.items),
    );
    expect(
      (await repo.solves.getReconstruction(solves[0]!.id))?.gyro,
    ).not.toBeNull();
    expect(
      await readReconstructionImport(
        new Blob(['{"format":"cubision-backup"}']),
      ),
    ).toBeNull();
  });

  it('caps decompressed size', async () => {
    const { ids } = await seeded();
    const blob = await gzipFile(
      reconstructionFile(await readReconstructions(db, ids, true), CREATED),
    );
    await expect(
      gunzip(new Uint8Array(await blob.arrayBuffer()), 10),
    ).rejects.toThrow('size');
  });
});
