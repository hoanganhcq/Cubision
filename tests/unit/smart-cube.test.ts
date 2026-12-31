import { KPattern, KTransformation } from 'cubing/kpuzzle';
import { cube3x3x3 } from 'cubing/puzzles';
import type { GanCubeCommand, GanCubeEvent } from 'gan-web-bluetooth';
import { describe, expect, it } from 'vitest';
import {
  clearSavedGanMac,
  connectGanSmartCube,
  getSavedGanMac,
  normalizeMacAddress,
  saveGanMac,
  type GanAdapterEvent,
  type GanConnectionLike,
  type GanMacProvider,
} from '../../src/adapters/bluetooth/gan-cube';
import {
  applyAlgToFacelets,
  applyFaceMove,
  faceletsToCubingOrbits,
  faceletsToCubingTransformation,
  ganGyroToSceneQuaternion,
  IDENTITY_QUATERNION,
  isSolvedFacelets,
  isValidFacelets,
  quaternionDelta,
  relativeGyroQuaternion,
  slerpQuaternion,
  SmartScrambleTracker,
  SOLVED_FACELETS,
} from '../../src/core/cube/smart-cube';
import {
  detectScrambleCue,
  scrambleProgress,
  tokenTier,
} from '../../src/core/cube/scramble-feedback';
import { TimerEngine } from '../../src/core/timer/timer-engine';
import { csvBackup } from '../../src/data/backup/csv';
import { csvFile } from '../../src/data/backup/export';
import { validate } from '../../src/data/backup/schema';
import type { Session } from '../../src/data/database';
import type { Solve } from '../../src/features/solves/practice-solve';

class MemoryStorage {
  private readonly data = new Map<string, string>();
  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.data.set(key, value);
  }
}

describe('Smart cube 54-facelet domain & cubing.js KPuzzle oracle', () => {
  it('matches gan-web-bluetooth Kociemba facelets for F R and solves via inverse', () => {
    const afterFR = applyAlgToFacelets(SOLVED_FACELETS, 'F R');
    expect(afterFR).toBe(
      'UUFUUFLLFUUURRRRRRFFRFFDFFDRRBDDBDDBLLDLLDLLDLBBUBBUBB',
    );
    expect(isSolvedFacelets(afterFR)).toBe(false);
    const back = applyAlgToFacelets(afterFR, "R' F'");
    expect(back).toBe(SOLVED_FACELETS);
    expect(isSolvedFacelets(back)).toBe(true);
  });

  it('is isomorphic to cubing/puzzles 3x3x3 KPuzzle across all moves and scrambles', async () => {
    const kpuzzle = await cube3x3x3.kpuzzle();
    const algs = [
      'U',
      "U'",
      'U2',
      'R',
      "R'",
      'R2',
      'F',
      "F'",
      'F2',
      'D',
      "D'",
      'D2',
      'L',
      "L'",
      'L2',
      'B',
      "B'",
      'B2',
      "R U R' U'",
      "R U2 R' D' R U' R' D",
      "F' U2 L2 B2 D' F2 U L2 D2 B2 R' B' D L' F2 U' R' B U2",
    ];

    for (const alg of algs) {
      const facelets = applyAlgToFacelets(SOLVED_FACELETS, alg);
      expect(isValidFacelets(facelets)).toBe(true);

      const expected = kpuzzle.defaultPattern().applyAlg(alg);
      const orbits = faceletsToCubingOrbits(facelets);
      expect(orbits).not.toBeNull();
      const pattern = new KPattern(kpuzzle, orbits!);
      expect(pattern.isIdentical(expected)).toBe(true);

      const transData = faceletsToCubingTransformation(facelets);
      expect(transData).not.toBeNull();
      const fromTrans = new KTransformation(kpuzzle, transData!).toKPattern();
      expect(fromTrans.isIdentical(expected)).toBe(true);
    }
  });

  it('rejects physically impossible twisted corners, flipped edges, and bad centers', () => {
    expect(isValidFacelets('short')).toBe(false);

    // Swap a single edge's two stickers (UF: 7 and 19) -> odd edge flip parity
    const flippedEdge = Array.from(SOLVED_FACELETS);
    flippedEdge[7] = 'F';
    flippedEdge[19] = 'U';
    expect(isValidFacelets(flippedEdge.join(''))).toBe(false);

    // Twist a single corner (URF: 8, 9, 20) -> non-zero mod 3 corner orientation sum
    const twistedCorner = Array.from(SOLVED_FACELETS);
    twistedCorner[8] = 'F';
    twistedCorner[9] = 'U';
    twistedCorner[20] = 'R';
    expect(isValidFacelets(twistedCorner.join(''))).toBe(false);

    // Corrupt center sticker
    const badCenter = Array.from(SOLVED_FACELETS);
    badCenter[4] = 'D';
    expect(isValidFacelets(badCenter.join(''))).toBe(false);
  });
});

