import type { GanCubeCommand, GanCubeEvent } from 'gan-web-bluetooth';
import type { CubeQuaternion } from '../../core/cube/smart-cube';
import type { MonotonicClock } from '../../core/timer/timer-engine';

const MAC_STORAGE_KEY = 'cubision:gan-mac-v1';

export type GanAdapterErrorCode =
  | 'UNSUPPORTED'
  | 'CANCELLED'
  | 'MAC_REQUIRED'
  | 'UNSUPPORTED_DEVICE'
  | 'CONNECTION_FAILED';

export type GanAdapterEvent =
  | {
      readonly type: 'FACELETS';
      readonly facelets: string;
      readonly serial: number;
      readonly receivedAtMs: number;
    }
  | {
      readonly type: 'MOVE';
      readonly move: string;
      readonly serial: number;
      readonly cubeTimestamp: number | null;
      readonly receivedAtMs: number;
    }
  | {
      readonly type: 'BATTERY';
      readonly level: number;
      readonly receivedAtMs: number;
    }
  | {
      readonly type: 'HARDWARE';
      readonly hardwareName: string;
      readonly hardwareVersion: string;
      readonly softwareVersion: string;
      readonly gyroSupported: boolean;
      readonly receivedAtMs: number;
    }
  | {
      readonly type: 'GYRO';
      readonly quaternion: CubeQuaternion;
      readonly receivedAtMs: number;
    }
  | {
      readonly type: 'DISCONNECT';
      readonly receivedAtMs: number;
    };

export interface GanSmartCubeHandle {
  readonly deviceId?: string | undefined;
  readonly deviceName: string;
  readonly deviceMac: string;
  requestFacelets(): Promise<void>;
  requestBattery(): Promise<void>;
  resetSolvedState(): Promise<void>;
  disconnect(): Promise<void>;
}

export type GanConnectResult =
  | { readonly ok: true; readonly handle: GanSmartCubeHandle }
  | {
      readonly ok: false;
      readonly code: GanAdapterErrorCode;
      readonly detail?: string | undefined;
    };

export interface GanDeviceHint {
  readonly id?: string | undefined;
  readonly name?: string | undefined;
  readonly savedMac: string | null;
}

export interface GanDeviceIdentity {
  readonly gatt?: { disconnect(): void } | undefined;
  readonly id?: string | undefined;
  readonly name?: string | undefined;
}

export interface GanEventStream {
  subscribe(next: (event: GanCubeEvent) => void): { unsubscribe(): void };
}

export interface GanConnectionLike {
  readonly deviceName: string;
  readonly deviceMAC: string;
  readonly events$: GanEventStream;
  sendCubeCommand(command: GanCubeCommand): Promise<void>;
  disconnect(): Promise<void>;
}

export type GanMacProvider = (
  device: GanDeviceIdentity,
  isFallbackCall?: boolean,
) => Promise<string | null>;

export type GanConnectStage = 'selecting' | 'pairing';

export interface ConnectGanOptions {
  /** Called once after selection and before GAN opens GATT. Throw to reject. */
  readonly claimDevice?: (id: string) => void;
  readonly signal?: AbortSignal;
  readonly onEvent: (event: GanAdapterEvent) => void;
  readonly onStage?:
    ((stage: GanConnectStage, device?: GanDeviceIdentity) => void) | undefined;
  readonly requestMacAddress: (device: GanDeviceHint) => Promise<string | null>;
  readonly clock?: MonotonicClock;
  readonly storage?: Pick<Storage, 'getItem' | 'setItem'> | null;
  readonly settleDelayMs?: number | undefined;
  readonly faceletsRetryMs?: number | undefined;
  readonly connectImpl?: (
    provider?: GanMacProvider,
  ) => Promise<GanConnectionLike>;
}

export function isWebBluetoothSupported(): boolean {
  if (
    typeof window === 'undefined' ||
    !window.isSecureContext ||
    typeof navigator === 'undefined' ||
    !('bluetooth' in navigator)
  ) {
    return false;
  }
  const bt: unknown = navigator.bluetooth;
  return (
    typeof bt === 'object' &&
    bt !== null &&
    'requestDevice' in bt &&
    typeof bt.requestDevice === 'function'
  );
}

