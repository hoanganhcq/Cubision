import { expect, it, vi } from 'vitest';
import type { GanCubeEvent } from 'gan-web-bluetooth';
import {
  connectGanSmartCube,
  type ConnectGanOptions,
} from '../../src/adapters/bluetooth/gan-cube';
import { CubeSlot } from '../../src/features/cube/cube-slot.svelte';
import { SOLVED_FACELETS, applyFaceMove } from '../../src/core/cube/smart-cube';

function fixture() {
  const ids = new Set<string>();
  let selected = 'A';
  const streams: Array<(event: GanCubeEvent) => void> = [];
  const callbacks: ConnectGanOptions['onEvent'][] = [];
  const unsubscribe = vi.fn(),
    disconnect = vi.fn(async () => {}),
    open = vi.fn();
  let now = 0;
  const connect = (options: ConnectGanOptions) =>
    connectGanSmartCube({
      ...options,
      storage: null,
      clock: { now: () => ++now },
      connectImpl: async (provider) => {
        callbacks.push(options.onEvent);
        if (selected === 'cancel')
          throw new DOMException('cancel', 'NotFoundError');
        await provider?.({ id: selected, name: 'GAN' });
        open();
        if (selected === 'fail') throw Error('failed');
        return {
          deviceName: 'GAN',
          deviceMAC: 'AA:BB:CC:DD:EE:FF',
          disconnect,
          async sendCubeCommand() {},
          events$: {
            subscribe(next) {
              streams.push(next);
              return { unsubscribe };
            },
          },
        };
      },
    });
  return {
    a: new CubeSlot(ids, connect),
    b: new CubeSlot(ids, connect),
    ids,
    streams,
    callbacks,
    unsubscribe,
    disconnect,
    open,
    select: (id: string) => (selected = id),
  };
}
function move(serial: number, token: string): GanCubeEvent {
  return {
    type: 'MOVE',
    serial,
    move: token,
    face: token === 'R' ? 1 : 0,
    direction: 0,
    timestamp: serial,
    localTimestamp: serial,
    cubeTimestamp: serial * 10,
  };
}
it('validates equivalent turns and restores only the synced player from physical state', async () => {
  const { a, b, callbacks, streams, select } = fixture();
  for (const cube of [a, b]) cube.setScramble('R2');
  await a.connect();
  select('B');
  await b.connect();
  const sync = {
    type: 'FACELETS',
    serial: 0,
    facelets: SOLVED_FACELETS,
    receivedAtMs: 0,
  } as const;
  callbacks[0]!(sync);
  callbacks[1]!(sync);
  streams[0]!(move(1, 'R'));
  expect(a.progress?.halfTurnPending).toBe(true);
  streams[0]!(move(2, 'R'));
  expect(a.ready).toBe(true);
  expect(b.ready).toBe(false);
  streams[1]!(move(1, "R'"));
  streams[1]!(move(2, "R'"));
  expect(b.ready).toBe(true);
  const target = { ...sync, facelets: applyFaceMove(SOLVED_FACELETS, 'R2') };
  a.resync();
  expect(a.ready).toBe(false);
  expect(b.ready).toBe(true);
  callbacks[0]!(target);
  expect(a.ready).toBe(true);
  await a.disconnect();
  expect(a.ready).toBe(false);
  select('A');
  await a.connect();
  callbacks[0]!(target);
  expect(a.ready).toBe(false);
  callbacks[2]!(target);
  expect(a.ready).toBe(true);
  for (const cube of [a, b]) {
    cube.setScramble('F U');
    expect(cube.facelets).toBe(target.facelets);
    expect(cube.progress?.completedMoves).toBe(0);
    expect(cube.ready).toBe(false);
    await cube.disconnect();
  }
});
it('keeps every interleaved move and both clocks, and cleans up both connections', async () => {
  const { a, b, select, streams, ids, disconnect, unsubscribe } = fixture();
  await a.connect();
  select('B');
  await b.connect();
  const draw = vi.fn();
  const stop = a.subscribeLiveCube(draw);
  for (let i = 1; i <= 1000; i++) {
    streams[0]!(move(i, 'R'));
    streams[1]!(move(i, 'U'));
  }
  expect(a.count).toBe(1000);
  expect(b.count).toBe(1000);
  expect(
    a.history.every(
      (e, i) =>
        e.move === 'R' &&
        e.receivedAtMs === 2 * i + 1 &&
        e.cubeTimestamp === 10 * (i + 1),
    ),
  ).toBe(true);
  expect(
    b.history.every(
      (e, i) =>
        e.move === 'U' && e.receivedAtMs === 2 * i + 2 && e.serial === i + 1,
    ),
  ).toBe(true);
  stop();
  a.clearHistory();
  expect(a.count).toBe(0);
  expect(b.count).toBe(1000);
  await Promise.all([a.disconnect(), b.disconnect()]);
  expect(draw).toHaveBeenCalledTimes(1001);
  expect(ids.size).toBe(0);
  expect(disconnect).toHaveBeenCalledTimes(2);
  expect(unsubscribe).toHaveBeenCalledTimes(2);
});
it('rejects duplicates before GATT, tolerates chooser cancellation and failure', async () => {
  const { a, b, open, select, disconnect, ids } = fixture();
  await Promise.all([a.connect(), b.connect()]);
  expect(open).toHaveBeenCalledTimes(1);
  expect(b.error).toMatch(/other player/);
  select('cancel');
  await b.connect();
  expect(b.error).toBeNull();
  select('fail');
  await b.connect();
  expect(b.error).toBeTruthy();
  expect([...ids]).toEqual(['A']);
  expect(a.status).toBe('Connected');
  expect(disconnect).not.toHaveBeenCalled();
  await a.disconnect();
});
it('drops stale events after loss and independent reconnects', async () => {
  const { a, b, select, streams, unsubscribe } = fixture();
  await a.connect();
  select('B');
  await b.connect();
  streams[0]!({ type: 'DISCONNECT', timestamp: 1 });
  expect(a.error).toMatch(/lost/);
  select('A');
  await a.connect();
  await b.disconnect();
  select('B');
  await b.connect();
  streams[0]!(move(1, 'U'));
  streams[1]!(move(1, 'R'));
  streams[2]!(move(2, 'R'));
  streams[3]!(move(2, 'U'));
  expect(a.history.map((e) => e.move)).toEqual(['R']);
  expect(b.history.map((e) => e.move)).toEqual(['U']);
  await a.disconnect();
  await b.disconnect();
  expect(unsubscribe).toHaveBeenCalledTimes(4);
});

