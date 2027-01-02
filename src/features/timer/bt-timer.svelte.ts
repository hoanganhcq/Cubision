import {
  clearSavedBtTimerMac,
  connectBluetoothTimer,
  isWebBluetoothSupported,
  type BtTimerAdapterEvent,
  type BtTimerErrorCode,
  type BtTimerHandle,
  type BtTimerMacHint,
  type BtTimerProtocol,
  type ConnectBtTimerOptions,
} from '../../adapters/bluetooth/bt-timer';
import { normalizeMacAddress } from '../../adapters/bluetooth/gan-cube';
import type { TimerSnapshot } from '../../core/timer/timer-engine';
import type { Message } from '../../ui/i18n.svelte';

export type BtTimerPadState =
  'idle' | 'hands_on' | 'ready' | 'running' | 'stopped';

export function btTimerErrorMessage(
  code: BtTimerErrorCode | null,
): Message | null {
  switch (code) {
    case 'UNSUPPORTED':
      return 'Web Bluetooth is not available. Use Chrome or Edge over HTTPS or localhost (or Bluefy on iOS).';
    case 'MAC_REQUIRED':
      return 'Could not determine timer MAC address. Connection cancelled.';
    case 'UNSUPPORTED_DEVICE':
      return 'This device does not expose a supported Bluetooth timer service (QiYi FD50 or GAN FFF0).';
    case 'IN_USE':
      return 'This timer is already connected to the other player.';
    case 'CONNECTION_FAILED':
      return 'Could not connect to the Bluetooth timer. Make sure it is powered on, Bluetooth is enabled, and no other app is connected.';
    case 'CANCELLED':
    case null:
      return null;
  }
}

export interface BluetoothTimerHooks {
  readonly getTimerSnapshot: () => Pick<TimerSnapshot, 'state'>;
  readonly isTimerReady: () => boolean;
  readonly onHandsOn: (atMs: number) => void;
  readonly onReady: (atMs: number) => void;
  readonly onHandsOff: (atMs: number) => void;
  readonly onStart: (atMs: number) => void;
  readonly onStop: (durationMs: number | null, atMs: number) => void;
  readonly onReset: (atMs: number) => void;
  readonly onDisconnect: (atMs: number) => void;
}

export class BluetoothTimerController {
  private handle: BtTimerHandle | null = null;
  private connectAbort: AbortController | null = null;
  private macResolver: ((mac: string | null) => void) | null = null;
  private reservedId: string | null = null;

  status = $state<'disconnected' | 'connecting' | 'connected'>('disconnected');
  padState = $state<BtTimerPadState>('idle');
  supported = $state(isWebBluetoothSupported());
  deviceId = $state<string | undefined>(undefined);
  deviceName = $state('');
  deviceMac = $state('');
  protocol = $state<BtTimerProtocol | null>(null);
  errorCode = $state<BtTimerErrorCode | null>(null);
  errorDetail = $state('');
  disconnectedDuringAttempt = $state(false);
  packetCount = $state(0);
  rawNotifyCount = $state(0);
  lastRawHex = $state('');
  writeProps = $state('');
  handshakeAcked = $state(false);
  lastHardwareDurationMs = $state<number | null>(null);
  lastUnknownHex = $state('');
  recentEvents = $state.raw<readonly string[]>([]);
  macPrompt = $state.raw<BtTimerMacHint | null>(null);

  constructor(
    private readonly hooks: BluetoothTimerHooks,
    private readonly connectImpl: (
      options: ConnectBtTimerOptions,
    ) => Promise<
      Awaited<ReturnType<typeof connectBluetoothTimer>>
    > = connectBluetoothTimer,
    /** Device ids in use on this page, shared by sessions that run side by side. */
    private readonly reservations?: Set<string>,
  ) {}

  private release(): void {
    if (this.reservedId !== null) this.reservations?.delete(this.reservedId);
    this.reservedId = null;
  }

  get connected(): boolean {
    return this.status === 'connected';
  }

  clearError(): void {
    this.errorCode = null;
    this.errorDetail = '';
  }

  submitMacAddress(rawMac: string): boolean {
    const normalized = normalizeMacAddress(rawMac);
    if (!normalized) return false;
    const resolver = this.macResolver;
    this.macResolver = null;
    this.macPrompt = null;
    resolver?.(normalized);
    return true;
  }

  cancelMacPrompt(): void {
    const resolver = this.macResolver;
    this.macResolver = null;
    this.macPrompt = null;
    resolver?.(null);
  }

  async updateMacAndResendHello(
    rawMac: string,
    variant: 'auto' | 'v1' | 'v2' = 'auto',
  ): Promise<boolean> {
    if (!this.handle?.resendHello) return false;
    const normalized = normalizeMacAddress(rawMac);
    if (!normalized) return false;
    this.errorDetail = '';
    try {
      const applied = await this.handle.resendHello(normalized, variant);
      if (!applied) return false;
      this.deviceMac = applied;
      return true;
    } catch (error) {
      this.errorDetail = error instanceof Error ? error.message : String(error);
      return false;
    }
  }

  async forgetMacAndDisconnect(): Promise<void> {
    if (this.deviceId || this.deviceName) {
      clearSavedBtTimerMac({ id: this.deviceId, name: this.deviceName });
    }
    await this.disconnect();
  }

