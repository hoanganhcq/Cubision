import type { MonotonicClock } from '../../core/timer/timer-engine';
import { createAes128 } from './aes128';
import { isWebBluetoothSupported, normalizeMacAddress } from './gan-cube';

export { isWebBluetoothSupported };

/** GAN Smart Timer GATT UUIDs */
export const BT_TIMER_SERVICE_UUID = '0000fff0-0000-1000-8000-00805f9b34fb';
export const BT_TIMER_TIME_CHAR_UUID = '0000fff2-0000-1000-8000-00805f9b34fb';
export const BT_TIMER_STATE_CHAR_UUID = '0000fff5-0000-1000-8000-00805f9b34fb';

/** QiYi Smart Timer (V1, V2 `QY-Timer-V2-*`, `QY-Adapter-*`) GATT UUIDs */
export const QIYI_TIMER_SERVICE_UUID = '0000fd50-0000-1000-8000-00805f9b34fb';
export const QIYI_TIMER_WRITE_CHAR_UUID =
  '00000001-0000-1001-8001-00805f9b07d0';
export const QIYI_TIMER_READ_CHAR_UUID = '00000002-0000-1001-8001-00805f9b07d0';
export const QIYI_TIMER_CIC = 0x0504;

const QIYI_AES_KEY = new Uint8Array(16).fill(0x77);
const QIYI_HELLO_V1 = [0, 0, 0, 0, 0, 33, 8, 0, 1, 5, 90] as const;
const QIYI_HELLO_V2 = [0, 0, 0, 0, 0, 36, 5, 0, 4, 77, 20] as const;
const BT_TIMER_MAC_STORAGE_KEY = 'cubision:bt-timer-mac-v1';
const BT_TIMER_VARIANT_STORAGE_KEY = 'cubision:bt-timer-hello-v1';
const DEFAULT_HANDSHAKE_WAIT_MS = 500;

export type QiyiHelloVariant = 'v1' | 'v2';

export type BtTimerProtocol = 'qiyi' | 'gan';

export type BtTimerErrorCode =
  | 'UNSUPPORTED'
  | 'CANCELLED'
  | 'MAC_REQUIRED'
  | 'UNSUPPORTED_DEVICE'
  | 'IN_USE'
  | 'CONNECTION_FAILED';

export interface BtTimerMacHint {
  readonly deviceId?: string | undefined;
  readonly deviceName: string;
  readonly savedMac: string | null;
  readonly suggestedMac: string;
}

export type BtTimerStateCode =
  | 'DISCONNECT'
  | 'GET_SET'
  | 'HANDS_OFF'
  | 'RUNNING'
  | 'STOPPED'
  | 'IDLE'
  | 'HANDS_ON'
  | 'FINISHED';

export type BtTimerAdapterEvent =
  | {
      readonly type: 'STATE';
      readonly state: Exclude<BtTimerStateCode, 'STOPPED' | 'DISCONNECT'>;
      readonly rawStateByte?: number | undefined;
      readonly rawValue?: number | undefined;
      readonly receivedAtMs: number;
    }
  | {
      readonly type: 'STOPPED';
      readonly durationMs: number | null;
      readonly receivedAtMs: number;
    }
  | {
      readonly type: 'DISCONNECT';
      readonly receivedAtMs: number;
    }
  | {
      readonly type: 'RAW_NOTIFY';
      readonly hex: string;
      readonly byteLength: number;
      readonly receivedAtMs: number;
    }
  | {
      readonly type: 'PROTOCOL_MSG';
      readonly cmd: number;
      readonly hex: string;
      readonly receivedAtMs: number;
    }
  | {
      readonly type: 'UNKNOWN_PACKET';
      readonly hex: string;
      readonly receivedAtMs: number;
    };

export interface BtTimerRecordedTimes {
  readonly displayMs: number;
  readonly previousMs: readonly [number, number, number];
}

export interface BtTimerHandle {
  readonly deviceId?: string | undefined;
  readonly deviceName: string;
  readonly deviceMac?: string | undefined;
  readonly protocol: BtTimerProtocol;
  readonly writeProps?: string | undefined;
  getRecordedTimes(): Promise<BtTimerRecordedTimes | null>;
  resendHello?(
    mac: string,
    variant?: 'auto' | 'v1' | 'v2',
  ): Promise<string | null>;
  disconnect(): Promise<void>;
}

export type BtTimerConnectResult =
  | { readonly ok: true; readonly handle: BtTimerHandle }
  | {
      readonly ok: false;
      readonly code: BtTimerErrorCode;
      readonly detail?: string | undefined;
    };

export interface BtTimerCharacteristicLike {
  readonly uuid?: string | undefined;
  readonly value?: DataView | null | undefined;
  readonly properties?:
    | {
        readonly write?: boolean | undefined;
        readonly writeWithoutResponse?: boolean | undefined;
        readonly notify?: boolean | undefined;
        readonly indicate?: boolean | undefined;
      }
    | undefined;
  addEventListener(type: string, listener: (event: Event) => void): void;
  removeEventListener(type: string, listener: (event: Event) => void): void;
  startNotifications(): Promise<unknown>;
  stopNotifications(): Promise<unknown>;
  readValue(): Promise<DataView>;
  writeValue?(value: BufferSource): Promise<void>;
  writeValueWithResponse?(value: BufferSource): Promise<void>;
  writeValueWithoutResponse?(value: BufferSource): Promise<void>;
}