it('isolates facelets, battery, gyro and resync without modifying history', async () => {
  const { a, b, select, callbacks } = fixture();
  await a.connect();
  select('B');
  await b.connect();
  const frame = vi.fn(() => 1);
  vi.stubGlobal('requestAnimationFrame', frame);
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  try {
    const left = callbacks[0]!,
      right = callbacks[1]!;
    const sync = {
      type: 'FACELETS',
      serial: 0,
      facelets: SOLVED_FACELETS,
      receivedAtMs: 0,
    } as const;
    left(sync);
    right(sync);
    left({ type: 'BATTERY', level: 81, receivedAtMs: 1 });
    right({ type: 'BATTERY', level: 45, receivedAtMs: 2 });
    expect([a.battery, b.battery]).toEqual([81, 45]);
    const sensor = vi.fn(),
      other = vi.fn();
    a.subscribeGyro(sensor);
    b.subscribeGyro(other);
    for (let i = 0; i < 100; i++)
      left({
        type: 'GYRO',
        receivedAtMs: i + 3,
        quaternion: { x: 0, y: i / 100, z: 0, w: 1 },
      });
    expect(frame).toHaveBeenCalledTimes(1);
    expect(sensor).toHaveBeenCalledTimes(101);
    expect(other).toHaveBeenCalledTimes(1);
    left({
      type: 'MOVE',
      serial: 1,
      receivedAtMs: 103,
      cubeTimestamp: null,
      move: 'R',
    });
    expect(a.facelets).toBe(applyFaceMove(SOLVED_FACELETS, 'R'));
    expect(b.facelets).toBe(SOLVED_FACELETS);
    a.resync();
    expect(a.syncing).toBe(true);
    expect(b.syncing).toBe(false);
    left({ ...sync, serial: 2, receivedAtMs: 104 });
    expect(a.syncing).toBe(false);
    expect(a.facelets).toBe(SOLVED_FACELETS);
    expect(a.count).toBe(1);
  } finally {
    await Promise.all([a.disconnect(), b.disconnect()]);
    vi.unstubAllGlobals();
  }
});

it('ignores a late chooser result after leaving the page', async () => {
  const ids = new Set<string>();
  let resume!: () => void;
  const choice = new Promise<void>((resolve) => {
    resume = resolve;
  });
  const slot = new CubeSlot(ids, (options) =>
    connectGanSmartCube({
      ...options,
      connectImpl: async (provider) => {
        await choice;
        await provider?.({ id: 'late' });
        throw Error('unexpected GATT');
      },
    }),
  );
  const pending = slot.connect();
  await slot.disconnect();
  resume();
  await pending;
  expect(ids.size).toBe(0);
  expect(slot.status).toBe('Disconnected');
  expect(slot.error).toBeNull();
});
