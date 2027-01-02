import { describe, expect, it } from 'vitest';
import { createAes128 } from '../../src/adapters/bluetooth/aes128';
import {
  BT_TIMER_SERVICE_UUID,
  BT_TIMER_STATE_CHAR_UUID,
  BT_TIMER_TIME_CHAR_UUID,
  QIYI_TIMER_READ_CHAR_UUID,
  QIYI_TIMER_SERVICE_UUID,
  QIYI_TIMER_WRITE_CHAR_UUID,
  QiyiFrameAssembler,
  buildQiyiHelloPackets,
  connectBluetoothTimer,
  crc16CcittFalse,
  deriveQiyiDefaultMac,
  encodeQiyiTimerMessage,
  parseBluetoothTimerPacket,
  type BtTimerAdapterEvent,
  type BtTimerCharacteristicLike,
  type BtTimerDeviceLike,
} from '../../src/adapters/bluetooth/bt-timer';
import { TimerEngine } from '../../src/core/timer/timer-engine';
import { BluetoothTimerController } from '../../src/features/timer/bt-timer.svelte';
import { csvBackup, CSV_ENCODING } from '../../src/data/backup/csv';
import { validate } from '../../src/data/backup/schema';

function buildGanQiyiPacket(
  stateByte: number,
  time?: { min: number; sec: number; msec: number },
): DataView {
  const bytes = time ? new Uint8Array(10) : new Uint8Array(6);
  bytes[0] = 0xfe;
  bytes[1] = bytes.length;
  bytes[2] = 0x00;
  bytes[3] = stateByte;
  if (time) {
    bytes[4] = time.min;
    bytes[5] = time.sec;
    bytes[6] = time.msec & 0xff;
    bytes[7] = (time.msec >> 8) & 0xff;
  }
  const crc = crc16CcittFalse(bytes.subarray(2, bytes.length - 2));
  bytes[bytes.length - 2] = crc & 0xff;
  bytes[bytes.length - 1] = (crc >> 8) & 0xff;
  return new DataView(bytes.buffer);
}

describe('Bluetooth Timer packet parser', () => {
  it('parses valid GAN / QiYi state packets and hardware STOPPED time', () => {
    expect(parseBluetoothTimerPacket(buildGanQiyiPacket(6))).toEqual({
      state: 'HANDS_ON',
      durationMs: null,
    });
    expect(parseBluetoothTimerPacket(buildGanQiyiPacket(1))).toEqual({
      state: 'GET_SET',
      durationMs: null,
    });
    expect(parseBluetoothTimerPacket(buildGanQiyiPacket(3))).toEqual({
      state: 'RUNNING',
      durationMs: null,
    });
    expect(
      parseBluetoothTimerPacket(
        buildGanQiyiPacket(4, { min: 1, sec: 12, msec: 345 }),
      ),
    ).toEqual({
      state: 'STOPPED',
      durationMs: 72_345,
    });
  });

  it('rejects bad magic or corrupted CRC without throwing', () => {
    const valid = buildGanQiyiPacket(3);
    const corrupted = new Uint8Array(valid.buffer.slice(0));
    corrupted[corrupted.length - 1]! ^= 0xff;
    expect(
      parseBluetoothTimerPacket(new DataView(corrupted.buffer)),
    ).toBeNull();

    const wrongMagic = new Uint8Array(valid.buffer.slice(0));
    wrongMagic[0] = 0xaa;
    expect(
      parseBluetoothTimerPacket(new DataView(wrongMagic.buffer)),
    ).toBeNull();
  });

  it('returns null durationMs when STOPPED time fields are out of range', () => {
    const invalidSec = buildGanQiyiPacket(4, { min: 0, sec: 61, msec: 100 });
    expect(parseBluetoothTimerPacket(invalidSec)).toEqual({
      state: 'STOPPED',
      durationMs: null,
    });
  });
});