describe('SmartScrambleTracker — guided scramble, half-turns, and mistake recovery', () => {
  it('preserves recovery across confirming snapshots and more than six mistakes', () => {
    const tracker = new SmartScrambleTracker();
    tracker.setScramble('R U F');
    tracker.syncFacelets(SOLVED_FACELETS);
    tracker.applyMove('R');
    for (const move of ['L', 'D', 'B', 'L', 'D', 'B', 'L'])
      tracker.applyMove(move);
    const wrong = tracker.getSnapshot();
    expect(wrong.correctionMoves.length).toBeGreaterThan(6);
    expect(tracker.syncFacelets(wrong.currentFacelets!)).toEqual(wrong);
    for (const move of wrong.correctionMoves) tracker.applyMove(move);
    expect(tracker.getSnapshot().completedMoves).toBe(1);
    expect(tracker.getSnapshot().correctionMoves).toEqual([]);
    tracker.applyMove('U');
    expect(tracker.applyMove('F').justMatchedScramble).toBe(true);
  });
  it('tracks single moves, half-turns of X2 moves, and wrong-turn undo suggestions', () => {
    const tracker = new SmartScrambleTracker();
    tracker.setScramble("R U2 F'");
    expect(tracker.getSnapshot().phase).toBe('SYNCING');

    let snap = tracker.syncFacelets(SOLVED_FACELETS);
    expect(snap.phase).toBe('SCRAMBLING');
    expect(snap.completedMoves).toBe(0);

    // Step 1: R
    let out = tracker.applyMove('R');
    expect(out.snapshot.completedMoves).toBe(1);
    expect(out.snapshot.halfTurnPending).toBe(false);
    expect(out.justMatchedScramble).toBe(false);

    // Step 2: first half of U2 (via U')
    out = tracker.applyMove("U'");
    expect(out.snapshot.completedMoves).toBe(1);
    expect(out.snapshot.halfTurnPending).toBe(true);
    expect(out.snapshot.correctionMoves).toEqual([]);

    // Mistake mid-half-turn: accidental B
    out = tracker.applyMove('B');
    expect(out.snapshot.phase).toBe('SCRAMBLING');
    expect(out.snapshot.halfTurnPending).toBe(false);
    // Undoing B then U' returns to prefix[1], or undoing just B returns to the half-turn!
    expect(out.snapshot.correctionMoves[0]).toBe("B'");

    // Undo B with B' -> back to half-turn of U2!
    out = tracker.applyMove("B'");
    expect(out.snapshot.completedMoves).toBe(1);
    expect(out.snapshot.halfTurnPending).toBe(true);
    expect(out.snapshot.correctionMoves).toEqual([]);

    // Finish U2 with second U'
    out = tracker.applyMove("U'");
    expect(out.snapshot.completedMoves).toBe(2);
    expect(out.snapshot.halfTurnPending).toBe(false);

    // Step 3: final move F' -> READY
    out = tracker.applyMove("F'");
    expect(out.justMatchedScramble).toBe(true);
    expect(out.snapshot.phase).toBe('READY');
    expect(out.snapshot.completedMoves).toBe(3);

    // Changing to a different scramble while physical cube still holds old scramble drops READY
    snap = tracker.setScramble('L D2 B');
    expect(snap.phase).toBe('UNSOLVED');
  });

  it('accepts consecutive opposite-face moves in either order, including half turns', () => {
    const tracker = new SmartScrambleTracker();
    tracker.setScramble("R B2 F2 U' D");
    tracker.syncFacelets(SOLVED_FACELETS);
    tracker.applyMove('R');

    // F2 before B2: still on track, spotlight stays on B2, F2 shown as done.
    let out = tracker.applyMove('F2');
    expect(out.snapshot.completedMoves).toBe(1);
    expect(out.snapshot.correctionMoves).toEqual([]);
    expect(out.snapshot.aheadMoves).toEqual([{ index: 2, half: false }]);
    expect(tokenTier(1, out.snapshot, true)).toBe('next');
    expect(tokenTier(2, out.snapshot, true)).toBe('done');
    expect(scrambleProgress(out.snapshot).completed).toBe(2);

    // Half of B2, then the rest — both commuting moves complete.
    const beforeHalf = out.snapshot;
    out = tracker.applyMove("B'");
    expect(out.snapshot.halfTurnPending).toBe(true);
    expect(out.snapshot.aheadMoves).toEqual([{ index: 2, half: false }]);
    expect(detectScrambleCue(beforeHalf, out.snapshot)).toBe('half');
    out = tracker.applyMove("B'");
    expect(out.snapshot.completedMoves).toBe(3);
    expect(out.snapshot.aheadMoves).toEqual([]);

    // D before U', then U' → READY.
    out = tracker.applyMove('D');
    expect(out.snapshot.completedMoves).toBe(3);
    expect(out.snapshot.aheadMoves).toEqual([{ index: 4, half: false }]);
    expect(tracker.applyMove("U'").justMatchedScramble).toBe(true);
  });

  it('tracks interleaved quarter turns of two opposite X2 moves and recovers from mistakes', () => {
    const tracker = new SmartScrambleTracker();
    tracker.setScramble('B2 F2 L');
    tracker.syncFacelets(SOLVED_FACELETS);

    let out = tracker.applyMove('F');
    expect(out.snapshot.completedMoves).toBe(0);
    expect(out.snapshot.halfTurnPending).toBe(false);
    expect(out.snapshot.aheadMoves).toEqual([{ index: 1, half: true }]);
    expect(tokenTier(1, out.snapshot, true)).toBe('half');

    out = tracker.applyMove('B');
    expect(out.snapshot.halfTurnPending).toBe(true);
    expect(out.snapshot.aheadMoves).toEqual([{ index: 1, half: true }]);
    expect(scrambleProgress(out.snapshot).ratio).toBeCloseTo(1 / 3);

    // Wrong turn while out of order, then undo it.
    out = tracker.applyMove('U');
    expect(out.snapshot.correctionMoves[0]).toBe("U'");
    expect(out.snapshot.aheadMoves).toEqual([]);
    out = tracker.applyMove("U'");
    expect(out.snapshot.correctionMoves).toEqual([]);
    expect(out.snapshot.aheadMoves).toEqual([{ index: 1, half: true }]);

    tracker.applyMove('F');
    out = tracker.applyMove('B');
    expect(out.snapshot.completedMoves).toBe(2);
    expect(tracker.applyMove('L').snapshot.phase).toBe('READY');
  });

  it('does not let non-opposite consecutive moves be turned out of order', () => {
    const tracker = new SmartScrambleTracker();
    tracker.setScramble('R U');
    tracker.syncFacelets(SOLVED_FACELETS);
    const out = tracker.applyMove('U');
    expect(out.snapshot.aheadMoves).toEqual([]);
    expect(out.snapshot.phase).toBe('SCRAMBLING');
    expect(out.snapshot.correctionMoves).toEqual(["U'"]);
    expect(out.snapshot.completedMoves).toBe(0);
  });

  it('transitions from UNSOLVED to SCRAMBLING once solved or reset', () => {
    const tracker = new SmartScrambleTracker();
    tracker.setScramble('U R');
    const arbitrary = applyAlgToFacelets(SOLVED_FACELETS, 'D L B2');
    const snap = tracker.syncFacelets(arbitrary);
    expect(snap.phase).toBe('UNSOLVED');

    tracker.applyMove("B'");
    tracker.applyMove("B'");
    tracker.applyMove("L'");
    const out = tracker.applyMove("D'");
    expect(out.isSolved).toBe(true);
    expect(out.snapshot.phase).toBe('SCRAMBLING');
    expect(out.snapshot.completedMoves).toBe(0);
  });

  it('classifies scramble feedback cues, half-turn progress ratios, and lookahead tiers', () => {
    const tracker = new SmartScrambleTracker();
    const syncing = tracker.setScramble('R U2 F L D');
    const start = tracker.syncFacelets(SOLVED_FACELETS);
    expect(detectScrambleCue(syncing, start)).toBeNull();
    expect(scrambleProgress(start)).toEqual({
      completed: 0,
      total: 5,
      ratio: 0,
    });
    expect([0, 1, 2, 3, 4].map((i) => tokenTier(i, start, true))).toEqual([
      'next',
      'upcoming',
      'upcoming',
      'far',
      'far',
    ]);

    const afterR = tracker.applyMove('R').snapshot;
    expect(detectScrambleCue(start, afterR)).toBe('step');
    expect(scrambleProgress(afterR)).toEqual({
      completed: 1,
      total: 5,
      ratio: 0.2,
    });
    expect([0, 1, 2, 3, 4].map((i) => tokenTier(i, afterR, true))).toEqual([
      'done',
      'next',
      'upcoming',
      'upcoming',
      'far',
    ]);

    const halfU2 = tracker.applyMove('U').snapshot;
    expect(detectScrambleCue(afterR, halfU2)).toBe('half');
    expect(scrambleProgress(halfU2)).toEqual({
      completed: 1,
      total: 5,
      ratio: 0.3,
    });
    expect(tokenTier(1, halfU2, true)).toBe('half');

    const wrong = tracker.applyMove('B').snapshot;
    expect(detectScrambleCue(halfU2, wrong)).toBe('wrong');

    const undone = tracker.applyMove("B'").snapshot;
    expect(detectScrambleCue(wrong, undone)).toBe('undo');

    const afterU2 = tracker.applyMove('U').snapshot;
    expect(detectScrambleCue(undone, afterU2)).toBe('step');

    const afterF = tracker.applyMove('F').snapshot;
    const afterL = tracker.applyMove('L').snapshot;
    const ready = tracker.applyMove('D').snapshot;
    expect(detectScrambleCue(afterL, ready)).toBe('ready');
    expect(scrambleProgress(ready)).toEqual({
      completed: 5,
      total: 5,
      ratio: 1,
    });
    expect(tokenTier(4, ready, true)).toBe('done');
    expect(tokenTier(0, afterF, false)).toBe('plain');

    // Switching to a brand-new scramble never fires a false cue.
    const nextScramble = tracker.setScramble("L' D2 B");
    expect(detectScrambleCue(ready, nextScramble)).toBeNull();
  });
});