export interface BtTimerServiceLike {
  getCharacteristic(uuid: string): Promise<BtTimerCharacteristicLike>;
  getCharacteristics?(): Promise<BtTimerCharacteristicLike[]>;
}

export interface BtTimerGattLike {
  readonly connected: boolean;
  connect(): Promise<BtTimerGattLike>;
  disconnect(): void;
  getPrimaryService(uuid: string): Promise<BtTimerServiceLike>;
}

export interface BtTimerAdvertisementEventLike extends Event {
  readonly manufacturerData?: Map<number, DataView> | DataView | undefined;
}

export interface BtTimerDeviceLike {
  readonly id?: string | undefined;
  readonly name?: string | undefined;
  readonly gatt?: BtTimerGattLike | undefined;
  addEventListener(type: string, listener: (event: Event) => void): void;
  removeEventListener(type: string, listener: (event: Event) => void): void;
  watchAdvertisements?(options?: { signal?: AbortSignal }): Promise<void>;
}

export interface ConnectBtTimerOptions {
  readonly signal?: AbortSignal;
  readonly onEvent: (event: BtTimerAdapterEvent) => void;
  readonly clock?: MonotonicClock;
  readonly macOverride?: string | null;
  readonly handshakeFallbackMs?: number | undefined;
  readonly requestMacAddress?: (hint: BtTimerMacHint) => Promise<string | null>;
  /** Return false when the chosen device already belongs to another session. */
  readonly claimDevice?: (deviceId: string) => boolean;
  readonly storage?: Pick<Storage, 'getItem' | 'setItem'> | null;
  readonly requestDeviceImpl?: () => Promise<BtTimerDeviceLike>;
}

const GAN_STATE_BY_BYTE: Readonly<Record<number, BtTimerStateCode>> = {
  0: 'DISCONNECT',
  1: 'GET_SET',
  2: 'HANDS_OFF',
  3: 'RUNNING',
  4: 'STOPPED',
  5: 'IDLE',
  6: 'HANDS_ON',
  7: 'FINISHED',
};

/** QiYi dpId=4 dpType=4 state mapping (matches csTimer qiyitimer.js). */
const QIYI_STATE_BY_BYTE: Readonly<Record<number, BtTimerStateCode>> = {
  0: 'IDLE',
  1: 'HANDS_ON',
  2: 'GET_SET',
  3: 'RUNNING',
  4: 'FINISHED',
  5: 'STOPPED',
  6: 'DISCONNECT',
};

/** CRC-16/CCITT-FALSE used by GAN Smart Timer packets. */
export function crc16CcittFalse(bytes: Uint8Array): number {
  let crc = 0xffff;
  for (let i = 0; i < bytes.length; i++) {
    crc ^= bytes[i]! << 8;
    for (let j = 0; j < 8; j++) {
      crc = (crc & 0x8000) !== 0 ? (crc << 1) ^ 0x1021 : crc << 1;
    }
  }
  return crc & 0xffff;
}

/** CRC-16/MODBUS used by QiYi Smart Timer packets. */
export function crc16Modbus(bytes: Uint8Array): number {
  let crc = 0xffff;
  for (let i = 0; i < bytes.length; i++) {
    crc ^= bytes[i]!;
    for (let j = 0; j < 8; j++) {
      crc = (crc & 0x0001) !== 0 ? (crc >> 1) ^ 0xa001 : crc >> 1;
    }
  }
  return crc & 0xffff;
}

export function formatPacketHex(data: DataView | Uint8Array): string {
  const bytes =
    data instanceof Uint8Array
      ? data
      : new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i++) {
    parts.push(bytes[i]!.toString(16).padStart(2, '0'));
  }
  return parts.join(' ');
}

export function parseRawTimerTime(
  data: DataView,
  offset: number,
): number | null {
  if (offset < 0 || offset + 4 > data.byteLength) return null;
  const min = data.getUint8(offset);
  const sec = data.getUint8(offset + 1);
  const msec = data.getUint16(offset + 2, true);
  if (sec >= 60 || msec >= 1000) return null;
  return min * 60_000 + sec * 1_000 + msec;
}

export interface ParsedBtTimerPacket {
  readonly state: BtTimerStateCode;
  readonly durationMs: number | null;
}

/**
 * Parse a notification DataView from a GAN Bluetooth Timer.
 * Frame layout: [0xFE, length, ..., state(byte 3), time(bytes 4..7 if STOPPED), crcLo, crcHi]
 */
export function parseBluetoothTimerPacket(
  data: DataView,
): ParsedBtTimerPacket | null {
  if (data.byteLength < 6) return null;
  if (data.getUint8(0) !== 0xfe) return null;

  const payload = new Uint8Array(
    data.buffer,
    data.byteOffset + 2,
    data.byteLength - 4,
  );
  const expectedCrc = data.getUint16(data.byteLength - 2, true);
  if (crc16CcittFalse(payload) !== expectedCrc) return null;

  const state = GAN_STATE_BY_BYTE[data.getUint8(3)];
  if (!state) return null;

  if (state === 'STOPPED') {
    const durationMs = parseRawTimerTime(data, 4);
    return { state, durationMs };
  }
  return { state, durationMs: null };
}

