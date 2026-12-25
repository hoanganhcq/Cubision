import {
  clearSavedGanMac,
  connectGanSmartCube,
  isWebBluetoothSupported,
  normalizeMacAddress,
  preloadGanBluetooth,
  type GanAdapterErrorCode,
  type GanAdapterEvent,
  type GanDeviceHint,
  type GanSmartCubeHandle,
} from '../../adapters/bluetooth/gan-cube';
import {
  isSolvedFacelets,
  SmartScrambleTracker,
  SOLVED_FACELETS,
  type SmartScrambleSnapshot,
} from '../../core/cube/smart-cube';
import type { TimerSnapshot } from '../../core/timer/timer-engine';

const FACELETS_SYNC_TIMEOUT_MS = 4500;

export interface SmartCubeTimerHooks {
  readonly getTimerSnapshot: () => TimerSnapshot;
  readonly isTimerReady: () => boolean;
  readonly isInspectionEnabled: () => boolean;
  readonly onSmartInspect: (atMs: number) => void;
  readonly onSmartStart: (atMs: number) => void;
  readonly onSmartStop: (atMs: number) => void;
  readonly onSmartInterrupt: (atMs: number) => void;
}

export interface MacPromptRequest {
  readonly deviceId?: string | undefined;
  readonly deviceName: string;
  readonly savedMac: string | null;
}

export class SmartCubeController {
  private readonly tracker = new SmartScrambleTracker();
  private handle: GanSmartCubeHandle | null = null;
  private macResolver: ((mac: string | null) => void) | null = null;
  private syncTimer: ReturnType<typeof setTimeout> | undefined;
  private orbitQueuedMoves = 0;

  status = $state<'disconnected' | 'connecting' | 'connected'>('disconnected');
  supported = $state(isWebBluetoothSupported());
  deviceId = $state<string | undefined>(undefined);
  deviceName = $state('');
  deviceMac = $state('');
  hardwareName = $state('');
  hardwareVersion = $state('');
  softwareVersion = $state('');
  gyroSupported = $state(false);
  batteryLevel = $state<number | null>(null);
  errorCode = $state<GanAdapterErrorCode | null>(null);
  disconnectedDuringAttempt = $state(false);
  syncTimedOut = $state(false);

  scrambleState = $state.raw<SmartScrambleSnapshot>(this.tracker.getSnapshot());
  macPrompt = $state.raw<MacPromptRequest | null>(null);

  orbitBaseFacelets = $state(SOLVED_FACELETS);
  orbitSyncSeq = $state(0);
  orbitMoveSeq = $state(0);
  orbitLastMove = $state('');

  solveMoves = $state(0);
  lastSolveMoves = $state<number | null>(null);
  lastSolveDurationMs = $state<number | null>(null);

  constructor(private readonly hooks: SmartCubeTimerHooks) {}

  get connected(): boolean {
    return this.status === 'connected';
  }

  get liveFacelets(): string | null {
    return this.connected ? this.scrambleState.currentFacelets : null;
  }

  preload(): void {
    this.supported = isWebBluetoothSupported();
    if (this.supported) {
      void preloadGanBluetooth().catch(() => {});
    }
  }

  setScramble(scramble: string | null): void {
    this.scrambleState = this.tracker.setScramble(scramble ?? '');
    if (
      this.connected &&
      this.scrambleState.currentFacelets &&
      this.orbitQueuedMoves > 48 &&
      this.hooks.getTimerSnapshot().state !== 'RUNNING'
    ) {
      this.anchorOrbit(this.scrambleState.currentFacelets);
    }
  }

  async connect(): Promise<boolean> {
    if (this.status === 'connecting' || this.status === 'connected') {
      return this.status === 'connected';
    }
    this.supported = isWebBluetoothSupported();
    this.errorCode = null;
    this.disconnectedDuringAttempt = false;
    this.syncTimedOut = false;
    if (!this.supported) {
      this.errorCode = 'UNSUPPORTED';
      return false;
    }

    this.status = 'connecting';
    this.armSyncTimeout();
    let disconnectedEarly = false;

    const result = await connectGanSmartCube({
      onEvent: (event) => {
        if (event.type === 'DISCONNECT') disconnectedEarly = true;
        this.handleEvent(event);
      },
      requestMacAddress: (device) => this.promptForMac(device),
    });

    if (!result.ok || disconnectedEarly) {
      this.clearSyncTimeout();
      this.status = 'disconnected';
      if (!result.ok && result.code !== 'CANCELLED') {
        this.errorCode = result.code;
      }
      return false;
    }

    this.handle = result.handle;
    this.deviceId = result.handle.deviceId;
    this.deviceName = result.handle.deviceName;
    this.deviceMac = result.handle.deviceMac;
    this.status = 'connected';
    return true;
  }

  submitMacPrompt(macInput: string): boolean {
    const normalized = normalizeMacAddress(macInput);
    if (!normalized) return false;
    const resolve = this.macResolver;
    this.macResolver = null;
    this.macPrompt = null;
    resolve?.(normalized);
    return true;
  }

  cancelMacPrompt(): void {
    const resolve = this.macResolver;
    this.macResolver = null;
    this.macPrompt = null;
    resolve?.(null);
  }

  async resetSolved(): Promise<void> {
    if (!this.handle) return;
    await this.handle.resetSolvedState();
  }

  async refreshState(): Promise<void> {
    if (!this.handle) return;
    this.syncTimedOut = false;
    this.armSyncTimeout();
    await this.handle.requestFacelets();
    await this.handle.requestBattery();
  }

  async forgetMacAndDisconnect(): Promise<void> {
    clearSavedGanMac({ id: this.deviceId, name: this.deviceName });
    await this.disconnect();
  }