describe('TimerEngine — SMART_INSPECT, SMART_START, SMART_STOP and disconnect safety', () => {
  it('Preserves unfloored monotonic delta and SMART_CUBE source without inspection', () => {
    let nowMs = 500.125;
    const engine = new TimerEngine({ now: () => nowMs }, () => 'smart-1');

    engine.dispatch({ type: 'SMART_START' });
    expect(engine.getSnapshot().state).toBe('RUNNING');

    nowMs = 9845.875;
    const stopped = engine.dispatch({ type: 'SMART_STOP' });
    expect(stopped.state).toBe('STOPPED');
    expect(stopped.needsReview).toBe(false);
    expect(stopped.result).toEqual({
      id: 'smart-1',
      durationMs: 9845.875 - 500.125,
      source: 'SMART_CUBE',
      clockSource: 'DISPATCH',
      interrupted: false,
    });

    // Repeated SMART_STOP is idempotent
    nowMs = 12_000;
    expect(engine.dispatch({ type: 'SMART_STOP' })).toBe(stopped);
  });

  it('Applies WCA inspection penalties (+2 at 15000 ms, DNF at 17000 ms) on SMART_START', () => {
    let nowMs = 1000;
    let seq = 0;
    const engine = new TimerEngine({ now: () => nowMs }, () => `id-${++seq}`);

    engine.dispatch({ type: 'SMART_INSPECT' });
    expect(engine.getSnapshot().state).toBe('INSPECTING');

    nowMs = 16_000; // 15000 ms elapsed -> PLUS2
    engine.dispatch({ type: 'SMART_START' });
    expect(engine.getSnapshot().state).toBe('RUNNING');

    nowMs = 24_500;
    let stopped = engine.dispatch({ type: 'SMART_STOP' });
    expect(stopped.result?.inspectionMs).toBe(15_000);
    expect(stopped.result?.penalty).toBe('PLUS2');
    expect(stopped.result?.durationMs).toBe(8500);

    // Next attempt: manual Space inspection followed by SMART_START past 17000 ms -> DNF
    nowMs = 30_000;
    engine.dispatch({
      type: 'DOWN',
      input: 'space',
      source: 'KEYBOARD',
      inspection: true,
    });
    nowMs = 30_080;
    engine.dispatch({ type: 'UP', input: 'space' });
    expect(engine.getSnapshot().state).toBe('INSPECTING');

    nowMs = 47_200; // 17200 ms elapsed -> DNF
    engine.dispatch({ type: 'SMART_START' });
    nowMs = 55_000;
    stopped = engine.dispatch({ type: 'SMART_STOP' });
    expect(stopped.result?.source).toBe('SMART_CUBE');
    expect(stopped.result?.inspectionMs).toBe(17_200);
    expect(stopped.result?.penalty).toBe('DNF');
  });

  it('Marks active smart-cube solve as interrupted on BLE disconnect and requires review', () => {
    let nowMs = 2000;
    const engine = new TimerEngine({ now: () => nowMs }, () => 'int-1');

    engine.dispatch({ type: 'SMART_START' });
    nowMs = 5000;
    engine.dispatch({ type: 'INTERRUPT' });
    expect(engine.getSnapshot().state).toBe('RUNNING');
    expect(engine.getSnapshot().interrupted).toBe(true);

    // User stops manually with Space after disconnect
    nowMs = 8250;
    const stopped = engine.dispatch({
      type: 'DOWN',
      input: 'space',
      source: 'KEYBOARD',
    });
    expect(stopped.state).toBe('STOPPED');
    expect(stopped.needsReview).toBe(true);
    expect(stopped.result?.interrupted).toBe(true);
    expect(stopped.result?.source).toBe('SMART_CUBE');
  });
});