/** Derive default QiYi MAC from advertised device name (e.g. QY-Timer-V2-ECB2 -> CC:A1:00:00:EC:B2). */
export function deriveQiyiDefaultMac(deviceName: string): string {
  const trimmed = deviceName.trim();
  const match = /^QY-(?:Timer|Adapter).*-([0-9A-Fa-f]{4})$/.exec(trimmed);
  if (match) {
    const prefix = trimmed.startsWith('QY-Adapter') ? 'CC:A8' : 'CC:A1';
    const tail = match[1]!.toUpperCase();
    return `${prefix}:00:00:${tail.slice(0, 2)}:${tail.slice(2, 4)}`;
  }
  return 'CC:A1:00:00:00:00';
}

function defaultStorage(): Pick<Storage, 'getItem' | 'setItem'> | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

function readBtTimerMacMap(
  storage: Pick<Storage, 'getItem' | 'setItem'> | null,
): Record<string, string> {
  if (!storage) return {};
  try {
    const raw = storage.getItem(BT_TIMER_MAC_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed))
      return {};
    const clean: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (
        k &&
        k !== '__proto__' &&
        k !== 'constructor' &&
        k !== 'prototype' &&
        typeof v === 'string'
      ) {
        const normalized = normalizeMacAddress(v);
        if (normalized) clean[k] = normalized;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

function writeBtTimerMacMap(
  storage: Pick<Storage, 'getItem' | 'setItem'> | null,
  map: Record<string, string>,
): void {
  if (!storage) return;
  try {
    storage.setItem(BT_TIMER_MAC_STORAGE_KEY, JSON.stringify(map));
  } catch {
    /* Optional local convenience cache. */
  }
}

function btTimerMacKeys(device: {
  id?: string | undefined;
  name?: string | undefined;
}): string[] {
  const keys: string[] = [];
  if (device.id) keys.push(`id:${device.id}`);
  if (device.name?.trim()) keys.push(`name:${device.name.trim()}`);
  return keys;
}

export function getSavedBtTimerMac(
  device: { id?: string | undefined; name?: string | undefined },
  storage = defaultStorage(),
): string | null {
  const map = readBtTimerMacMap(storage);
  for (const key of btTimerMacKeys(device)) {
    const found = map[key];
    if (found) return found;
  }
  return null;
}

export function saveBtTimerMac(
  device: { id?: string | undefined; name?: string | undefined },
  mac: string,
  storage = defaultStorage(),
): string | null {
  const normalized = normalizeMacAddress(mac);
  if (!normalized) return null;
  const keys = btTimerMacKeys(device);
  if (!keys.length) return normalized;
  const map = readBtTimerMacMap(storage);
  for (const key of keys) map[key] = normalized;
  writeBtTimerMacMap(storage, map);
  return normalized;
}

export function clearSavedBtTimerMac(
  device: { id?: string | undefined; name?: string | undefined },
  storage = defaultStorage(),
): void {
  const keys = btTimerMacKeys(device);
  if (!keys.length) return;
  const map = readBtTimerMacMap(storage);
  let changed = false;
  for (const key of keys) {
    if (key in map) {
      delete map[key];
      changed = true;
    }
  }
  if (changed) writeBtTimerMacMap(storage, map);
}

function readQiyiVariantMap(
  storage: Pick<Storage, 'getItem' | 'setItem'> | null,
): Record<string, QiyiHelloVariant> {
  if (!storage) return {};
  try {
    const raw = storage.getItem(BT_TIMER_VARIANT_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed))
      return {};
    const clean: Record<string, QiyiHelloVariant> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (
        k &&
        k !== '__proto__' &&
        k !== 'constructor' &&
        k !== 'prototype' &&
        (v === 'v1' || v === 'v2')
      ) {
        clean[k] = v;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function getSavedQiyiHelloVariant(
  device: { id?: string | undefined; name?: string | undefined },
  storage = defaultStorage(),
): QiyiHelloVariant | null {
  const map = readQiyiVariantMap(storage);
  for (const key of btTimerMacKeys(device)) {
    const found = map[key];
    if (found) return found;
  }
  return null;
}

export function saveQiyiHelloVariant(
  device: { id?: string | undefined; name?: string | undefined },
  variant: QiyiHelloVariant,
  storage = defaultStorage(),
): void {
  if (!storage) return;
  const keys = btTimerMacKeys(device);
  if (!keys.length) return;
  const map = readQiyiVariantMap(storage);
  for (const key of keys) map[key] = variant;
  try {
    storage.setItem(BT_TIMER_VARIANT_STORAGE_KEY, JSON.stringify(map));
  } catch {
    /* Optional local convenience cache. */
  }
}

function readUint32BE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset]! << 24) |
      (bytes[offset + 1]! << 16) |
      (bytes[offset + 2]! << 8) |
      bytes[offset + 3]!) >>>
    0
  );
}

