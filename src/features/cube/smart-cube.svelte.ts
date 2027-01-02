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
  ganGyroToSceneQuaternion,
  IDENTITY_QUATERNION,
  isSolvedFacelets,
  relativeGyroQuaternion,
  SmartScrambleTracker,
  SOLVED_FACELETS,
  type CubeQuaternion,
  type SmartScrambleSnapshot,
} from '../../core/cube/smart-cube';
import type { TimerSnapshot } from '../../core/timer/timer-engine';
import {
  analyzeCfop,
  type CfopFrame,
  type CfopResult,
} from '../../core/cube/cfop';
import {
  ReconstructionRecorder,
  type GyroStatus,
  type Reconstruction,
  type RecordingFailure,
} from '../../core/cube/reconstruction';

const FACELETS_SYNC_TIMEOUT_MS = 4500;
const POST_SOLVE_PLUS2_WINDOW_MS = 450;

export interface SmartCubeTimerHooks {
  readonly getTimerSnapshot: () => TimerSnapshot;
  readonly isTimerReady: () => boolean;
  readonly isInspectionEnabled: () => boolean;
  readonly onSmartInspect: (atMs: number) => void;
  readonly onSmartStart: (atMs: number) => void;
  readonly onSmartStop: (atMs: number) => void;
  readonly onSmartPostSolvePlus2?: () => void;
  /**
   * Optional hook for cube navigation gestures while STOPPED (after the
   * post-solve +2 overshoot window). Returning true suppresses scramble
   * ready/inspection transitions for that move.
   */
  readonly onPostSolveMove?: (move: string, atMs: number) => boolean;
  readonly onSmartInterrupt: (atMs: number) => void;
  /** Reconstruction recording: off, moves only, or moves + gyro. */
  readonly getReconstructionMode?: () => 'off' | 'moves' | 'gyro';
}

export type ReconstructionNotice =
  | {
      readonly kind: 'ready';
      readonly solveId: string;
      readonly gyroStatus: GyroStatus;
      readonly moves: number;
    }
  | { readonly kind: 'failed'; readonly reason: RecordingFailure };

export interface MacPromptRequest {
  readonly deviceId?: string | undefined;
  readonly deviceName: string;
  readonly savedMac: string | null;
}

export type LiveCubeRenderEvent =
  | { readonly type: 'sync'; readonly facelets: string }
  | { readonly type: 'move'; readonly move: string };

export class SmartCubeController {
  lastCfop = $state.raw<CfopResult | null>(null);
  lastCfopSkipped = $state(false);
  private cfopFrames: CfopFrame[] = [];
  private cfopStartMs = 0;
  private readonly recorder = new ReconstructionRecorder();
  private stopAtMs: number | null = null;
  private stopSource: 'MOVE' | 'FACELETS' = 'MOVE';
  /** Outcome of the last recording; `ready` only means captured, not saved. */
  lastReconstruction = $state.raw<ReconstructionNotice | null>(null);
  private lastSolveFinishedAtMs: number | null = null;
  private postSolvePlus2Applied = false;
  private readonly tracker = new SmartScrambleTracker();
  private handle: GanSmartCubeHandle | null = null;
  private macResolver: ((mac: string | null) => void) | null = null;
  private syncTimer: ReturnType<typeof setTimeout> | undefined;
  private orbitQueuedMoves = 0;
  private gyroHomeScene: CubeQuaternion | null = null;
  private lastRawSceneQuat: CubeQuaternion | null = null;
  private currentGyroTarget: CubeQuaternion = IDENTITY_QUATERNION;
  private gyroListeners: ((q: CubeQuaternion) => void)[] = [];
  private liveCubeListeners: ((ev: LiveCubeRenderEvent) => void)[] = [];

  status = $state<'disconnected' | 'connecting' | 'connected'>('disconnected');
  connectStage = $state<'idle' | 'selecting' | 'pairing' | 'mac'>('idle');
  pendingDeviceName = $state('');
  supported = $state(isWebBluetoothSupported());
  deviceId = $state<string | undefined>(undefined);
  deviceName = $state('');
  deviceMac = $state('');
  hardwareName = $state('');
  hardwareVersion = $state('');
  softwareVersion = $state('');
  gyroSupported = $state(false);
  gyroActive = $state(false);
  gyroEnabled = $state(true);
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
  lastMoveText = $state('');
  packetCount = $state(0);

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

  get gyroQuaternion(): CubeQuaternion {
    return this.currentGyroTarget;
  }