export function normalizeMacAddress(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const compact = trimmed.replace(/[:\-\s.]/g, '');
  if (!/^[0-9a-fA-F]{12}$/.test(compact)) return null;
  const pairs: string[] = [];
  for (let i = 0; i < 12; i += 2) {
    pairs.push(compact.slice(i, i + 2).toUpperCase());
  }
  return pairs.join(':');
}

function defaultStorage(): Pick<Storage, 'getItem' | 'setItem'> | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

function readMacMap(
  storage: Pick<Storage, 'getItem' | 'setItem'> | null,
): Record<string, string> {
  if (!storage) return {};
  try {
    const raw = storage.getItem(MAC_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed))
      return {};
    const clean: Record<string, string> = {};
    for (const [key, val] of Object.entries(parsed)) {
      if (
        key &&
        key !== '__proto__' &&
        key !== 'constructor' &&
        key !== 'prototype' &&
        typeof val === 'string'
      ) {
        const normalized = normalizeMacAddress(val);
        if (normalized) clean[key] = normalized;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

function writeMacMap(
  storage: Pick<Storage, 'getItem' | 'setItem'> | null,
  map: Record<string, string>,
): void {
  if (!storage) return;
  try {
    storage.setItem(MAC_STORAGE_KEY, JSON.stringify(map));
  } catch {
    /* Optional convenience cache; never block Bluetooth usage on quota/privacy errors. */
  }
}

function macKeys(device: GanDeviceIdentity): string[] {
  const keys: string[] = [];
  if (device.id) keys.push(`id:${device.id}`);
  if (device.name) keys.push(`name:${device.name.trim()}`);
  return keys;
}

export function getSavedGanMac(
  device: GanDeviceIdentity,
  storage = defaultStorage(),
): string | null {
  const map = readMacMap(storage);
  for (const key of macKeys(device)) {
    const found = map[key];
    if (found) return found;
  }
  return null;
}

export function saveGanMac(
  device: GanDeviceIdentity,
  mac: string,
  storage = defaultStorage(),
): string | null {
  const normalized = normalizeMacAddress(mac);
  if (!normalized) return null;
  const keys = macKeys(device);
  if (!keys.length) return normalized;
  const map = readMacMap(storage);
  for (const key of keys) map[key] = normalized;
  writeMacMap(storage, map);
  return normalized;
}

export function clearSavedGanMac(
  device: GanDeviceIdentity,
  storage = defaultStorage(),
): void {
  const keys = macKeys(device);
  if (!keys.length) return;
  const map = readMacMap(storage);
  let changed = false;
  for (const key of keys) {
    if (key in map) {
      delete map[key];
      changed = true;
    }
  }
  if (changed) writeMacMap(storage, map);
}

let preloadedModule: Promise<typeof import('gan-web-bluetooth')> | null = null;

/** Preload the lazy chunk ahead of the user-gesture click to preserve Web Bluetooth transient activation. */
export function preloadGanBluetooth(): Promise<
  typeof import('gan-web-bluetooth')
> {
  preloadedModule ??= import('gan-web-bluetooth');
  return preloadedModule;
}

function classifyConnectError(
  error: unknown,
  cancelledByMacPrompt: boolean,
): { code: GanAdapterErrorCode; detail?: string } {
  if (cancelledByMacPrompt) return { code: 'CANCELLED' };
  const name = error instanceof DOMException ? error.name : '';
  const message = error instanceof Error ? error.message : String(error);
  if (
    name === 'NotFoundError' ||
    /User cancelled|cancelled the requestDevice/i.test(message)
  ) {
    return { code: 'CANCELLED' };
  }
  if (/MAC address/i.test(message)) {
    return { code: 'MAC_REQUIRED', detail: message };
  }
  if (/target BLE services|unsupported cube/i.test(message)) {
    return { code: 'UNSUPPORTED_DEVICE', detail: message };
  }
  return { code: 'CONNECTION_FAILED', detail: message };
}

export async function connectGanSmartCube(
  options: ConnectGanOptions,
): Promise<GanConnectResult> {
  const clock: MonotonicClock = options.clock ?? {
    now: () => performance.now(),
  };
  const storage =
    options.storage === undefined ? defaultStorage() : options.storage;

  if (!options.connectImpl && !isWebBluetoothSupported()) {
    return { ok: false, code: 'UNSUPPORTED' };
  }

  let cancelledByMacPrompt = false;
  let selectedDevice: GanDeviceIdentity = {};
  let pendingManualMac: string | null = null;
  let announcedPairing = false;
  let selectedGatt: { disconnect(): void } | undefined;
  // A name fallback is ambiguous when two GAN devices advertise the same name.
  const cacheIdentity = (name = selectedDevice.name): GanDeviceIdentity =>
    options.claimDevice
      ? { id: selectedDevice.id }
      : { id: selectedDevice.id, name };

  const macProvider: GanMacProvider = async (device, isFallbackCall) => {
    options.signal?.throwIfAborted();
    if (!announcedPairing && options.claimDevice) {
      if (!device.id) throw new Error('Missing Bluetooth device ID');
      options.claimDevice(device.id);
      selectedGatt = device.gatt;
    }
    selectedDevice = { id: device.id, name: device.name };
    if (!announcedPairing) {
      announcedPairing = true;
      options.onStage?.('pairing', selectedDevice);
    }
    const saved = getSavedGanMac(cacheIdentity(), storage);
    if (!isFallbackCall) {
      return saved;
    }
    const entered = await options.requestMacAddress({
      id: device.id,
      name: device.name,
      savedMac: saved,
    });
    if (entered === null) {
      cancelledByMacPrompt = true;
      return null;
    }
    const normalized = normalizeMacAddress(entered);
    if (!normalized) return null;
    // Defer persisting manual MAC until a valid decrypted BLE event confirms the key is right.
    pendingManualMac = normalized;
    return normalized;
  };

  try {
    const connectFn =
      options.connectImpl ?? (await preloadGanBluetooth()).connectGanCube;
    options.signal?.throwIfAborted();
    options.onStage?.('selecting');
    const conn = await connectFn(macProvider);
    if (options.signal?.aborted) {
      await conn.disconnect();
      return { ok: false, code: 'CANCELLED' };
    }
    if (!announcedPairing) {
      announcedPairing = true;
      options.onStage?.('pairing', {
        id: selectedDevice.id,
        name: conn.deviceName || selectedDevice.name,
      });
    }

    const deviceIdentity = cacheIdentity(
      conn.deviceName || selectedDevice.name,
    );

    // Auto-persist immediately only when discovered via BLE advertisement (not unverified manual input).
    const autoMac = normalizeMacAddress(conn.deviceMAC);
    if (!pendingManualMac && autoMac && autoMac !== '00:00:00:00:00:00') {
      saveGanMac(deviceIdentity, autoMac, storage);
    }

    let closed = false;
    let verifiedDecryption = false;
    let receivedFacelets = false;
    let receivedBattery = false;
    let retryTimer: ReturnType<typeof setInterval> | undefined;

    const clearRetryTimer = (): void => {
      if (retryTimer !== undefined) {
        clearInterval(retryTimer);
        retryTimer = undefined;
      }
    };

    const markVerified = (): void => {
      if (verifiedDecryption) return;
      verifiedDecryption = true;
      const confirmedMac =
        pendingManualMac ??
        (autoMac && autoMac !== '00:00:00:00:00:00' ? autoMac : null);
      if (confirmedMac) {
        saveGanMac(deviceIdentity, confirmedMac, storage);
      }
    };

    const subscription = conn.events$.subscribe((raw: GanCubeEvent) => {
      const receivedAtMs = clock.now();
      if (closed) return;
      switch (raw.type) {
        case 'FACELETS':
          receivedFacelets = true;
          markVerified();
          if (receivedBattery) clearRetryTimer();
          options.onEvent({
            type: 'FACELETS',
            facelets: raw.facelets,
            serial: raw.serial,
            receivedAtMs,
          });
          break;
        case 'MOVE':
          markVerified();
          options.onEvent({
            type: 'MOVE',
            move: raw.move,
            serial: raw.serial,
            cubeTimestamp: raw.cubeTimestamp,
            receivedAtMs,
          });
          break;
        case 'BATTERY':
          receivedBattery = true;
          markVerified();
          if (receivedFacelets) clearRetryTimer();
          options.onEvent({
            type: 'BATTERY',
            level: raw.batteryLevel,
            receivedAtMs,
          });
          break;
        case 'HARDWARE':
          markVerified();
          options.onEvent({
            type: 'HARDWARE',
            hardwareName: (raw.hardwareName ?? '').replace(/\0/g, '').trim(),
            hardwareVersion: raw.hardwareVersion ?? '',
            softwareVersion: raw.softwareVersion ?? '',
            gyroSupported: Boolean(raw.gyroSupported),
            receivedAtMs,
          });
          break;
        case 'DISCONNECT':
          clearRetryTimer();
          if (!closed) {
            closed = true;
            subscription.unsubscribe();
            options.onEvent({ type: 'DISCONNECT', receivedAtMs });
          }
          break;
        case 'GYRO':
          markVerified();
          options.onEvent({
            type: 'GYRO',
            quaternion: raw.quaternion,
            receivedAtMs,
          });
          break;
      }
    });

    let commandQueue: Promise<void> = Promise.resolve();
    const sendSafe = (command: GanCubeCommand): Promise<void> => {
      commandQueue = commandQueue
        .then(async () => {
          if (closed) return;
          await conn.sendCubeCommand(command);
        })
        .catch(() => {
          /* Transient BLE GATT write contention should not crash UI handlers. */
        });
      return commandQueue;
    };

    const abort = () => {
      if (closed) return;
      closed = true;
      clearRetryTimer();
      subscription.unsubscribe();
      void conn.disconnect().catch(() => {});
    };
    options.signal?.addEventListener('abort', abort, { once: true });
    const settleMs = options.settleDelayMs ?? (options.connectImpl ? 0 : 60);
    if (settleMs > 0) {
      await new Promise((r) => setTimeout(r, settleMs));
    }

    // Initial state sync sequence: serialized over BLE GATT so writes never collide.
    await sendSafe({ type: 'REQUEST_FACELETS' });
    options.signal?.removeEventListener('abort', abort);
    if (closed) return { ok: false, code: 'CANCELLED' };
    void sendSafe({ type: 'REQUEST_HARDWARE' });
    void sendSafe({ type: 'REQUEST_BATTERY' });

    // Retry REQUEST_FACELETS if the first write right after startNotifications() was ignored by firmware.
    const retryIntervalMs =
      options.faceletsRetryMs ?? (options.connectImpl ? 0 : 850);
    if (retryIntervalMs > 0 && (!receivedFacelets || !receivedBattery)) {
      let attempts = 0;
      retryTimer = setInterval(() => {
        attempts += 1;
        if (closed || (receivedFacelets && receivedBattery) || attempts > 6) {
          clearRetryTimer();
          return;
        }
        if (!receivedFacelets) void sendSafe({ type: 'REQUEST_FACELETS' });
        if (!receivedBattery) void sendSafe({ type: 'REQUEST_BATTERY' });
      }, retryIntervalMs);
    }

    const handle: GanSmartCubeHandle = {
      deviceId: selectedDevice.id,
      deviceName: conn.deviceName,
      deviceMac: conn.deviceMAC,
      requestFacelets: () => sendSafe({ type: 'REQUEST_FACELETS' }),
      requestBattery: () => sendSafe({ type: 'REQUEST_BATTERY' }),
      resetSolvedState: async () => {
        await sendSafe({ type: 'REQUEST_RESET' });
        await sendSafe({ type: 'REQUEST_FACELETS' });
      },
      disconnect: async () => {
        clearRetryTimer();
        if (closed) return;
        await conn.disconnect().catch(() => {});
        if (!closed) {
          closed = true;
          subscription.unsubscribe();
          options.onEvent({ type: 'DISCONNECT', receivedAtMs: clock.now() });
        }
      },
    };

    return { ok: true, handle };
  } catch (error) {
    selectedGatt?.disconnect();
    return {
      ok: false,
      ...classifyConnectError(error, cancelledByMacPrompt),
    };
  }
}