/** Encode a QiYi Smart Timer message into 1 or more encrypted BLE write packets. */
export function encodeQiyiTimerMessage(
  sendSN: number,
  ackSN: number,
  cmd: number,
  data: readonly number[],
): Uint8Array[] {
  const aes = createAes128(QIYI_AES_KEY);
  const msg = new Uint8Array(12 + data.length + 2);
  msg[0] = (sendSN >>> 24) & 0xff;
  msg[1] = (sendSN >>> 16) & 0xff;
  msg[2] = (sendSN >>> 8) & 0xff;
  msg[3] = sendSN & 0xff;
  msg[4] = (ackSN >>> 24) & 0xff;
  msg[5] = (ackSN >>> 16) & 0xff;
  msg[6] = (ackSN >>> 8) & 0xff;
  msg[7] = ackSN & 0xff;
  msg[8] = (cmd >>> 8) & 0xff;
  msg[9] = cmd & 0xff;
  msg[10] = (data.length >>> 8) & 0xff;
  msg[11] = data.length & 0xff;
  for (let i = 0; i < data.length; i++) msg[12 + i] = data[i]! & 0xff;

  const crc = crc16Modbus(msg.subarray(0, 12 + data.length));
  msg[12 + data.length] = (crc >>> 8) & 0xff;
  msg[12 + data.length + 1] = crc & 0xff;

  const packets: Uint8Array[] = [];
  for (let i = 0; i < msg.length; i += 16) {
    const block = new Uint8Array(16).fill(1);
    block.set(msg.subarray(i, Math.min(i + 16, msg.length)));
    const encrypted = aes.encryptBlock(block);
    const header =
      i === 0 ? [0x00, (msg.length + 2) & 0xff, 0x40, 0x00] : [i >> 4];
    const pkt = new Uint8Array(header.length + 16);
    pkt.set(header, 0);
    pkt.set(encrypted, header.length);
    packets.push(pkt);
  }
  return packets;
}

export function buildQiyiHelloPackets(
  deviceName: string,
  mac: string,
  variant: 'auto' | 'v1' | 'v2' = 'auto',
): Uint8Array[] {
  const normalized =
    normalizeMacAddress(mac) ?? deriveQiyiDefaultMac(deviceName);
  const useV2 =
    variant === 'v2' ||
    (variant === 'auto' && /^QY-Timer-V2-/i.test(deviceName.trim()));
  const header = useV2 ? QIYI_HELLO_V2 : QIYI_HELLO_V1;
  const content: number[] = [...header];
  const hexParts = normalized.split(':');
  for (let i = 5; i >= 0; i--) {
    content.push(parseInt(hexParts[i]!, 16));
  }
  return encodeQiyiTimerMessage(1, 0, 1, content);
}

export interface DecodedQiyiMessage {
  readonly sendSN: number;
  readonly ackSN: number;
  readonly cmd: number;
  readonly body: Uint8Array;
}

export class QiyiFrameAssembler {
  private readonly aes = createAes128(QIYI_AES_KEY);
  private waitPkg = 0;
  private payloadLen = 0;
  private payloadData: number[] = [];

  reset(): void {
    this.waitPkg = 0;
    this.payloadLen = 0;
    this.payloadData = [];
  }

  /**
   * Feed a raw BLE notification frame.
   * Returns:
   * - `{ status: 'pending' }` when more fragments are needed
   * - `{ status: 'message', message }` when a complete CRC-valid message is assembled
   * - `{ status: 'invalid' }` when framing or CRC fails
   */
  push(
    data: DataView,
  ):
    | { readonly status: 'pending' }
    | { readonly status: 'invalid' }
    | { readonly status: 'message'; readonly message: DecodedQiyiMessage } {
    const raw = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    if (raw.length === 0) return { status: 'invalid' };

    const seq = raw[0]!;
    if (seq !== this.waitPkg) {
      this.reset();
      if (seq !== 0) return { status: 'invalid' };
    }

    let bodyStart: number;
    if (seq === 0) {
      if (raw.length < 20) {
        this.reset();
        return { status: 'invalid' };
      }
      this.payloadLen = raw[1]! - 2;
      bodyStart = 4;
    } else {
      if (raw.length < 17) {
        this.reset();
        return { status: 'invalid' };
      }
      bodyStart = 1;
    }

    for (let i = bodyStart; i < raw.length; i += 16) {
      if (i + 16 > raw.length) {
        this.reset();
        return { status: 'invalid' };
      }
      const decrypted = this.aes.decryptBlock(raw.subarray(i, i + 16));
      for (let j = 0; j < 16; j++) this.payloadData.push(decrypted[j]!);
    }

    if (this.payloadData.length < this.payloadLen) {
      this.waitPkg++;
      return { status: 'pending' };
    }

    const msg = new Uint8Array(this.payloadData.slice(0, this.payloadLen));
    this.reset();

    if (msg.length < 14) return { status: 'invalid' };
    const len = (msg[10]! << 8) | msg[11]!;
    if (12 + len + 2 > msg.length) return { status: 'invalid' };

    const expectedCrc = (msg[12 + len]! << 8) | msg[12 + len + 1]!;
    const computedCrc = crc16Modbus(msg.subarray(0, 12 + len));
    if (computedCrc !== expectedCrc) return { status: 'invalid' };

    return {
      status: 'message',
      message: {
        sendSN: readUint32BE(msg, 0),
        ackSN: readUint32BE(msg, 4),
        cmd: (msg[8]! << 8) | msg[9]!,
        body: msg.subarray(12, 12 + len),
      },
    };
  }
}

export interface ParsedQiyiEvent {
  readonly state: BtTimerStateCode;
  readonly durationMs: number | null;
  readonly rawStateByte?: number | undefined;
  readonly rawValue?: number | undefined;
  readonly needsAck: boolean;
}