  subscribeGyro(listener: (quaternion: CubeQuaternion) => void): () => void {
    this.gyroListeners = [...this.gyroListeners, listener];
    listener(this.currentGyroTarget);
    return () => {
      this.gyroListeners = this.gyroListeners.filter((fn) => fn !== listener);
    };
  }

  subscribeLiveCube(
    listener: (event: LiveCubeRenderEvent) => void,
  ): () => void {
    this.liveCubeListeners = [...this.liveCubeListeners, listener];
    listener({
      type: 'sync',
      facelets: this.scrambleState.currentFacelets ?? SOLVED_FACELETS,
    });
    return () => {
      this.liveCubeListeners = this.liveCubeListeners.filter(
        (fn) => fn !== listener,
      );
    };
  }

  private emitLiveCube(event: LiveCubeRenderEvent): void {
    for (const listener of this.liveCubeListeners) {
      listener(event);
    }
  }

  gyroResetRevision = $state(0);

  resetGyro(): void {
    this.gyroResetRevision++;
    this.gyroHomeScene = this.lastRawSceneQuat;
    this.emitGyroTarget(IDENTITY_QUATERNION);
  }

  setGyroEnabled(enabled: boolean): void {
    this.gyroEnabled = enabled;
    if (!enabled) {
      this.emitGyroTarget(IDENTITY_QUATERNION);
    } else if (this.lastRawSceneQuat) {
      this.gyroHomeScene ??= this.lastRawSceneQuat;
      this.emitGyroTarget(
        relativeGyroQuaternion(this.gyroHomeScene, this.lastRawSceneQuat),
      );
    }
  }

