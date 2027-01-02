import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  GanAdapterEvent,
  GanSmartCubeHandle,
} from '../../src/adapters/bluetooth/gan-cube';
import type { TimerSnapshot } from '../../src/core/timer/timer-engine';
import {
  applyAlgToFacelets,
  SOLVED_FACELETS,
} from '../../src/core/cube/smart-cube';
import type { Reconstruction } from '../../src/core/cube/reconstruction';

let emit: (event: GanAdapterEvent) => void = () => {};
vi.mock('../../src/adapters/bluetooth/gan-cube', () => ({
  isWebBluetoothSupported: () => true,
  preloadGanBluetooth: () => Promise.resolve(),
  clearSavedGanMac: () => {},
  normalizeMacAddress: (v: string) => v,
  connectGanSmartCube: (options: { onEvent: typeof emit }) => {
    emit = options.onEvent;
    const handle: GanSmartCubeHandle = {
      deviceId: 'dev',
      deviceName: 'GAN',
      deviceMac: '',
      disconnect: () => Promise.resolve(),
      requestFacelets: () => Promise.resolve(),
      requestBattery: () => Promise.resolve(),
      resetSolvedState: () => Promise.resolve(),
    };
    return Promise.resolve({ ok: true, handle });
  },
}));

const { SmartCubeController } =
  await import('../../src/features/cube/smart-cube.svelte');

const SCRAMBLE = "R U F'";
const IDLE: TimerSnapshot = {
  state: 'IDLE',
  durationMs: 0,
  interrupted: false,
  clockInvalid: false,
  needsReview: false,
  result: null,
};

function setup(mode: 'off' | 'moves' | 'gyro') {
  let snapshot = IDLE;
  let startedAt = 0;
  const saved: (Reconstruction | undefined)[] = [];
  const cube = new SmartCubeController({
    getTimerSnapshot: () => snapshot,
    isTimerReady: () => true,
    isInspectionEnabled: () => false,
    onSmartInspect: () => {},
    onSmartStart: (at) => {
      startedAt = at;
      snapshot = { ...IDLE, state: 'RUNNING' };
    },
    onSmartStop: (at) => {
      snapshot = {
        ...IDLE,
        state: 'STOPPED',
        durationMs: at - startedAt,
        result: {
          id: 'solve-1',
          durationMs: at - startedAt,
          source: 'SMART_CUBE',
          clockSource: 'DISPATCH',
          interrupted: false,
        },
      };
      // Mirrors App.keepResult: claimed synchronously inside the stop.
      saved.push(
        cube.takeReconstruction('solve-1', '2026-12-30T10:00:00.000Z'),
      );
    },
    onSmartInterrupt: () => {},
    getReconstructionMode: () => mode,
  });
  return { cube, saved };
}

async function connect(cube: InstanceType<typeof SmartCubeController>) {
  await cube.connect();
  cube.setScramble(SCRAMBLE);
  emit({
    type: 'FACELETS',
    facelets: applyAlgToFacelets(SOLVED_FACELETS, SCRAMBLE),
    serial: 0,
    receivedAtMs: 0,
  });
  expect(cube.scrambleState.phase).toBe('READY');
}
function move(m: string, at: number) {
  emit({
    type: 'MOVE',
    move: m,
    serial: at,
    cubeTimestamp: null,
    receivedAtMs: at,
  });
}