export function parseQiyiCommandBody(
  cmd: number,
  body: Uint8Array,
): ParsedQiyiEvent | null {
  if (cmd !== 0x1003 || body.length < 5) return null;
  const dpId = body[0]!;
  const dpType = body[1]!;

  if (dpId === 1 && dpType === 1 && body.length >= 16) {
    const solveTime = readUint32BE(body, 8);
    return {
      state: 'STOPPED',
      durationMs: solveTime,
      rawStateByte: 101,
      rawValue: solveTime,
      needsAck: true,
    };
  }

  if (dpId === 4 && dpType === 4 && body.length >= 5) {
    const rawStateByte = body[4]!;
    const state = QIYI_STATE_BY_BYTE[rawStateByte];
    if (!state) return null;
    const solveTime = body.length >= 9 ? readUint32BE(body, 5) : null;
    return {
      state,
      durationMs: state === 'STOPPED' ? solveTime : null,
      rawStateByte,
      rawValue: solveTime ?? undefined,
      needsAck: false,
    };
  }

  return null;
}

function classifySelectError(error: unknown): BtTimerErrorCode {
  if (error instanceof DOMException) {
    if (error.name === 'NotFoundError' || error.name === 'AbortError') {
      return 'CANCELLED';
    }
    if (error.name === 'NotSupportedError') {
      return 'UNSUPPORTED_DEVICE';
    }
  }
  const text = error instanceof Error ? error.message : String(error);
  if (/cancelled|canceled|user cancelled|no device/i.test(text)) {
    return 'CANCELLED';
  }
  return 'CONNECTION_FAILED';
}

function classifyGattError(error: unknown): BtTimerErrorCode {
  if (error instanceof DOMException) {
    if (error.name === 'NotFoundError' || error.name === 'NotSupportedError') {
      return 'UNSUPPORTED_DEVICE';
    }
    if (error.name === 'AbortError') {
      return 'CANCELLED';
    }
  }
  const text = error instanceof Error ? error.message : String(error);
  if (
    /no services|service .* not found|characteristic .* not found|missing required/i.test(
      text,
    )
  ) {
    return 'UNSUPPORTED_DEVICE';
  }
  return 'CONNECTION_FAILED';
}

interface WebBluetoothNavigator {
  requestDevice(options: {
    filters: Array<{ namePrefix: string } | { services: string[] }>;
    optionalServices: string[];
    optionalManufacturerData?: number[];
  }): Promise<BtTimerDeviceLike>;
}

async function defaultRequestDevice(): Promise<BtTimerDeviceLike> {
  const bt = (navigator as unknown as { bluetooth: WebBluetoothNavigator })
    .bluetooth;
  return bt.requestDevice({
    filters: [
      { namePrefix: 'QY-Timer' },
      { namePrefix: 'QY-Adapter' },
      { namePrefix: 'QTimer' },
      { namePrefix: 'QiYi' },
      { namePrefix: 'GAN' },
      { namePrefix: 'Gan' },
      { namePrefix: 'gan' },
      { services: [QIYI_TIMER_SERVICE_UUID] },
      { services: [BT_TIMER_SERVICE_UUID] },
    ],
    optionalServices: [QIYI_TIMER_SERVICE_UUID, BT_TIMER_SERVICE_UUID],
    optionalManufacturerData: [QIYI_TIMER_CIC],
  });
}

async function writeCharacteristic(
  char: BtTimerCharacteristicLike,
  bytes: Uint8Array,
): Promise<void> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const props = char.properties;
  if (
    props?.writeWithoutResponse &&
    !props.write &&
    typeof char.writeValueWithoutResponse === 'function'
  ) {
    await char.writeValueWithoutResponse(copy);
  } else if (typeof char.writeValue === 'function') {
    await char.writeValue(copy);
  } else if (typeof char.writeValueWithResponse === 'function') {
    await char.writeValueWithResponse(copy);
  } else if (typeof char.writeValueWithoutResponse === 'function') {
    await char.writeValueWithoutResponse(copy);
  } else {
    throw new Error('Characteristic does not support writing.');
  }
}

function describeCharProps(char: BtTimerCharacteristicLike | null): string {
  const p = char?.properties;
  if (!p) return '';
  const list: string[] = [];
  if (p.write) list.push('write');
  if (p.writeWithoutResponse) list.push('writeNoResp');
  if (p.notify) list.push('notify');
  if (p.indicate) list.push('indicate');
  return list.join(',');
}

function delayMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function tryReadQiyiAdvMac(
  device: BtTimerDeviceLike,
  signal?: AbortSignal,
): Promise<string | null> {
  if (typeof device.watchAdvertisements !== 'function') return null;
  const advAbort = new AbortController();
  const onParentAbort = () => advAbort.abort();
  signal?.addEventListener('abort', onParentAbort, { once: true });

  return new Promise<string | null>((resolve) => {
    let settled = false;
    const finish = (mac: string | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      device.removeEventListener('advertisementreceived', onAdv);
      signal?.removeEventListener('abort', onParentAbort);
      advAbort.abort();
      resolve(mac);
    };

    const onAdv = (rawEvent: Event) => {
      const ev = rawEvent as BtTimerAdvertisementEventLike;
      const mf = ev.manufacturerData;
      let view: DataView | undefined;
      if (mf instanceof DataView) {
        view = new DataView(mf.buffer, mf.byteOffset + 2, mf.byteLength - 2);
      } else if (mf && typeof mf.get === 'function') {
        view = mf.get(QIYI_TIMER_CIC);
      }
      if (view && view.byteLength >= 6) {
        const parts: string[] = [];
        for (let i = 5; i >= 0; i--) {
          parts.push(view.getUint8(i).toString(16).padStart(2, '0'));
        }
        finish(parts.join(':').toUpperCase());
      }
    };

    const timer = setTimeout(() => finish(null), 2500);
    device.addEventListener('advertisementreceived', onAdv);
    void device.watchAdvertisements!({ signal: advAbort.signal }).catch(() => {
      finish(null);
    });
  });
}