  private emitGyroTarget(next: CubeQuaternion): void {
    this.currentGyroTarget = next;
    for (const listener of this.gyroListeners) {
      listener(next);
    }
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
    this.connectStage = 'selecting';
    this.pendingDeviceName = '';
    this.armSyncTimeout();
    let disconnectedEarly = false;

    const result = await connectGanSmartCube({
      onStage: (stage, device) => {
        if (device?.name?.trim()) {
          this.pendingDeviceName = device.name.trim();
        }
        if (this.macPrompt === null) {
          this.connectStage = stage;
        }
      },
      onEvent: (event) => {
        if (event.type === 'DISCONNECT') disconnectedEarly = true;
        this.handleEvent(event);
      },
      requestMacAddress: (device) => this.promptForMac(device),
    });

    if (!result.ok || disconnectedEarly) {
      this.clearSyncTimeout();
      this.status = 'disconnected';
      this.connectStage = 'idle';
      this.pendingDeviceName = '';
      if (!result.ok && result.code !== 'CANCELLED') {
        this.errorCode = result.code;
      }
      return false;
    }

    this.handle = result.handle;
    this.deviceId = result.handle.deviceId;
    this.deviceName = result.handle.deviceName;
    this.deviceMac = result.handle.deviceMac;
    this.connectStage = 'idle';
    this.pendingDeviceName = '';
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
    const label = device.name?.trim() || 'GAN Smart Cube';
    this.pendingDeviceName = label;
    this.connectStage = 'mac';
    return new Promise<string | null>((resolve) => {
      this.macResolver = (value) => {
        if (value !== null) {
          this.connectStage = 'pairing';
          this.armSyncTimeout();
        }
        resolve(value);
      };
      this.macPrompt = {
        deviceId: device.id,
        deviceName: label,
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
    this.emitLiveCube({ type: 'sync', facelets });
  }

  private handleEvent(event: GanAdapterEvent): void {
    if (event.type !== 'DISCONNECT') {
      this.packetCount += 1;
    }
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
        if (timerSnap.state === 'RUNNING')
          this.recorder.checkSync(event.facelets);
        if (timerSnap.state === 'RUNNING' && isSolvedFacelets(event.facelets)) {
          if (previousFacelets !== event.facelets) {
            this.anchorOrbit(event.facelets);
          }
          this.finishSmartSolve(event.receivedAtMs, 'FACELETS');
        }
        return;
      }
      case 'MOVE': {
        this.clearSyncTimeout();
        this.syncTimedOut = false;
        const timerSnap = this.hooks.getTimerSnapshot();
        const wasPhase = this.scrambleState.phase;
        const beforeFacelets = this.scrambleState.currentFacelets;
        const outcome = this.tracker.applyMove(event.move);
        this.scrambleState = outcome.snapshot;
        const starting =
          timerSnap.state === 'INSPECTING' ||
          ((timerSnap.state === 'IDLE' || timerSnap.state === 'STOPPED') &&
            wasPhase === 'READY' &&
            !timerSnap.needsReview &&
            this.hooks.isTimerReady());
        if (starting) {
          this.lastCfop = null;
          this.lastCfopSkipped = false;
          this.cfopStartMs = event.receivedAtMs;
          this.cfopFrames = beforeFacelets
            ? [{ facelets: beforeFacelets, atMs: event.receivedAtMs }]
            : [];
          this.startRecording(beforeFacelets, event.receivedAtMs);
        }
        if (starting || timerSnap.state === 'RUNNING') {
          this.recorder.addMove(event.move, event.receivedAtMs);
          if (outcome.snapshot.currentFacelets)
            this.recorder.checkSync(outcome.snapshot.currentFacelets);
          else this.recorder.fail('RESYNC');
        }
        if (
          (starting || timerSnap.state === 'RUNNING') &&
          outcome.snapshot.currentFacelets
        ) {
          this.cfopFrames.push({
            facelets: outcome.snapshot.currentFacelets,
            atMs: event.receivedAtMs,
          });
        }

        this.lastMoveText = event.move;
        this.orbitLastMove = event.move;
        this.orbitMoveSeq += 1;
        this.orbitQueuedMoves += 1;
        // Commit timing before notifying synchronous render subscribers.
        try {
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
            this.lastSolveFinishedAtMs = null;
            this.postSolvePlus2Applied = false;
            this.hooks.onSmartStart(event.receivedAtMs);
            this.cancelRecordingUnlessRunning();
            if (
              outcome.isSolved &&
              this.hooks.getTimerSnapshot().state === 'RUNNING'
            ) {
              this.finishSmartSolve(event.receivedAtMs);
            }
            return;
          }

          if (
            timerSnap.state === 'STOPPED' &&
            !timerSnap.needsReview &&
            !outcome.isSolved &&
            this.lastSolveFinishedAtMs !== null &&
            !this.postSolvePlus2Applied &&
            event.receivedAtMs - this.lastSolveFinishedAtMs >= 0 &&
            event.receivedAtMs - this.lastSolveFinishedAtMs <=
              POST_SOLVE_PLUS2_WINDOW_MS
          ) {
            this.postSolvePlus2Applied = true;
            this.hooks.onSmartPostSolvePlus2?.();
          } else if (
            (timerSnap.state === 'STOPPED' || timerSnap.state === 'IDLE') &&
            !timerSnap.needsReview &&
            (timerSnap.state === 'IDLE' ||
              this.lastSolveFinishedAtMs === null ||
              event.receivedAtMs - this.lastSolveFinishedAtMs >
                POST_SOLVE_PLUS2_WINDOW_MS) &&
            this.hooks.onPostSolveMove?.(event.move, event.receivedAtMs)
          ) {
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
              this.lastSolveFinishedAtMs = null;
              this.postSolvePlus2Applied = false;
              this.hooks.onSmartStart(event.receivedAtMs);
              this.cancelRecordingUnlessRunning();
              return;
            }
            if (
              outcome.justMatchedScramble &&
              this.hooks.isInspectionEnabled()
            ) {
              this.hooks.onSmartInspect(event.receivedAtMs);
            }
          }
          return;
        } finally {
          this.emitLiveCube({ type: 'move', move: event.move });
        }
      }
      case 'BATTERY':
        this.batteryLevel = event.level;
        return;
      case 'HARDWARE':
        this.hardwareName = event.hardwareName;
        this.hardwareVersion = event.hardwareVersion;
        this.softwareVersion = event.softwareVersion;
        this.gyroSupported = this.gyroSupported || event.gyroSupported;
        return;
      case 'GYRO': {
        const scene = ganGyroToSceneQuaternion(event.quaternion);
        this.lastRawSceneQuat = scene;
        if (!this.gyroActive) {
          this.gyroActive = true;
          this.gyroSupported = true;
        }
        this.gyroHomeScene ??= scene;
        if (this.recorder.recording) {
          if (this.hooks.getTimerSnapshot().state === 'RUNNING')
            this.recorder.addGyro(
              relativeGyroQuaternion(this.gyroHomeScene, scene),
              event.receivedAtMs,
            );
          else this.recorder.cancel();
        }
        if (!this.gyroEnabled) return;
        this.emitGyroTarget(relativeGyroQuaternion(this.gyroHomeScene, scene));
        return;
      }
      case 'DISCONNECT': {
        this.clearSyncTimeout();
        this.handle = null;
        const timerSnap = this.hooks.getTimerSnapshot();
        const midAttempt =
          timerSnap.state === 'RUNNING' ||
          timerSnap.state === 'INSPECTING' ||
          timerSnap.state === 'HOLDING' ||
          timerSnap.state === 'READY';
        this.recorder.cancel();
        this.resetConnectionState();
        if (midAttempt) {
          this.disconnectedDuringAttempt = true;
          this.hooks.onSmartInterrupt(event.receivedAtMs);
        }
        return;
      }
    }
  }

  private finishSmartSolve(
    atMs: number,
    source: 'MOVE' | 'FACELETS' = 'MOVE',
  ): void {
    const handledAtMs = performance.now();
    const moves = this.solveMoves;
    this.stopAtMs = atMs;
    this.stopSource = source;
    this.hooks.onSmartStop(atMs);
    // Not claimed by takeReconstruction (e.g. needs review): drop it.
    if (this.recorder.recording) {
      this.recorder.cancel();
      this.lastReconstruction = null;
    }
    this.stopAtMs = null;
    const after = this.hooks.getTimerSnapshot();
    if (after.state === 'STOPPED') {
      this.lastSolveMoves = moves;
      this.lastSolveDurationMs = after.durationMs;
      this.lastSolveFinishedAtMs = atMs;
      this.postSolvePlus2Applied = false;
      this.lastCfop =
        source === 'MOVE'
          ? analyzeCfop(this.cfopFrames, this.cfopStartMs, atMs)
          : null;
      this.lastCfopSkipped = this.lastCfop === null;
      this.cfopFrames = [];
      // Bounded local diagnostic: no cube identifiers, network or DB writes.
      performance.clearMeasures('cubision.smart-stop');
      performance.measure('cubision.smart-stop', {
        start: Math.min(atMs, handledAtMs),
        end: performance.now(),
        detail: {
          source,
          receivedAtMs: atMs,
          handledAtMs,
          durationMs: after.durationMs,
        },
      });
    }
  }

  /**
   * Called synchronously while the stopped result is being saved, so the
   * record can join the solve's own transaction. Returns nothing on failure.
   */
  takeReconstruction(
    solveId: string,
    createdAt: string,
  ): Reconstruction | undefined {
    if (!this.recorder.recording || this.stopAtMs === null) return undefined;
    if (this.stopSource === 'FACELETS') this.recorder.fail('RESYNC');
    const outcome = this.recorder.finish(this.stopAtMs, solveId, createdAt);
    if (!outcome.ok) {
      this.lastReconstruction = { kind: 'failed', reason: outcome.reason };
      return undefined;
    }
    this.lastReconstruction = {
      kind: 'ready',
      solveId,
      gyroStatus: outcome.record.gyroStatus,
      moves: outcome.record.moves.length,
    };
    return outcome.record;
  }

  private startRecording(beforeFacelets: string | null, atMs: number): void {
    this.lastReconstruction = null;
    const mode = this.hooks.getReconstructionMode?.() ?? 'off';
    if (mode === 'off') {
      this.recorder.cancel();
      return;
    }
    const canGyro = this.gyroSupported || this.gyroActive;
    const initial =
      this.gyroHomeScene && this.lastRawSceneQuat
        ? relativeGyroQuaternion(this.gyroHomeScene, this.lastRawSceneQuat)
        : null;
    this.recorder.start(
      beforeFacelets ?? '',
      atMs,
      mode === 'gyro' ? (canGyro ? 'record' : 'unsupported') : 'off',
      initial,
    );
  }

  private cancelRecordingUnlessRunning(): void {
    if (this.hooks.getTimerSnapshot().state !== 'RUNNING')
      this.recorder.cancel();
  }

  private resetConnectionState(): void {
    this.status = 'disconnected';
    this.connectStage = 'idle';
    this.pendingDeviceName = '';
    this.deviceId = undefined;
    this.deviceName = '';
    this.deviceMac = '';
    this.hardwareName = '';
    this.hardwareVersion = '';
    this.softwareVersion = '';
    this.gyroSupported = false;
    this.gyroActive = false;
    this.gyroHomeScene = null;
    this.lastRawSceneQuat = null;
    this.emitGyroTarget(IDENTITY_QUATERNION);
    this.batteryLevel = null;
    this.syncTimedOut = false;
    this.orbitQueuedMoves = 0;
    this.lastMoveText = '';
    this.packetCount = 0;
    this.lastCfop = null;
    this.lastCfopSkipped = false;
    this.lastReconstruction = null;
    this.recorder.cancel();
    this.lastSolveFinishedAtMs = null;
    this.postSolvePlus2Applied = false;
    this.scrambleState = this.tracker.resetDisconnected();
  }
}