describe('GAN Web Bluetooth adapter — MAC cache, fallback prompt, and GATT serialization', () => {
  it('normalizes valid MAC formats, rejects invalid ones, and clears both id/name cache keys', () => {
    expect(normalizeMacAddress('aa-bb-cc-dd-ee-ff')).toBe('AA:BB:CC:DD:EE:FF');
    expect(normalizeMacAddress(' 0123.4567.89ab ')).toBe('01:23:45:67:89:AB');
    expect(normalizeMacAddress('AA:BB:CC:DD:EE')).toBeNull();
    expect(normalizeMacAddress('GG:BB:CC:DD:EE:FF')).toBeNull();

    const storage = new MemoryStorage();
    const device = { id: 'ble-dev-1', name: 'GANi4-1234' };
    expect(saveGanMac(device, '12-34-56-78-9a-bc', storage)).toBe(
      '12:34:56:78:9A:BC',
    );
    expect(getSavedGanMac({ id: 'ble-dev-1' }, storage)).toBe(
      '12:34:56:78:9A:BC',
    );
    expect(getSavedGanMac({ name: 'GANi4-1234' }, storage)).toBe(
      '12:34:56:78:9A:BC',
    );

    clearSavedGanMac(device, storage);
    expect(getSavedGanMac({ id: 'ble-dev-1' }, storage)).toBeNull();
    expect(getSavedGanMac({ name: 'GANi4-1234' }, storage)).toBeNull();
  });

  it('prompts for MAC on fallback, serializes BLE GATT writes, and timestamps events monotonically', async () => {
    const storage = new MemoryStorage();
    const subscribers = new Set<(event: GanCubeEvent) => void>();
    const emit = (event: GanCubeEvent): void => {
      for (const listener of [...subscribers]) listener(event);
    };
    const events$: GanConnectionLike['events$'] = {
      subscribe(next: (value: GanCubeEvent) => void) {
        subscribers.add(next);
        return {
          unsubscribe() {
            subscribers.delete(next);
          },
        };
      },
    };
    const sentCommands: string[] = [];
    let inFlightWrites = 0;
    let maxConcurrentWrites = 0;
    let nowMs = 100.5;
    let promptCalls = 0;

    const fakeDevice = { id: 'dev-gan-i4', name: 'GANi4_9F2A' };

    const connectImpl = async (
      provider?: GanMacProvider,
    ): Promise<GanConnectionLike> => {
      const initial = await provider?.(fakeDevice, false);
      expect(initial).toBeNull();
      const fallback = await provider?.(fakeDevice, true);
      expect(fallback).toBe('AA:11:BB:22:CC:33');

      return {
        deviceName: 'GANi4_9F2A',
        deviceMAC: fallback ?? '00:00:00:00:00:00',
        events$,
        async sendCubeCommand(command: GanCubeCommand): Promise<void> {
          inFlightWrites += 1;
          maxConcurrentWrites = Math.max(maxConcurrentWrites, inFlightWrites);
          await new Promise((r) => setTimeout(r, 5));
          sentCommands.push(command.type);
          inFlightWrites -= 1;
        },
        async disconnect(): Promise<void> {
          emit({ timestamp: 200, type: 'DISCONNECT' });
        },
      };
    };

    const received: GanAdapterEvent[] = [];
    const stages: string[] = [];
    const res = await connectGanSmartCube({
      clock: { now: () => nowMs },
      storage,
      connectImpl,
      onStage: (stage, dev) =>
        stages.push(dev?.name ? `${stage}:${dev.name}` : stage),
      onEvent: (ev) => received.push(ev),
      requestMacAddress: async (hint) => {
        promptCalls += 1;
        expect(hint.name).toBe('GANi4_9F2A');
        return 'aa-11-bb-22-cc-33';
      },
    });

    expect(res.ok).toBe(true);
    expect(stages).toEqual(['selecting', 'pairing:GANi4_9F2A']);
    expect(promptCalls).toBe(1);
    // Manual MAC is NOT cached before a valid decrypted packet confirms the key
    expect(getSavedGanMac({ id: 'dev-gan-i4' }, storage)).toBeNull();

    // Wait for queued REQUEST_HARDWARE and REQUEST_BATTERY commands to drain
    await new Promise((r) => setTimeout(r, 25));
    expect(maxConcurrentWrites).toBe(1);
    expect(sentCommands).toEqual([
      'REQUEST_FACELETS',
      'REQUEST_HARDWARE',
      'REQUEST_BATTERY',
    ]);

    nowMs = 432.75;
    emit({
      type: 'MOVE',
      timestamp: 432,
      serial: 1,
      face: 1,
      direction: 0,
      move: 'R',
      localTimestamp: 432,
      cubeTimestamp: 1050,
    });
    // First valid packet confirms decryption and persists MAC to storage
    expect(getSavedGanMac({ id: 'dev-gan-i4' }, storage)).toBe(
      'AA:11:BB:22:CC:33',
    );
    expect(received[0]).toEqual({
      type: 'MOVE',
      move: 'R',
      serial: 1,
      cubeTimestamp: 1050,
      receivedAtMs: 432.75,
    });

    nowMs = 650.5;
    emit({
      type: 'GYRO',
      timestamp: 650,
      quaternion: { x: 0, y: 0.7071, z: 0, w: 0.7071 },
    });
    expect(received[1]).toEqual({
      type: 'GYRO',
      quaternion: { x: 0, y: 0.7071, z: 0, w: 0.7071 },
      receivedAtMs: 650.5,
    });

    if (res.ok) {
      nowMs = 900.25;
      await res.handle.disconnect();
    }
    expect(received.at(-1)).toEqual({
      type: 'DISCONNECT',
      receivedAtMs: 900.25,
    });
  });
});