function isLikelyQiyiDevice(name: string): boolean {
  return /^QY-(?:Timer|Adapter)|^QTimer|^QiYi/i.test(name.trim());
}

export async function connectBluetoothTimer(
  options: ConnectBtTimerOptions,
): Promise<BtTimerConnectResult> {
  if (!options.requestDeviceImpl && !isWebBluetoothSupported()) {
    return { ok: false, code: 'UNSUPPORTED' };
  }
  if (options.signal?.aborted) {
    return { ok: false, code: 'CANCELLED' };
  }

  const clock: MonotonicClock = options.clock ?? {
    now: () => performance.now(),
  };

  let device: BtTimerDeviceLike;
  try {
    device = await (options.requestDeviceImpl ?? defaultRequestDevice)();
  } catch (error) {
    return {
      ok: false,
      code: classifySelectError(error),
      detail: error instanceof Error ? error.message : String(error),
    };
  }

  if (options.signal?.aborted) {
    return { ok: false, code: 'CANCELLED' };
  }

  // Before opening GATT: both sessions would share the same link and events.
  if (device.id && options.claimDevice?.(device.id) === false) {
    return { ok: false, code: 'IN_USE' };
  }

  if (!device.gatt) {
    return {
      ok: false,
      code: 'UNSUPPORTED_DEVICE',
      detail: 'Device does not expose GATT.',
    };
  }

  const deviceName = device.name?.trim() || 'Bluetooth Timer';
  const storage =
    options.storage === undefined ? defaultStorage() : options.storage;
  const identity = { id: device.id, name: deviceName };

  // For QiYi timers, resolve MAC BEFORE opening GATT so the user taking time to
  // look up the MAC never triggers the timer's GATT handshake timeout.
  let qiyiMac: string | null =
    (options.macOverride ? normalizeMacAddress(options.macOverride) : null) ??
    null;
  if (!qiyiMac && isLikelyQiyiDevice(deviceName)) {
    qiyiMac = await tryReadQiyiAdvMac(device, options.signal);
    if (options.signal?.aborted) {
      return { ok: false, code: 'CANCELLED' };
    }
    if (qiyiMac) {
      saveBtTimerMac(identity, qiyiMac, storage);
    } else {
      qiyiMac = getSavedBtTimerMac(identity, storage);
    }
    if (!qiyiMac && options.requestMacAddress) {
      const prompted = await options.requestMacAddress({
        deviceId: device.id,
        deviceName,
        savedMac: null,
        suggestedMac: deriveQiyiDefaultMac(deviceName),
      });
      if (options.signal?.aborted) {
        return { ok: false, code: 'CANCELLED' };
      }
      const normalized = prompted ? normalizeMacAddress(prompted) : null;
      if (!normalized) {
        return { ok: false, code: 'MAC_REQUIRED' };
      }
      qiyiMac = saveBtTimerMac(identity, normalized, storage) ?? normalized;
    }
  }

  let server: BtTimerGattLike | null = null;
  let notifyChar: BtTimerCharacteristicLike | null = null;
  let writeChar: BtTimerCharacteristicLike | null = null;
  let ganTimeChar: BtTimerCharacteristicLike | null = null;
  let protocol: BtTimerProtocol = 'gan';
  let closed = false;
  let reconnecting = false;
  let writeQueue: Promise<void> = Promise.resolve();
  let activeQiyiVariant: QiyiHelloVariant = 'v1';
  let qiyiReplyReceived = false;
  let onQiyiReplyResolve: (() => void) | null = null;
  const qiyiAssembler = new QiyiFrameAssembler();

  function enqueueQiyiPackets(packets: Uint8Array[]): Promise<void> {
    writeQueue = writeQueue.then(async () => {
      if (closed || !writeChar) return;
      for (let i = 0; i < packets.length; i++) {
        if (closed || !writeChar) return;
        await writeCharacteristic(writeChar, packets[i]!);
        if (i + 1 < packets.length) await delayMs(25);
      }
    });
    return writeQueue;
  }

  const onGanStateChanged = (evt: Event): void => {
    if (closed) return;
    const receivedAtMs = clock.now();
    const target = evt.target as BtTimerCharacteristicLike | null;
    const data = target?.value;
    if (!data || data.byteLength === 0) return;

    const parsed = parseBluetoothTimerPacket(data);
    if (!parsed) {
      options.onEvent({
        type: 'UNKNOWN_PACKET',
        hex: formatPacketHex(data),
        receivedAtMs,
      });
      return;
    }

    if (parsed.state === 'DISCONNECT') {
      void cleanup(true);
      return;
    }
    if (parsed.state === 'STOPPED') {
      options.onEvent({
        type: 'STOPPED',
        durationMs: parsed.durationMs,
        receivedAtMs,
      });
      return;
    }
    options.onEvent({
      type: 'STATE',
      state: parsed.state,
      receivedAtMs,
    });
  };

  const onQiyiReadChanged = (evt: Event): void => {
    if (closed) return;
    const receivedAtMs = clock.now();
    const target = evt.target as BtTimerCharacteristicLike | null;
    const data = target?.value;
    if (!data || data.byteLength === 0) return;

    options.onEvent({
      type: 'RAW_NOTIFY',
      hex: formatPacketHex(data),
      byteLength: data.byteLength,
      receivedAtMs,
    });

    if (!qiyiReplyReceived) {
      qiyiReplyReceived = true;
      saveQiyiHelloVariant(identity, activeQiyiVariant, storage);
      const resolve = onQiyiReplyResolve;
      onQiyiReplyResolve = null;
      resolve?.();
    }

    const frame = qiyiAssembler.push(data);
    if (frame.status === 'pending') return;
    if (frame.status === 'invalid') {
      options.onEvent({
        type: 'UNKNOWN_PACKET',
        hex: formatPacketHex(data),
        receivedAtMs,
      });
      return;
    }

    const { sendSN, ackSN, cmd, body } = frame.message;
    const parsed = parseQiyiCommandBody(cmd, body);
    if (!parsed) {
      options.onEvent({
        type: 'PROTOCOL_MSG',
        cmd,
        hex: formatPacketHex(body),
        receivedAtMs,
      });
      return;
    }

    if (parsed.needsAck) {
      const ackPackets = encodeQiyiTimerMessage(
        (ackSN + 1) >>> 0,
        sendSN,
        0x1003,
        [0x00],
      );
      void enqueueQiyiPackets(ackPackets).catch(() => {});
    }

    if (parsed.state === 'DISCONNECT') {
      void cleanup(true);
      return;
    }
    if (parsed.state === 'STOPPED') {
      options.onEvent({
        type: 'STOPPED',
        durationMs: parsed.durationMs,
        receivedAtMs,
      });
      return;
    }
    options.onEvent({
      type: 'STATE',
      state: parsed.state,
      rawStateByte: parsed.rawStateByte,
      rawValue: parsed.rawValue,
      receivedAtMs,
    });
  };

  let activeListener: ((evt: Event) => void) | null = null;

  const onGattDisconnected = (): void => {
    if (reconnecting) return;
    void cleanup(true);
  };

  async function cleanup(emitDisconnect: boolean): Promise<void> {
    if (closed) return;
    closed = true;
    device.removeEventListener('gattserverdisconnected', onGattDisconnected);
    if (notifyChar && activeListener) {
      notifyChar.removeEventListener(
        'characteristicvaluechanged',
        activeListener,
      );
    }
    if (emitDisconnect) {
      options.onEvent({
        type: 'DISCONNECT',
        receivedAtMs: clock.now(),
      });
    }
    if (notifyChar) {
      await notifyChar.stopNotifications().catch(() => {});
    }
    if (server?.connected) {
      try {
        server.disconnect();
      } catch {
        /* Ignore disconnect errors on already-dropped links. */
      }
    }
  }

  function waitForQiyiReply(timeoutMs: number): Promise<boolean> {
    if (qiyiReplyReceived) return Promise.resolve(true);
    if (timeoutMs <= 0) return Promise.resolve(false);
    return new Promise<boolean>((resolve) => {
      const done = (ok: boolean) => {
        clearTimeout(timer);
        if (onQiyiReplyResolve === onReply) onQiyiReplyResolve = null;
        resolve(ok);
      };
      const onReply = () => done(true);
      const timer = setTimeout(() => done(qiyiReplyReceived), timeoutMs);
      onQiyiReplyResolve = onReply;
    });
  }

  async function reconnectGattFresh(): Promise<void> {
    if (!device.gatt) throw new Error('GATT unavailable.');
    reconnecting = true;
    try {
      if (notifyChar && activeListener) {
        notifyChar.removeEventListener(
          'characteristicvaluechanged',
          activeListener,
        );
        await notifyChar.stopNotifications().catch(() => {});
      }
      if (server?.connected) {
        try {
          server.disconnect();
        } catch {
          /* Ignore transient disconnect errors. */
        }
        await delayMs(180);
      }
      server = await device.gatt.connect();
    } finally {
      reconnecting = false;
    }
  }

  async function bindQiyiSession(
    mac: string,
    variant: QiyiHelloVariant,
  ): Promise<void> {
    if (!server) throw new Error('GATT server not connected.');
    activeQiyiVariant = variant;
    qiyiReplyReceived = false;
    const service = await server.getPrimaryService(QIYI_TIMER_SERVICE_UUID);
    writeChar = await service.getCharacteristic(QIYI_TIMER_WRITE_CHAR_UUID);
    notifyChar = await service.getCharacteristic(QIYI_TIMER_READ_CHAR_UUID);
    qiyiAssembler.reset();
    activeListener = onQiyiReadChanged;
    notifyChar.addEventListener('characteristicvaluechanged', activeListener);
    await notifyChar.startNotifications();
    const helloPackets = buildQiyiHelloPackets(deviceName, mac, variant);
    await enqueueQiyiPackets(helloPackets);
  }

  async function negotiateQiyiHello(
    mac: string,
    preferred: 'auto' | QiyiHelloVariant = 'auto',
  ): Promise<void> {
    const waitMs = options.handshakeFallbackMs ?? DEFAULT_HANDSHAKE_WAIT_MS;
    if (preferred === 'v1' || preferred === 'v2') {
      await bindQiyiSession(mac, preferred);
      return;
    }
    const cached = getSavedQiyiHelloVariant(identity, storage);
    const first: QiyiHelloVariant = cached ?? 'v1';
    const second: QiyiHelloVariant = first === 'v1' ? 'v2' : 'v1';

    await bindQiyiSession(mac, first);
    if (waitMs <= 0 || options.signal?.aborted) return;

    const gotReply = await waitForQiyiReply(waitMs);
    if (gotReply || closed || options.signal?.aborted) return;

    // Timer did not respond to the first hello variant; reconnect fresh and try the other.
    await reconnectGattFresh();
    if (closed || options.signal?.aborted) return;
    await bindQiyiSession(mac, second);
    await waitForQiyiReply(waitMs);
  }

  try {
    server = await device.gatt.connect();
    if (options.signal?.aborted) {
      await cleanup(false);
      return { ok: false, code: 'CANCELLED' };
    }

    const tryOrder: readonly BtTimerProtocol[] = isLikelyQiyiDevice(deviceName)
      ? ['qiyi', 'gan']
      : ['gan', 'qiyi'];

    let service: BtTimerServiceLike | null = null;
    let lastServiceError: unknown;
    for (const candidate of tryOrder) {
      const uuid =
        candidate === 'qiyi' ? QIYI_TIMER_SERVICE_UUID : BT_TIMER_SERVICE_UUID;
      try {
        service = await server.getPrimaryService(uuid);
        protocol = candidate;
        break;
      } catch (err) {
        lastServiceError = err;
      }
    }

    if (!service) {
      throw lastServiceError ?? new Error('No supported timer service found.');
    }

    device.addEventListener('gattserverdisconnected', onGattDisconnected);

    if (protocol === 'qiyi') {
      if (!qiyiMac && options.requestMacAddress) {
        const prompted = await options.requestMacAddress({
          deviceId: device.id,
          deviceName,
          savedMac: getSavedBtTimerMac(identity, storage),
          suggestedMac: deriveQiyiDefaultMac(deviceName),
        });
        if (options.signal?.aborted) {
          await cleanup(false);
          return { ok: false, code: 'CANCELLED' };
        }
        const normalized = prompted ? normalizeMacAddress(prompted) : null;
        if (!normalized) {
          await cleanup(false);
          return { ok: false, code: 'MAC_REQUIRED' };
        }
        qiyiMac = saveBtTimerMac(identity, normalized, storage) ?? normalized;
      }

      const mac = qiyiMac ?? deriveQiyiDefaultMac(deviceName);
      qiyiMac = mac;
      await negotiateQiyiHello(mac, 'auto');
    } else {
      notifyChar = await service.getCharacteristic(BT_TIMER_STATE_CHAR_UUID);
      try {
        ganTimeChar = await service.getCharacteristic(BT_TIMER_TIME_CHAR_UUID);
      } catch {
        ganTimeChar = null;
      }
      activeListener = onGanStateChanged;
      notifyChar.addEventListener('characteristicvaluechanged', activeListener);
      await notifyChar.startNotifications();
    }

    if (options.signal?.aborted) {
      await cleanup(false);
      return { ok: false, code: 'CANCELLED' };
    }
  } catch (error) {
    await cleanup(false);
    return {
      ok: false,
      code: classifyGattError(error),
      detail: error instanceof Error ? error.message : String(error),
    };
  }

  const handle: BtTimerHandle = {
    deviceId: device.id,
    deviceName,
    deviceMac: protocol === 'qiyi' ? (qiyiMac ?? undefined) : undefined,
    protocol,
    writeProps: describeCharProps(writeChar) || undefined,
    async getRecordedTimes(): Promise<BtTimerRecordedTimes | null> {
      if (closed || !ganTimeChar) return null;
      try {
        const data = await ganTimeChar.readValue();
        if (data.byteLength < 16) return null;
        const displayMs = parseRawTimerTime(data, 0);
        const p1 = parseRawTimerTime(data, 4);
        const p2 = parseRawTimerTime(data, 8);
        const p3 = parseRawTimerTime(data, 12);
        if (displayMs === null || p1 === null || p2 === null || p3 === null) {
          return null;
        }
        return { displayMs, previousMs: [p1, p2, p3] };
      } catch {
        return null;
      }
    },
    ...(protocol === 'qiyi'
      ? {
          async resendHello(
            rawMac: string,
            variant: 'auto' | 'v1' | 'v2' = 'auto',
          ): Promise<string | null> {
            if (closed || !device.gatt) return null;
            const normalized = normalizeMacAddress(rawMac);
            if (!normalized) return null;
            qiyiMac =
              saveBtTimerMac(identity, normalized, storage) ?? normalized;

            // Fresh GATT reconnect clears any expired handshake window on QiYi timers.
            await reconnectGattFresh();
            await negotiateQiyiHello(qiyiMac, variant);
            return qiyiMac;
          },
        }
      : {}),
    async disconnect(): Promise<void> {
      await cleanup(false);
    },
  };

  return { ok: true, handle };
}