describe('connectBluetoothTimer adapter', () => {
  function createMockDevice(name = 'QY-Timer-V2') {
    const stateListeners = new Set<(ev: Event) => void>();
    const disconnectListeners = new Set<(ev: Event) => void>();
    let connected = false;
    let notificationsActive = false;

    const stateChar: BtTimerCharacteristicLike & { value?: DataView } = {
      value: undefined,
      addEventListener(_type, listener) {
        stateListeners.add(listener);
      },
      removeEventListener(_type, listener) {
        stateListeners.delete(listener);
      },
      async startNotifications() {
        notificationsActive = true;
      },
      async stopNotifications() {
        notificationsActive = false;
      },
      async readValue() {
        return new DataView(new ArrayBuffer(0));
      },
    };

    const timeBytes = new Uint8Array(16);
    const timeView = new DataView(timeBytes.buffer);
    // display: 0:09.876, prev1: 0:10.001, prev2: 0:11.200, prev3: 0:12.500
    const entries = [
      [0, 9, 876],
      [0, 10, 1],
      [0, 11, 200],
      [0, 12, 500],
    ] as const;
    entries.forEach(([m, s, ms], idx) => {
      timeView.setUint8(idx * 4, m);
      timeView.setUint8(idx * 4 + 1, s);
      timeView.setUint16(idx * 4 + 2, ms, true);
    });

    const timeChar: BtTimerCharacteristicLike = {
      addEventListener() {},
      removeEventListener() {},
      async startNotifications() {},
      async stopNotifications() {},
      async readValue() {
        return timeView;
      },
    };

    const gatt = {
      get connected() {
        return connected;
      },
      async connect() {
        connected = true;
        return gatt;
      },
      disconnect() {
        connected = false;
      },
      async getPrimaryService(uuid: string) {
        if (uuid !== BT_TIMER_SERVICE_UUID)
          throw new Error('service not found');
        return {
          async getCharacteristic(charUuid: string) {
            if (charUuid === BT_TIMER_STATE_CHAR_UUID) return stateChar;
            if (charUuid === BT_TIMER_TIME_CHAR_UUID) return timeChar;
            throw new Error('characteristic not found');
          },
        };
      },
    };

    const device: BtTimerDeviceLike = {
      id: 'qiyi-1',
      name,
      gatt,
      addEventListener(_type, listener) {
        disconnectListeners.add(listener);
      },
      removeEventListener(_type, listener) {
        disconnectListeners.delete(listener);
      },
    };

    return {
      device,
      emitPacket(data: DataView) {
        stateChar.value = data;
        const evt = { target: stateChar } as unknown as Event;
        for (const fn of stateListeners) fn(evt);
      },
      emitGattDisconnect() {
        connected = false;
        const evt = {} as Event;
        for (const fn of disconnectListeners) fn(evt);
      },
      isNotificationsActive: () => notificationsActive,
    };
  }

  it('streams states, survives malformed packets, reads recorded times and cleans up', async () => {
    const mock = createMockDevice('GAN-Timer');
    const events: BtTimerAdapterEvent[] = [];
    let now = 1000;

    const result = await connectBluetoothTimer({
      clock: { now: () => (now += 10) },
      onEvent: (ev) => events.push(ev),
      requestDeviceImpl: async () => mock.device,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.handle.deviceName).toBe('GAN-Timer');
    expect(mock.isNotificationsActive()).toBe(true);

    mock.emitPacket(buildGanQiyiPacket(6));
    mock.emitPacket(new DataView(new Uint8Array([0x01, 0x02, 0x03]).buffer));
    mock.emitPacket(buildGanQiyiPacket(1));
    mock.emitPacket(buildGanQiyiPacket(3));
    mock.emitPacket(buildGanQiyiPacket(4, { min: 0, sec: 9, msec: 876 }));

    expect(events.map((e) => e.type)).toEqual([
      'STATE',
      'UNKNOWN_PACKET',
      'STATE',
      'STATE',
      'STOPPED',
    ]);
    expect(events[1]).toMatchObject({
      type: 'UNKNOWN_PACKET',
      hex: '01 02 03',
    });
    expect(events[4]).toMatchObject({
      type: 'STOPPED',
      durationMs: 9876,
    });

    const recorded = await result.handle.getRecordedTimes();
    expect(recorded).toEqual({
      displayMs: 9876,
      previousMs: [10_001, 11_200, 12_500],
    });

    mock.emitGattDisconnect();
    expect(events.at(-1)?.type).toBe('DISCONNECT');
    expect(mock.isNotificationsActive()).toBe(false);
  });

  it('classifies user cancellation as CANCELLED', async () => {
    const result = await connectBluetoothTimer({
      onEvent: () => {},
      requestDeviceImpl: async () => {
        throw new DOMException('User cancelled', 'NotFoundError');
      },
    });
    expect(result).toMatchObject({ ok: false, code: 'CANCELLED' });
  });

  it('classifies missing GATT service as UNSUPPORTED_DEVICE instead of CANCELLED', async () => {
    const device: BtTimerDeviceLike = {
      id: 'unknown-1',
      name: 'QY-Timer-V2-ECB2',
      gatt: {
        connected: false,
        async connect() {
          return this;
        },
        disconnect() {},
        async getPrimaryService() {
          throw new DOMException('No Services matching UUID', 'NotFoundError');
        },
      },
      addEventListener() {},
      removeEventListener() {},
    };
    const result = await connectBluetoothTimer({
      onEvent: () => {},
      requestDeviceImpl: async () => device,
    });
    expect(result).toMatchObject({ ok: false, code: 'UNSUPPORTED_DEVICE' });
  });
});

describe('AES-128 & QiYi Smart Timer V2 protocol', () => {
  it('matches NIST FIPS-197 Appendix B test vector for AES-128 encrypt/decrypt', () => {
    const key = new Uint8Array([
      0x2b, 0x7e, 0x15, 0x16, 0x28, 0xae, 0xd2, 0xa6, 0xab, 0xf7, 0x15, 0x88,
      0x09, 0xcf, 0x4f, 0x3c,
    ]);
    const plain = new Uint8Array([
      0x32, 0x43, 0xf6, 0xa8, 0x88, 0x5a, 0x30, 0x8d, 0x31, 0x31, 0x98, 0xa2,
      0xe0, 0x37, 0x07, 0x34,
    ]);
    const expected = new Uint8Array([
      0x39, 0x25, 0x84, 0x1d, 0x02, 0xdc, 0x09, 0xfb, 0xdc, 0x11, 0x85, 0x97,
      0x19, 0x6a, 0x0b, 0x32,
    ]);
    const aes = createAes128(key);
    const cipher = aes.encryptBlock(plain);
    expect([...cipher]).toEqual([...expected]);
    expect([...aes.decryptBlock(cipher)]).toEqual([...plain]);
  });

  it('derives default MAC and encodes QY-Timer-V2 hello header with reversed MAC', () => {
    expect(deriveQiyiDefaultMac('QY-Timer-V2-ECB2')).toBe('CC:A1:00:00:EC:B2');
    const packets = buildQiyiHelloPackets(
      'QY-Timer-V2-ECB2',
      'CC:A1:00:00:EC:B2',
    );
    expect(packets.length).toBe(2);

    const assembler = new QiyiFrameAssembler();
    const r0 = assembler.push(
      new DataView(
        packets[0]!.buffer,
        packets[0]!.byteOffset,
        packets[0]!.byteLength,
      ),
    );
    expect(r0.status).toBe('pending');
    const r1 = assembler.push(
      new DataView(
        packets[1]!.buffer,
        packets[1]!.byteOffset,
        packets[1]!.byteLength,
      ),
    );
    expect(r1.status).toBe('message');
    if (r1.status !== 'message') return;
    expect(r1.message.cmd).toBe(1);
    expect([...r1.message.body]).toEqual([
      0, 0, 0, 0, 0, 36, 5, 0, 4, 77, 20, 0xb2, 0xec, 0x00, 0x00, 0xa1, 0xcc,
    ]);
  });

  it('connects to QY-Timer-V2 over FD50, sends hello, decodes status & record time, and sends ACK', async () => {
    const readListeners = new Set<(ev: Event) => void>();
    const writtenPackets: Uint8Array[] = [];
    let connected = false;

    const readChar: BtTimerCharacteristicLike & { value?: DataView } = {
      value: undefined,
      addEventListener(_t, fn) {
        readListeners.add(fn);
      },
      removeEventListener(_t, fn) {
        readListeners.delete(fn);
      },
      async startNotifications() {},
      async stopNotifications() {},
      async readValue() {
        return new DataView(new ArrayBuffer(0));
      },
    };

    const writeChar: BtTimerCharacteristicLike = {
      addEventListener() {},
      removeEventListener() {},
      async startNotifications() {},
      async stopNotifications() {},
      async readValue() {
        return new DataView(new ArrayBuffer(0));
      },
      async writeValueWithResponse(buf) {
        const view =
          buf instanceof ArrayBuffer
            ? new Uint8Array(buf)
            : new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
        writtenPackets.push(new Uint8Array(view));
      },
    };

    const gatt = {
      get connected() {
        return connected;
      },
      async connect() {
        connected = true;
        return gatt;
      },
      disconnect() {
        connected = false;
      },
      async getPrimaryService(uuid: string) {
        if (uuid !== QIYI_TIMER_SERVICE_UUID) {
          throw new DOMException('No service', 'NotFoundError');
        }
        return {
          async getCharacteristic(charUuid: string) {
            if (charUuid === QIYI_TIMER_READ_CHAR_UUID) return readChar;
            if (charUuid === QIYI_TIMER_WRITE_CHAR_UUID) return writeChar;
            throw new DOMException('No char', 'NotFoundError');
          },
        };
      },
    };

    const device: BtTimerDeviceLike = {
      id: 'qiyi-v2-ecb2',
      name: 'QY-Timer-V2-ECB2',
      gatt,
      addEventListener() {},
      removeEventListener() {},
    };

    const events: BtTimerAdapterEvent[] = [];
    let now = 1000;
    const res = await connectBluetoothTimer({
      clock: { now: () => (now += 10) },
      onEvent: (e) => events.push(e),
      storage: null,
      handshakeFallbackMs: 0,
      requestMacAddress: async () => 'CC:A1:12:34:EC:B2',
      requestDeviceImpl: async () => device,
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.handle.protocol).toBe('qiyi');
    expect(res.handle.deviceMac).toBe('CC:A1:12:34:EC:B2');
    // Hello message sent as 2 encrypted packets.
    expect(writtenPackets.length).toBe(2);

    // Resend hello with updated MAC works on open connection.
    const updatedMac = await res.handle.resendHello?.('cc-a1-56-78-ec-b2');
    expect(updatedMac).toBe('CC:A1:56:78:EC:B2');
    expect(writtenPackets.length).toBe(4);

    const emitQiyi = (sendSN: number, ackSN: number, body: number[]) => {
      const pkts = encodeQiyiTimerMessage(sendSN, ackSN, 0x1003, body);
      for (const pkt of pkts) {
        readChar.value = new DataView(
          pkt.buffer,
          pkt.byteOffset,
          pkt.byteLength,
        );
        const evt = { target: readChar } as unknown as Event;
        for (const fn of readListeners) fn(evt);
      }
    };

    // dpId=4, dpType=4: status transitions (1=HANDS_ON, 2=GET_SET, 3=RUNNING)
    emitQiyi(10, 1, [4, 4, 0, 5, 1, 0, 0, 0, 0]);
    emitQiyi(11, 1, [4, 4, 0, 5, 2, 0, 0, 0, 0]);
    emitQiyi(12, 1, [4, 4, 0, 5, 3, 0, 0, 0, 0]);

    // dpId=1, dpType=1: record time 12_345 ms (0x00003039) -> multi-packet encrypted frame
    emitQiyi(
      13,
      1,
      [1, 1, 0, 12, 0, 0, 0, 0, 0x00, 0x00, 0x30, 0x39, 0, 0, 0, 0],
    );

    // Flush queued ACK write.
    await new Promise((r) => setTimeout(r, 40));

    expect(events.filter((e) => e.type === 'RAW_NOTIFY')).toHaveLength(8);
    expect(events.filter((e) => e.type !== 'RAW_NOTIFY')).toEqual([
      {
        type: 'STATE',
        state: 'HANDS_ON',
        rawStateByte: 1,
        rawValue: 0,
        receivedAtMs: 1020,
      },
      {
        type: 'STATE',
        state: 'GET_SET',
        rawStateByte: 2,
        rawValue: 0,
        receivedAtMs: 1040,
      },
      {
        type: 'STATE',
        state: 'RUNNING',
        rawStateByte: 3,
        rawValue: 0,
        receivedAtMs: 1060,
      },
      { type: 'STOPPED', durationMs: 12_345, receivedAtMs: 1080 },
    ]);

    // ACK packet was sent for record time (hello=2 + resendHello=2 + ack=1).
    expect(writtenPackets.length).toBe(5);
    const ackAssembler = new QiyiFrameAssembler();
    const ackRes = ackAssembler.push(
      new DataView(
        writtenPackets[4]!.buffer,
        writtenPackets[4]!.byteOffset,
        writtenPackets[4]!.byteLength,
      ),
    );
    expect(ackRes.status).toBe('message');
    if (ackRes.status === 'message') {
      expect(ackRes.message.sendSN).toBe(2);
      expect(ackRes.message.ackSN).toBe(13);
      expect(ackRes.message.cmd).toBe(0x1003);
      expect([...ackRes.message.body]).toEqual([0x00]);
    }

    await res.handle.disconnect();
  });

  it('auto-negotiates from V1 hello to V2 hello when timer only answers V2 and caches result', async () => {
    const readListeners = new Set<(ev: Event) => void>();
    const assembler = new QiyiFrameAssembler();
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    };
    let connected = false;
    let helloVariantsSeen: number[] = [];

    const readChar: BtTimerCharacteristicLike & { value?: DataView } = {
      value: undefined,
      addEventListener(_t, fn) {
        readListeners.add(fn);
      },
      removeEventListener(_t, fn) {
        readListeners.delete(fn);
      },
      async startNotifications() {},
      async stopNotifications() {},
      async readValue() {
        return new DataView(new ArrayBuffer(0));
      },
    };

    const writeChar: BtTimerCharacteristicLike = {
      addEventListener() {},
      removeEventListener() {},
      async startNotifications() {},
      async stopNotifications() {},
      async readValue() {
        return new DataView(new ArrayBuffer(0));
      },
      async writeValueWithResponse(buf) {
        const view =
          buf instanceof ArrayBuffer
            ? new DataView(buf)
            : new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
        const frame = assembler.push(view);
        if (frame.status === 'message' && frame.message.cmd === 1) {
          // Byte 5 distinguishes V1 (33) vs V2 (36).
          const marker = frame.message.body[5]!;
          helloVariantsSeen.push(marker);
          if (marker === 36) {
            // Simulate V2-only timer replying to V2 hello.
            const replyPkts = encodeQiyiTimerMessage(1, 1, 1, [0x00]);
            for (const pkt of replyPkts) {
              readChar.value = new DataView(
                pkt.buffer,
                pkt.byteOffset,
                pkt.byteLength,
              );
              const evt = { target: readChar } as unknown as Event;
              for (const fn of readListeners) fn(evt);
            }
          }
        }
      },
    };

    const gatt = {
      get connected() {
        return connected;
      },
      async connect() {
        connected = true;
        return gatt;
      },
      disconnect() {
        connected = false;
      },
      async getPrimaryService(uuid: string) {
        if (uuid !== QIYI_TIMER_SERVICE_UUID) {
          throw new DOMException('No service', 'NotFoundError');
        }
        return {
          async getCharacteristic(charUuid: string) {
            if (charUuid === QIYI_TIMER_READ_CHAR_UUID) return readChar;
            if (charUuid === QIYI_TIMER_WRITE_CHAR_UUID) return writeChar;
            throw new DOMException('No char', 'NotFoundError');
          },
        };
      },
    };

    const device: BtTimerDeviceLike = {
      id: 'qiyi-v2-auto',
      name: 'QY-Timer-V2-9999',
      gatt,
      addEventListener() {},
      removeEventListener() {},
    };

    const res = await connectBluetoothTimer({
      onEvent: () => {},
      storage,
      handshakeFallbackMs: 30,
      macOverride: 'CC:A1:00:01:99:99',
      requestDeviceImpl: async () => device,
    });
    expect(res.ok).toBe(true);
    // Tried V1 (33) first, then auto-switched to V2 (36).
    expect(helloVariantsSeen).toEqual([33, 36]);
    if (res.ok) await res.handle.disconnect();

    // Second connection uses cached V2 immediately without trying V1 first.
    helloVariantsSeen = [];
    const res2 = await connectBluetoothTimer({
      onEvent: () => {},
      storage,
      handshakeFallbackMs: 30,
      macOverride: 'CC:A1:00:01:99:99',
      requestDeviceImpl: async () => device,
    });
    expect(res2.ok).toBe(true);
    expect(helloVariantsSeen).toEqual([36]);
    if (res2.ok) await res2.handle.disconnect();
  });
});

describe('TimerEngine Bluetooth Timer flow', () => {
  it('uses hardware durationMs, ignores keyboard holdMs auto-ready, and is idempotent on duplicate stop', () => {
    let now = 100;
    const engine = new TimerEngine({ now: () => now }, () => 'solve-1', 300);

    engine.dispatch({ type: 'BT_HANDS_ON' });
    expect(engine.getSnapshot().state).toBe('HOLDING');

    now = 900;
    engine.dispatch({ type: 'TICK' });
    // Hardware timer controls readiness, not keyboard holdMs.
    expect(engine.getSnapshot().state).toBe('HOLDING');

    engine.dispatch({ type: 'BT_READY' });
    expect(engine.getSnapshot().state).toBe('READY');

    now = 1000;
    engine.dispatch({ type: 'BT_START' });
    expect(engine.getSnapshot().state).toBe('RUNNING');

    // Local clock says 10_050 ms elapsed, hardware reports 9_876 ms.
    now = 11_050;
    const stopped = engine.dispatch({ type: 'BT_STOP', durationMs: 9876 });
    expect(stopped.state).toBe('STOPPED');
    expect(stopped.needsReview).toBe(false);
    expect(stopped.result).toEqual({
      id: 'solve-1',
      durationMs: 9876,
      source: 'BLUETOOTH_TIMER',
      clockSource: 'HARDWARE',
      interrupted: false,
    });

    // Duplicate stop packet is ignored.
    const dup = engine.dispatch({ type: 'BT_STOP', durationMs: 5000 });
    expect(dup.result?.durationMs).toBe(9876);
  });

  it('supports WCA inspection before BT_HANDS_ON -> BT_READY -> BT_START', () => {
    let now = 1000;
    const engine = new TimerEngine({ now: () => now }, () => 'solve-2', 300);

    engine.dispatch({
      type: 'DOWN',
      input: 'space',
      source: 'KEYBOARD',
      inspection: true,
    });
    engine.dispatch({ type: 'UP', input: 'space' });
    expect(engine.getSnapshot().state).toBe('INSPECTING');

    now = 16_000; // 15_000 ms -> +2
    engine.dispatch({ type: 'BT_HANDS_ON' });
    expect(engine.getSnapshot().state).toBe('HOLDING');
    engine.dispatch({ type: 'BT_HANDS_OFF' });
    expect(engine.getSnapshot().state).toBe('INSPECTING');

    now = 16_500; // 15_500 ms -> +2
    engine.dispatch({ type: 'BT_HANDS_ON' });
    engine.dispatch({ type: 'BT_READY' });
    engine.dispatch({ type: 'BT_START' });
    now = 26_500;
    const stopped = engine.dispatch({ type: 'BT_STOP', durationMs: 10_000 });

    expect(stopped.result).toEqual({
      id: 'solve-2',
      durationMs: 10_000,
      inspectionMs: 15_500,
      penalty: 'PLUS2',
      source: 'BLUETOOTH_TIMER',
      clockSource: 'HARDWARE',
      interrupted: false,
    });
  });

  it('starts inspection on first two-hand touch, keeps inspecting on release, and resets display on BT_RESET', () => {
    let now = 1000;
    let seq = 0;
    const engine = new TimerEngine(
      { now: () => now },
      () => `solve-bt-${++seq}`,
      300,
    );

    // First touch on Bluetooth timer starts 15s inspection.
    engine.dispatch({ type: 'BT_HANDS_ON', inspection: true });
    expect(engine.getSnapshot().state).toBe('INSPECTING');
    expect(engine.getSnapshot().inspectingMs).toBe(0);

    // Releasing hands (GAN sends HANDS_OFF -> BT_HANDS_OFF) keeps inspection running.
    now = 1200;
    engine.dispatch({ type: 'BT_HANDS_OFF' });
    expect(engine.getSnapshot().state).toBe('INSPECTING');

    now = 6000;
    engine.dispatch({ type: 'TICK' });
    expect(engine.getSnapshot().inspectingMs).toBe(5000);

    // Second touch arms timer without resetting inspection.
    engine.dispatch({ type: 'BT_HANDS_ON', inspection: true });
    expect(engine.getSnapshot().state).toBe('HOLDING');
    now = 6500;
    engine.dispatch({ type: 'BT_READY' });
    expect(engine.getSnapshot().state).toBe('READY');
    now = 7000;
    engine.dispatch({ type: 'BT_START' });
    expect(engine.getSnapshot().state).toBe('RUNNING');

    now = 15_000;
    const stopped = engine.dispatch({ type: 'BT_STOP', durationMs: 8123 });
    expect(stopped.state).toBe('STOPPED');
    expect(stopped.result).toEqual({
      id: 'solve-bt-1',
      durationMs: 8123,
      inspectionMs: 6000,
      penalty: 'NONE',
      source: 'BLUETOOTH_TIMER',
      clockSource: 'HARDWARE',
      interrupted: false,
    });

    // Pressing physical Reset button on timer sends IDLE -> BT_RESET -> resets display to 0.00.
    const afterReset = engine.dispatch({ type: 'BT_RESET' });
    expect(afterReset.state).toBe('IDLE');
    expect(afterReset.durationMs).toBe(0);
    expect(afterReset.result).toBeNull();

    // Starting inspection again then pressing physical Reset once cancels inspection back to IDLE.
    now = 16_000;
    engine.dispatch({ type: 'BT_HANDS_ON', inspection: true });
    expect(engine.getSnapshot().state).toBe('INSPECTING');
    engine.dispatch({ type: 'BT_RESET' }); // physical Reset button cancels immediately
    expect(engine.getSnapshot().state).toBe('IDLE');
    expect(engine.getSnapshot().inspectingMs).toBeUndefined();
  });

  it('ignores repeated HANDS_ON and IDLE packets so cancelled inspection does not restart', async () => {
    let now = 1000;
    const engine = new TimerEngine({ now: () => now }, () => 'solve-edge', 300);
    let emit: ((ev: BtTimerAdapterEvent) => void) | null = null;

    const controller = new BluetoothTimerController(
      {
        getTimerSnapshot: () => engine.getSnapshot(),
        isTimerReady: () => true,
        onHandsOn: () =>
          engine.dispatch({ type: 'BT_HANDS_ON', inspection: true }),
        onReady: () => engine.dispatch({ type: 'BT_READY' }),
        onHandsOff: () => engine.dispatch({ type: 'BT_HANDS_OFF' }),
        onStart: () => engine.dispatch({ type: 'BT_START' }),
        onStop: (durationMs) =>
          engine.dispatch({ type: 'BT_STOP', durationMs }),
        onReset: () => engine.dispatch({ type: 'BT_RESET' }),
        onDisconnect: () => engine.dispatch({ type: 'BT_DISCONNECT' }),
      },
      async (opts) => {
        emit = opts.onEvent;
        return {
          ok: true,
          handle: {
            deviceId: 'qiyi-edge',
            deviceName: 'QY-Timer-V2-ECB2',
            protocol: 'qiyi',
            getRecordedTimes: async () => null,
            disconnect: async () => {},
          },
        };
      },
    );

    await controller.connect();
    expect(emit).not.toBeNull();

    // First HANDS_ON starts inspection.
    emit!({ type: 'STATE', state: 'HANDS_ON', receivedAtMs: (now += 100) });
    expect(engine.getSnapshot().state).toBe('INSPECTING');

    // User cancels inspection in UI while QiYi keeps broadcasting state=1 (HANDS_ON).
    engine.dispatch({ type: 'CANCEL_INSPECTION' });
    expect(engine.getSnapshot().state).toBe('IDLE');

    // Repeated HANDS_ON heartbeats must NOT re-trigger inspection.
    emit!({ type: 'STATE', state: 'HANDS_ON', receivedAtMs: (now += 200) });
    emit!({ type: 'STATE', state: 'HANDS_ON', receivedAtMs: (now += 200) });
    expect(engine.getSnapshot().state).toBe('IDLE');

    // Pressing physical Reset (IDLE) then touching again starts a fresh inspection.
    emit!({ type: 'STATE', state: 'IDLE', receivedAtMs: (now += 100) });
    emit!({ type: 'STATE', state: 'HANDS_ON', receivedAtMs: (now += 100) });
    expect(engine.getSnapshot().state).toBe('INSPECTING');

    // Pressing physical Reset once during inspection cancels inspection back to IDLE.
    emit!({ type: 'STATE', state: 'IDLE', receivedAtMs: (now += 100) });
    expect(engine.getSnapshot().state).toBe('IDLE');

    // Space-started inspection is NOT cancelled by repeated IDLE heartbeats.
    engine.dispatch({
      type: 'DOWN',
      input: 'space',
      source: 'KEYBOARD',
      inspection: true,
    });
    engine.dispatch({ type: 'UP', input: 'space' });
    expect(engine.getSnapshot().state).toBe('INSPECTING');
    emit!({ type: 'STATE', state: 'IDLE', receivedAtMs: (now += 200) });
    expect(engine.getSnapshot().state).toBe('INSPECTING');
  });

  it('marks invalid hardware stop as clockInvalid and disconnect during run as interrupted', () => {
    const now = 100;
    const engine = new TimerEngine({ now: () => now }, () => 'solve-3', 300);

    engine.dispatch({ type: 'BT_START' });
    engine.dispatch({ type: 'BT_DISCONNECT' });
    expect(engine.getSnapshot().interrupted).toBe(true);

    const stopped = engine.dispatch({ type: 'BT_STOP', durationMs: null });
    expect(stopped.clockInvalid).toBe(true);
    expect(stopped.needsReview).toBe(true);
    expect(stopped.result).toBeNull();
  });
});

describe('Backup & CSV validation for BLUETOOTH_TIMER', () => {
  const sessionId = '11111111-1111-4111-8111-111111111111';
  const solveId = '22222222-2222-4222-8222-222222222222';
  const ts = '2026-12-30T10:00:00.000Z';

  it('validates JSON backup with BLUETOOTH_TIMER + HARDWARE and rejects wrong clockSource', () => {
    const base = {
      format: 'cubision-backup',
      schemaVersion: 1,
      appVersion: '0.1.0',
      exportedAt: ts,
      scope: 'selected',
      counts: { sessions: 1, solves: 1 },
      sessions: [
        {
          id: sessionId,
          name: 'QiYi',
          puzzleType: '333',
          createdAt: ts,
          updatedAt: ts,
          archivedAt: null,
          revision: 1,
        },
      ],
      solves: [
        {
          id: solveId,
          sessionId,
          puzzleType: '333',
          scramble: "R U R' U'",
          generator: 'cubing@0.54.5',
          orientation: 'U_WHITE_F_GREEN',
          durationMs: 9876,
          penalty: 'NONE',
          penaltyReason: 'NONE',
          inspectionMs: null,
          source: 'BLUETOOTH_TIMER',
          clockSource: 'HARDWARE',
          interrupted: false,
          comment: '',
          createdAt: ts,
          solvedAt: ts,
          updatedAt: ts,
          deletedAt: null,
          revision: 1,
        },
      ],
      settings: null,
    };

    expect(validate(base).solves[0]?.clockSource).toBe('HARDWARE');

    const bad = structuredClone(base);
    bad.solves[0]!.clockSource = 'DISPATCH';
    expect(() => validate(bad)).toThrow();
  });

  it('imports CSV rows with source BLUETOOTH_TIMER using HARDWARE clockSource', () => {
    const csv = [
      'solveId,sessionId,sessionName,puzzleType,durationMs,penalty,solvedAt,source,scramble,comment,inspectionMs,csvTextEncoding',
      `${solveId},${sessionId},QiYi,333,9876,NONE,${ts},BLUETOOTH_TIMER,R U R' U',,,${CSV_ENCODING}`,
    ].join('\n');

    const { backup } = csvBackup(csv);
    expect(backup.solves[0]?.source).toBe('BLUETOOTH_TIMER');
    expect(backup.solves[0]?.clockSource).toBe('HARDWARE');
  });
});

describe('Two Bluetooth timers on one page', () => {
  function setup(reserved: Set<string>, ids: string[]) {
    let emit: ((event: BtTimerAdapterEvent) => void) | undefined;
    const controller = new BluetoothTimerController(
      {
        getTimerSnapshot: () => ({ state: 'IDLE' }),
        isTimerReady: () => true,
        onHandsOn() {},
        onReady() {},
        onHandsOff() {},
        onStart() {},
        onStop() {},
        onReset() {},
        onDisconnect() {},
      },
      async (options) => {
        const id = ids.shift()!;
        if (options.claimDevice?.(id) === false)
          return { ok: false, code: 'IN_USE' };
        if (id === 'broken') return { ok: false, code: 'CONNECTION_FAILED' };
        emit = options.onEvent;
        return {
          ok: true,
          handle: {
            deviceId: id,
            deviceName: id,
            protocol: 'gan',
            getRecordedTimes: async () => null,
            disconnect: async () => {},
          },
        };
      },
      reserved,
    );
    return {
      controller,
      drop: () => emit?.({ type: 'DISCONNECT', receivedAtMs: 1 }),
    };
  }

  it('rejects a device held by the other player and frees it when released', async () => {
    const reserved = new Set<string>();
    const a = setup(reserved, ['one', 'broken', 'one']);
    const b = setup(reserved, ['one', 'one', 'two']);
    expect(await a.controller.connect()).toBe(true);
    expect(await b.controller.connect()).toBe(false);
    expect(b.controller.errorCode).toBe('IN_USE');
    // The rejected attempt must not free the first player's reservation.
    expect([...reserved]).toEqual(['one']);
    await a.controller.disconnect();
    expect(reserved.size).toBe(0);
    expect(await b.controller.connect()).toBe(true);
    b.drop();
    expect(reserved.size).toBe(0);
    expect(await a.controller.connect()).toBe(false);
    expect(reserved.size).toBe(0);
    expect(await a.controller.connect()).toBe(true);
    expect(await b.controller.connect()).toBe(true);
    expect([...reserved]).toEqual(['one', 'two']);
  });
});