describe('Gyroscope quaternion coordinate mapping, home tare, and slerp', () => {
  it('maps GAN (+X Red, +Y Blue, +Z White) into Three.js (+X Red, +Y White, +Z Green)', () => {
    const s = Math.SQRT1_2;
    // +90° yaw around GAN +Z (White) maps to +90° around scene +Y (White)
    const yawScene = ganGyroToSceneQuaternion({ x: 0, y: 0, z: s, w: s });
    expect(yawScene.x).toBeCloseTo(0, 5);
    expect(yawScene.y).toBeCloseTo(s, 5);
    expect(yawScene.z).toBeCloseTo(0, 5);
    expect(yawScene.w).toBeCloseTo(s, 5);

    // +90° roll around GAN +Y (Blue/Back) maps to -90° around scene +Z (Green/Front)
    const rollScene = ganGyroToSceneQuaternion({ x: 0, y: s, z: 0, w: s });
    expect(rollScene.x).toBeCloseTo(0, 5);
    expect(rollScene.y).toBeCloseTo(0, 5);
    expect(rollScene.z).toBeCloseTo(-s, 5);
    expect(rollScene.w).toBeCloseTo(s, 5);
  });

  it('tares home orientation to identity and slerps shortest antipodal path', () => {
    const home = ganGyroToSceneQuaternion({ x: 0.3, y: -0.4, z: 0.5, w: 0.7 });
    const atHome = relativeGyroQuaternion(home, home);
    expect(quaternionDelta(atHome, IDENTITY_QUATERNION)).toBeLessThan(1e-9);

    // Antipodal representation (-q represents the exact same 3D orientation as +q)
    const negIdentity = { x: -0, y: -0, z: -0, w: -1 };
    expect(quaternionDelta(IDENTITY_QUATERNION, negIdentity)).toBeLessThan(
      1e-9,
    );
    const mid = slerpQuaternion(IDENTITY_QUATERNION, negIdentity, 0.5);
    expect(quaternionDelta(mid, IDENTITY_QUATERNION)).toBeLessThan(1e-9);
  });
});