  async connect(): Promise<boolean> {
    if (this.status === 'connecting') return false;
    this.supported = isWebBluetoothSupported();
    this.errorCode = null;
    this.errorDetail = '';
    this.disconnectedDuringAttempt = false;
    this.lastUnknownHex = '';

    if (this.handle) {
      await this.disconnect();
    }

    this.connectAbort?.abort();
    const abort = new AbortController();
    this.connectAbort = abort;
    this.status = 'connecting';

    const result = await this.connectImpl({
      signal: abort.signal,
      onEvent: (event) => this.handleEvent(event),
      claimDevice: (id) => {
        if (!this.reservations) return true;
        if (this.reservations.has(id)) return false;
        this.reservations.add(id);
        this.reservedId = id;
        return true;
      },
      requestMacAddress: (hint) =>
        new Promise<string | null>((resolve) => {
          this.macPrompt = hint;
          this.macResolver = resolve;
        }),
    });

    this.macPrompt = null;
    this.macResolver = null;

    if (this.connectAbort === abort) {
      this.connectAbort = null;
    }

    if (!result.ok) {
      this.release();
      this.status = 'disconnected';
      this.padState = 'idle';
      this.protocol = null;
      this.deviceMac = '';
      this.handshakeAcked = false;
      this.errorCode = result.code === 'CANCELLED' ? null : result.code;
      this.errorDetail =
        result.code === 'CANCELLED' ? '' : (result.detail ?? '');
      return false;
    }

    this.handle = result.handle;
    this.deviceId = result.handle.deviceId;
    this.deviceName = result.handle.deviceName;
    this.deviceMac = result.handle.deviceMac ?? '';
    this.writeProps = result.handle.writeProps ?? '';
    this.protocol = result.handle.protocol;
    this.status = 'connected';
    this.padState = 'idle';
    this.lastHardwareDurationMs = null;
    return true;
  }

  async disconnect(): Promise<void> {
    this.cancelMacPrompt();
    this.connectAbort?.abort();
    this.connectAbort = null;
    const active = this.handle;
    this.handle = null;
    const wasRunning = this.hooks.getTimerSnapshot().state === 'RUNNING';
    this.status = 'disconnected';
    this.padState = 'idle';
    this.deviceId = undefined;
    this.deviceName = '';
    this.deviceMac = '';
    this.writeProps = '';
    this.protocol = null;
    this.handshakeAcked = false;
    this.packetCount = 0;
    this.rawNotifyCount = 0;
    this.lastRawHex = '';
    this.recentEvents = [];
    this.errorCode = null;
    this.errorDetail = '';
    if (wasRunning) {
      this.hooks.onDisconnect(performance.now());
    }
    if (active) {
      await active.disconnect().catch(() => {});
      this.release();
    }
  }

  private recordEvent(entry: string): void {
    this.recentEvents = [...this.recentEvents.slice(-9), entry];
  }

  private handleEvent(event: BtTimerAdapterEvent): void {
    switch (event.type) {
      case 'STATE': {
        this.packetCount++;
        this.handshakeAcked = true;
        this.recordEvent(
          `STATE ${event.state}` +
            (event.rawStateByte !== undefined
              ? ` (b=${event.rawStateByte}, v=${event.rawValue ?? '-'})`
              : ''),
        );
        switch (event.state) {
          case 'HANDS_ON': {
            const changed = this.padState !== 'hands_on';
            this.padState = 'hands_on';
            if (changed && this.hooks.isTimerReady()) {
              this.hooks.onHandsOn(event.receivedAtMs);
            }
            break;
          }
          case 'GET_SET': {
            const changed = this.padState !== 'ready';
            this.padState = 'ready';
            if (changed && this.hooks.isTimerReady()) {
              this.hooks.onReady(event.receivedAtMs);
            }
            break;
          }
          case 'HANDS_OFF': {
            const changed = this.padState !== 'idle';
            this.padState = 'idle';
            if (changed) {
              this.hooks.onHandsOff(event.receivedAtMs);
            }
            break;
          }
          case 'RUNNING': {
            const changed = this.padState !== 'running';
            this.padState = 'running';
            if (changed && this.hooks.isTimerReady()) {
              this.hooks.onStart(event.receivedAtMs);
            }
            break;
          }
          case 'IDLE': {
            const changed = this.padState !== 'idle';
            this.padState = 'idle';
            if (changed) {
              this.hooks.onReset(event.receivedAtMs);
            }
            break;
          }
          case 'FINISHED':
            // Timer finished holding stop pads; keep showing solve time until physical Reset (IDLE).
            this.padState = 'stopped';
            break;
        }
        break;
      }
      case 'STOPPED': {
        this.packetCount++;
        this.handshakeAcked = true;
        this.padState = 'stopped';
        this.lastHardwareDurationMs = event.durationMs;
        this.recordEvent(`STOPPED (${event.durationMs ?? 'null'}ms)`);
        this.hooks.onStop(event.durationMs, event.receivedAtMs);
        break;
      }
      case 'RAW_NOTIFY': {
        this.rawNotifyCount++;
        this.lastRawHex = event.hex;
        break;
      }
      case 'PROTOCOL_MSG': {
        this.packetCount++;
        this.handshakeAcked = true;
        this.recordEvent(`CMD 0x${event.cmd.toString(16)} [${event.hex}]`);
        break;
      }
      case 'UNKNOWN_PACKET': {
        this.packetCount++;
        this.lastUnknownHex = event.hex;
        break;
      }
      case 'DISCONNECT': {
        const snapshot = this.hooks.getTimerSnapshot();
        const interrupted =
          snapshot.state === 'RUNNING' ||
          snapshot.state === 'INSPECTING' ||
          snapshot.state === 'HOLDING' ||
          snapshot.state === 'READY';
        this.release();
        this.handle = null;
        this.status = 'disconnected';
        this.padState = 'idle';
        this.handshakeAcked = false;
        this.disconnectedDuringAttempt = interrupted;
        if (interrupted) {
          this.hooks.onDisconnect(event.receivedAtMs);
        }
        break;
      }
    }
  }
}