describe('SmartCubeController reconstruction', () => {
  beforeEach(() => {
    emit = () => {};
  });

  it('records moves and gyro for a clean smart solve', async () => {
    const { cube, saved } = setup('gyro');
    await connect(cube);
    emit({
      type: 'GYRO',
      quaternion: { x: 0, y: 0, z: 0, w: 1 },
      receivedAtMs: 50,
    });
    move('F', 1000);
    emit({
      type: 'GYRO',
      quaternion: { x: 0.2, y: 0, z: 0, w: 0.98 },
      receivedAtMs: 1100,
    });
    move("U'", 1200);
    move("R'", 1400);
    expect(saved).toHaveLength(1);
    const r = saved[0]!;
    expect(r.moves).toEqual(['F', "U'", "R'"]);
    expect(r.moveTimesMs).toEqual([0, 200, 400]);
    expect(r.gyroStatus).toBe('RECORDED');
    expect(r.gyro?.timesMs).toEqual([0, 100]);
    expect(cube.lastReconstruction).toMatchObject({ kind: 'ready', moves: 3 });
  });

  it('saves without gyro and reports it when the cube has no gyro', async () => {
    const { cube, saved } = setup('gyro');
    await connect(cube);
    move('F', 10);
    move("U'", 20);
    move("R'", 30);
    expect(saved[0]?.gyroStatus).toBe('UNSUPPORTED');
    expect(saved[0]?.gyro).toBeNull();
    expect(cube.lastReconstruction).toMatchObject({
      kind: 'ready',
      gyroStatus: 'UNSUPPORTED',
    });
  });

  it('reports a resync during the solve and saves nothing', async () => {
    const { cube, saved } = setup('moves');
    await connect(cube);
    move('F', 10);
    emit({
      type: 'FACELETS',
      facelets: applyAlgToFacelets(SOLVED_FACELETS, 'R'),
      serial: 1,
      receivedAtMs: 15,
    });
    move("R'", 30);
    expect(saved).toEqual([undefined]);
    expect(cube.lastReconstruction).toEqual({
      kind: 'failed',
      reason: 'RESYNC',
    });
  });

  it('records nothing when reconstructions are turned off', async () => {
    const { cube, saved } = setup('off');
    await connect(cube);
    move('F', 10);
    move("U'", 20);
    move("R'", 30);
    expect(saved).toEqual([undefined]);
    expect(cube.lastReconstruction).toBeNull();
  });

  it('cancels recording on gyro packets once timer is no longer running', async () => {
    let snapshot = IDLE;
    const cube = new SmartCubeController({
      getTimerSnapshot: () => snapshot,
      isTimerReady: () => true,
      isInspectionEnabled: () => false,
      onSmartInspect: () => {},
      onSmartStart: () => {
        snapshot = { ...IDLE, state: 'RUNNING' };
      },
      onSmartStop: () => {},
      onSmartInterrupt: () => {},
      getReconstructionMode: () => 'gyro',
    });
    await connect(cube);
    move('F', 100);
    // Simulate manual stop or Escape reset outside finishSmartSolve.
    snapshot = IDLE;
    emit({
      type: 'GYRO',
      quaternion: { x: 0.1, y: 0.2, z: 0, w: 0.97 },
      receivedAtMs: 200,
    });
    expect(
      cube.takeReconstruction('solve-aborted', '2026-12-30T10:00:00.000Z'),
    ).toBeUndefined();
  });

  it('forwards fixed-colour post-solve cube control moves regardless of gyro', async () => {
    let snapshot: TimerSnapshot = IDLE;
    const received: string[] = [];
    const cube = new SmartCubeController({
      getTimerSnapshot: () => snapshot,
      isTimerReady: () => true,
      isInspectionEnabled: () => false,
      onSmartInspect: () => {},
      onSmartStart: () => {
        snapshot = { ...IDLE, state: 'RUNNING' };
      },
      onSmartStop: () => {
        snapshot = { ...IDLE, state: 'STOPPED' };
      },
      onPostSolveMove: (m) => {
        received.push(m);
        return true;
      },
      onSmartInterrupt: () => {},
      getReconstructionMode: () => 'off',
    });
    await connect(cube);
    emit({
      type: 'GYRO',
      quaternion: { x: 0, y: 0, z: 0, w: 1 },
      receivedAtMs: 10,
    });
    emit({
      type: 'GYRO',
      quaternion: { x: 0, y: 1, z: 0, w: 0 },
      receivedAtMs: 20,
    });
    snapshot = { ...IDLE, state: 'STOPPED' };
    move('U', 1000);
    move("U'", 1150);
    expect(received).toEqual(['U', "U'"]);
  });
});