describe('Backup & CSV schema compatibility for SMART_CUBE solves', () => {
  it('validates SMART_CUBE solves in JSON v1 and round-trips through CSV', async () => {
    const session: Session = {
      id: '11111111-1111-4111-8111-111111111111',
      name: 'GAN i4 Practice',
      puzzleType: '333',
      createdAt: '2026-12-26T01:00:00.000Z',
      updatedAt: '2026-12-26T01:05:00.000Z',
      archivedAt: null,
      revision: 2,
    };
    const solve: Solve = {
      id: '22222222-2222-4222-8222-222222222222',
      sessionId: session.id,
      puzzleType: '333',
      scramble: applyFaceMove(SOLVED_FACELETS, 'R') ? "R U R' U'" : '',
      generator: 'cubing@0.54.5',
      orientation: 'U_WHITE_F_GREEN',
      durationMs: 11234.5,
      penalty: 'NONE',
      penaltyReason: 'NONE',
      inspectionMs: 8420,
      source: 'SMART_CUBE',
      clockSource: 'DISPATCH',
      interrupted: false,
      comment: 'GAN i4 solve',
      createdAt: '2026-12-26T01:05:00.000Z',
      solvedAt: '2026-12-26T01:05:00.000Z',
      updatedAt: '2026-12-26T01:05:00.000Z',
      deletedAt: null,
      revision: 1,
    };

    const validated = validate({
      format: 'cubision-backup',
      schemaVersion: 1,
      appVersion: '0.1.0',
      exportedAt: '2026-12-26T01:10:00.000Z',
      scope: 'selected',
      counts: { sessions: 1, solves: 1 },
      sessions: [session],
      solves: [solve],
      settings: null,
    });
    expect(validated.solves[0]?.source).toBe('SMART_CUBE');

    // SMART_CUBE without scramble must be rejected
    expect(() =>
      validate({
        format: 'cubision-backup',
        schemaVersion: 1,
        appVersion: '0.1.0',
        exportedAt: '2026-12-26T01:10:00.000Z',
        scope: 'selected',
        counts: { sessions: 1, solves: 1 },
        sessions: [session],
        solves: [{ ...solve, scramble: '' }],
        settings: null,
      }),
    ).toThrow();

    // CSV export -> import round-trip preserves SMART_CUBE source & DISPATCH clockSource
    const csvText = await csvFile({
      sessions: [session],
      solves: [solve],
      settings: null,
    }).text();
    const parsedCsv = csvBackup(csvText);
    expect(parsedCsv.backup.solves[0]?.source).toBe('SMART_CUBE');
    expect(parsedCsv.backup.solves[0]?.clockSource).toBe('DISPATCH');
  });
});