  async disconnect(): Promise<void> {
    this.cancelMacPrompt();
    this.clearSyncTimeout();
    const active = this.handle;
    this.handle = null;
    if (active) {
      await active.disconnect();
    }
    this.resetConnectionState();
  }

  destroy(): void {
    void this.disconnect();
  }

  private promptForMac(device: GanDeviceHint): Promise<string | null> {
    this.clearSyncTimeout();
    return new Promise<string | null>((resolve) => {
      this.macResolver = (value) => {
        if (value !== null) this.armSyncTimeout();
        resolve(value);
      };
      this.macPrompt = {
        deviceId: device.id,
        deviceName: device.name?.trim() || 'GAN Smart Cube',
        savedMac: device.savedMac,
      };
    });
  }

  private armSyncTimeout(): void {
    this.clearSyncTimeout();
    this.syncTimer = setTimeout(() => {
      if (
        this.status === 'connected' &&
        this.scrambleState.currentFacelets === null
      ) {
        this.syncTimedOut = true;
      }
    }, FACELETS_SYNC_TIMEOUT_MS);
  }

  private clearSyncTimeout(): void {
    if (this.syncTimer !== undefined) {
      clearTimeout(this.syncTimer);
      this.syncTimer = undefined;
    }
  }

  private anchorOrbit(facelets: string): void {
    this.orbitBaseFacelets = facelets;
    this.orbitQueuedMoves = 0;
    this.orbitSyncSeq += 1;
  }

  private handleEvent(event: GanAdapterEvent): void {
    switch (event.type) {
      case 'FACELETS': {
        this.clearSyncTimeout();
        this.syncTimedOut = false;
        const timerSnap = this.hooks.getTimerSnapshot();
        const previousFacelets = this.scrambleState.currentFacelets;
        this.scrambleState = this.tracker.syncFacelets(event.facelets);
        if (
          previousFacelets === null ||
          (previousFacelets !== event.facelets && timerSnap.state !== 'RUNNING')
        ) {
          this.anchorOrbit(event.facelets);
        }
        if (timerSnap.state === 'RUNNING' && isSolvedFacelets(event.facelets)) {
          if (previousFacelets !== event.facelets) {
            this.anchorOrbit(event.facelets);
          }
          this.finishSmartSolve(event.receivedAtMs);
        }
        return;
      }
      case 'MOVE': {
        this.clearSyncTimeout();
        this.syncTimedOut = false;
        const timerSnap = this.hooks.getTimerSnapshot();
        const wasPhase = this.scrambleState.phase;
        const outcome = this.tracker.applyMove(event.move);
        this.scrambleState = outcome.snapshot;

        this.orbitLastMove = event.move;
        this.orbitMoveSeq += 1;
        this.orbitQueuedMoves += 1;

        if (timerSnap.state === 'RUNNING') {
          this.solveMoves += 1;
          if (outcome.isSolved) {
            this.finishSmartSolve(event.receivedAtMs);
          }
          return;
        }

        if (timerSnap.state === 'INSPECTING') {
          this.solveMoves = 1;
          this.lastSolveMoves = null;
          this.lastSolveDurationMs = null;
          this.hooks.onSmartStart(event.receivedAtMs);
          if (
            outcome.isSolved &&
            this.hooks.getTimerSnapshot().state === 'RUNNING'
          ) {
            this.finishSmartSolve(event.receivedAtMs);
          }
          return;
        }

        if (
          (timerSnap.state === 'IDLE' || timerSnap.state === 'STOPPED') &&
          !timerSnap.needsReview &&
          this.hooks.isTimerReady()
        ) {
          if (wasPhase === 'READY') {
            this.solveMoves = 1;
            this.lastSolveMoves = null;
            this.lastSolveDurationMs = null;
            this.hooks.onSmartStart(event.receivedAtMs);
            return;
          }
          if (outcome.justMatchedScramble && this.hooks.isInspectionEnabled()) {
            this.hooks.onSmartInspect(event.receivedAtMs);
          }
        }
        return;
      }
      case 'BATTERY':
        this.batteryLevel = event.level;
        return;
      case 'HARDWARE':
        this.hardwareName = event.hardwareName;
        this.hardwareVersion = event.hardwareVersion;
        this.softwareVersion = event.softwareVersion;
        this.gyroSupported = event.gyroSupported;
        return;
      case 'DISCONNECT': {
        this.clearSyncTimeout();
        this.handle = null;
        const timerSnap = this.hooks.getTimerSnapshot();
        const midAttempt =
          timerSnap.state === 'RUNNING' ||
          timerSnap.state === 'INSPECTING' ||
          timerSnap.state === 'HOLDING' ||
          timerSnap.state === 'READY';
        this.resetConnectionState();
        if (midAttempt) {
          this.disconnectedDuringAttempt = true;
          this.hooks.onSmartInterrupt(event.receivedAtMs);
        }
        return;
      }
    }
  }

  private finishSmartSolve(atMs: number): void {
    const moves = this.solveMoves;
    this.hooks.onSmartStop(atMs);
    const after = this.hooks.getTimerSnapshot();
    if (after.state === 'STOPPED') {
      this.lastSolveMoves = moves;
      this.lastSolveDurationMs = after.durationMs;
    }
  }

  private resetConnectionState(): void {
    this.status = 'disconnected';
    this.deviceId = undefined;
    this.deviceName = '';
    this.deviceMac = '';
    this.hardwareName = '';
    this.hardwareVersion = '';
    this.softwareVersion = '';
    this.gyroSupported = false;
    this.batteryLevel = null;
    this.syncTimedOut = false;
    this.orbitQueuedMoves = 0;
    this.scrambleState = this.tracker.resetDisconnected();
  }
}
