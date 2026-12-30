import { inspectionPenalty, type Penalty } from './inspection';
export const DEFAULT_HOLD_MS = 300;
export const MAX_DURATION_MS = 86_400_000;

export type TimerState =
  'IDLE' | 'INSPECTING' | 'HOLDING' | 'READY' | 'RUNNING' | 'STOPPED';
export type InputSource =
  'KEYBOARD' | 'TOUCH' | 'MOUSE' | 'SMART_CUBE' | 'BLUETOOTH_TIMER';
export type ClockSource = 'DISPATCH' | 'HARDWARE';
export type InputId = 'space' | `pointer:${number}`;
export interface MonotonicClock {
  now(): number;
}

export interface TimerResult {
  readonly inspectionMs?: number;
  readonly penalty?: Penalty;
  readonly id: string;
  readonly durationMs: number;
  readonly source: InputSource;
  readonly clockSource: ClockSource;
  readonly interrupted: boolean;
}

export interface TimerSnapshot {
  readonly inspectingMs?: number | null;
  readonly state: TimerState;
  readonly durationMs: number;
  readonly interrupted: boolean;
  readonly clockInvalid: boolean;
  readonly needsReview: boolean;
  readonly result: TimerResult | null;
}

export type TimerEvent =
  | {
      type: 'DOWN';
      input: InputId;
      source: InputSource;
      repeat?: boolean;
      inspection?: boolean;
    }
  | { type: 'UP' | 'CANCEL'; input: InputId }
  | { type: 'CANCEL_INSPECTION' }
  | { type: 'SMART_INSPECT' | 'SMART_START' | 'SMART_STOP' }
  | {
      type: 'BT_HANDS_ON';
      inspection?: boolean;
    }
  | {
      type:
        'BT_READY' | 'BT_HANDS_OFF' | 'BT_START' | 'BT_RESET' | 'BT_DISCONNECT';
    }
  | { type: 'BT_STOP'; durationMs: number | null }
  | { type: 'TICK' | 'INTERRUPT' | 'RESET' | 'RESOLVE' };

const initialSnapshot = (): TimerSnapshot =>
  Object.freeze({
    state: 'IDLE',
    durationMs: 0,
    interrupted: false,
    clockInvalid: false,
    needsReview: false,
    result: null,
  });

/** Framework/DOM/storage independent. Clock endpoints are always DISPATCH mode.
 * New input sources translate into semantic events in adapters, not in the FSM.
 */
export class TimerEngine {
  private snapshot = initialSnapshot();
  private readonly pressed = new Set<InputId>();
  private owner: InputId | null = null;
  private externalActive = false;
  private btInspectionLatch = false;
  private holdStartedMs = 0;
  private startedMs = 0;
  private lastNowMs = -Infinity;
  private attemptId = '';
  private source: InputSource = 'KEYBOARD';
  private inspectionStartMs: number | null = null;
  private inspectionMs: number | null = null;
  private returnTo: 'INSPECTING' | 'IDLE' | 'STOPPED' = 'IDLE';

  constructor(
    private readonly clock: MonotonicClock,
    private readonly createId: () => string,
    readonly holdMs = DEFAULT_HOLD_MS,
  ) {
    if (
      !Number.isInteger(holdMs) ||
      holdMs < 0 ||
      holdMs > 1000 ||
      holdMs % 50 !== 0
    ) {
      throw new RangeError('holdMs phải từ 0 đến 1000, bước 50 ms.');
    }
  }

  getSnapshot(): TimerSnapshot {
    return this.snapshot;
  }

  dispatch(event: TimerEvent): TimerSnapshot {
    switch (event.type) {
      case 'CANCEL_INSPECTION':
        if (this.inspectionStartMs === null) return this.snapshot;
        return this.dispatch({ type: 'RESET' });
      case 'RESET':
        this.inspectionStartMs = null;
        this.inspectionMs = null;
        // Reset is explicit; still latch physically held inputs until their UP.
        this.owner = null;
        this.externalActive = false;
        this.btInspectionLatch = false;
        this.lastNowMs = -Infinity;
        this.snapshot = initialSnapshot();
        return this.snapshot;
      case 'RESOLVE':
        if (this.snapshot.state === 'STOPPED' && !this.snapshot.clockInvalid)
          this.update({ needsReview: false });
        return this.snapshot;
      case 'SMART_INSPECT': {
        if (
          (this.snapshot.state !== 'IDLE' &&
            this.snapshot.state !== 'STOPPED') ||
          this.snapshot.needsReview ||
          this.owner !== null ||
          this.pressed.size > 0
        )
          return this.snapshot;
        const nowMs = this.readClock();
        if (nowMs === null) return this.snapshot;
        this.attemptId = this.createId();
        this.inspectionMs = null;
        this.inspectionStartMs = nowMs;
        this.source = 'SMART_CUBE';
        this.update({
          ...initialSnapshot(),
          state: 'INSPECTING',
          inspectingMs: 0,
        });
        return this.snapshot;
      }
      case 'SMART_START': {
        if (
          this.snapshot.needsReview ||
          this.owner !== null ||
          (this.snapshot.state !== 'IDLE' &&
            this.snapshot.state !== 'STOPPED' &&
            this.snapshot.state !== 'INSPECTING') ||
          (this.snapshot.state !== 'INSPECTING' && this.pressed.size > 0)
        )
          return this.snapshot;
        const nowMs = this.readClock();
        if (nowMs === null) return this.snapshot;
        const wasInspecting = this.snapshot.state === 'INSPECTING';
        if (this.inspectionStartMs !== null) {
          this.inspectionMs = Math.floor(nowMs - this.inspectionStartMs);
          if (
            this.snapshot.clockInvalid ||
            this.inspectionMs > MAX_DURATION_MS
          ) {
            this.update({ state: 'INSPECTING', clockInvalid: true });
            return this.snapshot;
          }
          this.inspectionStartMs = null;
        } else {
          this.attemptId = this.createId();
          this.inspectionMs = null;
        }
        this.source = 'SMART_CUBE';
        this.startedMs = nowMs;
        this.update({
          state: 'RUNNING',
          inspectingMs: null,
          durationMs: 0,
          result: null,
          interrupted: wasInspecting && this.snapshot.interrupted,
          clockInvalid: wasInspecting && this.snapshot.clockInvalid,
        });
        return this.snapshot;
      }
      case 'SMART_STOP': {
        if (this.snapshot.state !== 'RUNNING') return this.snapshot;
        return this.stopRunning();
      }
      case 'BT_HANDS_ON': {
        if (
          this.snapshot.needsReview ||
          this.owner !== null ||
          (this.snapshot.state !== 'IDLE' &&
            this.snapshot.state !== 'STOPPED' &&
            this.snapshot.state !== 'INSPECTING') ||
          (this.snapshot.state !== 'INSPECTING' && this.pressed.size > 0)
        )
          return this.snapshot;
        if (this.snapshot.state === 'INSPECTING' && this.btInspectionLatch) {
          return this.snapshot;
        }
        const nowMs = this.readClock();
        if (nowMs === null) return this.snapshot;
        this.returnTo = this.snapshot.state;
        if (this.returnTo !== 'INSPECTING') {
          this.attemptId = this.createId();
          this.inspectionMs = null;
          if (event.inspection) {
            this.inspectionStartMs = nowMs;
            this.source = 'BLUETOOTH_TIMER';
            this.externalActive = false;
            this.btInspectionLatch = true;
            this.update({
              ...initialSnapshot(),
              state: 'INSPECTING',
              inspectingMs: 0,
            });
            return this.snapshot;
          }
        }
        this.source = 'BLUETOOTH_TIMER';
        this.externalActive = true;
        this.update({
          state: 'HOLDING',
          interrupted:
            this.returnTo === 'INSPECTING' && this.snapshot.interrupted,
          clockInvalid:
            this.returnTo === 'INSPECTING' && this.snapshot.clockInvalid,
        });
        return this.snapshot;
      }
      case 'BT_READY': {
        if (
          this.snapshot.needsReview ||
          this.owner !== null ||
          (this.snapshot.state !== 'IDLE' &&
            this.snapshot.state !== 'STOPPED' &&
            this.snapshot.state !== 'INSPECTING' &&
            this.snapshot.state !== 'HOLDING')
        )
          return this.snapshot;
        const nowMs = this.readClock();
        if (nowMs === null) return this.snapshot;
        this.btInspectionLatch = false;
        if (!this.externalActive && this.snapshot.state !== 'HOLDING') {
          this.returnTo = this.snapshot.state;
          if (this.returnTo !== 'INSPECTING') {
            this.attemptId = this.createId();
            this.inspectionMs = null;
          }
        }
        this.source = 'BLUETOOTH_TIMER';
        this.externalActive = true;
        this.update({
          state: 'READY',
          interrupted:
            (this.returnTo === 'INSPECTING' ||
              this.snapshot.state === 'HOLDING') &&
            this.snapshot.interrupted,
          clockInvalid:
            (this.returnTo === 'INSPECTING' ||
              this.snapshot.state === 'HOLDING') &&
            this.snapshot.clockInvalid,
        });
        return this.snapshot;
      }
      case 'BT_HANDS_OFF': {
        if (this.btInspectionLatch) {
          this.btInspectionLatch = false;
          return this.snapshot;
        }
        if (
          !this.externalActive ||
          (this.snapshot.state !== 'HOLDING' && this.snapshot.state !== 'READY')
        )
          return this.snapshot;
        this.externalActive = false;
        this.update({ state: this.returnTo });
        return this.snapshot;
      }
      case 'BT_RESET': {
        if (this.btInspectionLatch) {
          this.btInspectionLatch = false;
          return this.snapshot;
        }
        if (
          this.externalActive &&
          (this.snapshot.state === 'HOLDING' || this.snapshot.state === 'READY')
        ) {
          this.externalActive = false;
          this.update({ state: this.returnTo });
          return this.snapshot;
        }
        if (
          (this.snapshot.state === 'STOPPED' && !this.snapshot.needsReview) ||
          this.snapshot.state === 'INSPECTING'
        ) {
          this.inspectionStartMs = null;
          this.inspectionMs = null;
          this.externalActive = false;
          this.btInspectionLatch = false;
          this.snapshot = initialSnapshot();
        }
        return this.snapshot;
      }
      case 'BT_START': {
        if (
          this.snapshot.needsReview ||
          this.owner !== null ||
          (this.snapshot.state !== 'IDLE' &&
            this.snapshot.state !== 'STOPPED' &&
            this.snapshot.state !== 'INSPECTING' &&
            this.snapshot.state !== 'HOLDING' &&
            this.snapshot.state !== 'READY')
        )
          return this.snapshot;
        const nowMs = this.readClock();
        if (nowMs === null) return this.snapshot;
        const hadInspection = this.inspectionStartMs !== null;
        if (this.inspectionStartMs !== null) {
          this.inspectionMs = Math.floor(nowMs - this.inspectionStartMs);
          if (
            this.snapshot.clockInvalid ||
            this.inspectionMs > MAX_DURATION_MS
          ) {
            this.externalActive = false;
            this.btInspectionLatch = false;
            this.update({ state: 'INSPECTING', clockInvalid: true });
            return this.snapshot;
          }
          this.inspectionStartMs = null;
        } else if (!this.externalActive) {
          this.attemptId = this.createId();
          this.inspectionMs = null;
        }
        this.source = 'BLUETOOTH_TIMER';
        this.externalActive = false;
        this.btInspectionLatch = false;
        this.startedMs = nowMs;
        this.update({
          state: 'RUNNING',
          inspectingMs: null,
          durationMs: 0,
          result: null,
          interrupted: hadInspection && this.snapshot.interrupted,
          clockInvalid: hadInspection && this.snapshot.clockInvalid,
        });
        return this.snapshot;
      }
      case 'BT_STOP': {
        if (
          this.snapshot.state !== 'RUNNING' ||
          this.source !== 'BLUETOOTH_TIMER'
        )
          return this.snapshot;
        return this.stopRunningHardware(event.durationMs);
      }
      case 'BT_DISCONNECT': {
        this.btInspectionLatch = false;
        if (
          this.externalActive &&
          (this.snapshot.state === 'HOLDING' || this.snapshot.state === 'READY')
        ) {
          this.externalActive = false;
          this.update({ state: this.returnTo });
        } else if (
          this.snapshot.state === 'RUNNING' &&
          this.source === 'BLUETOOTH_TIMER'
        ) {
          this.update({ interrupted: true });
        }
        return this.snapshot;
      }
      case 'INTERRUPT':
        this.pressed.clear();
        if (this.inspectionStartMs !== null) this.update({ interrupted: true });
        this.owner = null;
        this.externalActive = false;
        this.btInspectionLatch = false;
        if (
          this.snapshot.state === 'HOLDING' ||
          this.snapshot.state === 'READY'
        ) {
          this.update({ state: this.returnTo });
        } else if (this.snapshot.state === 'RUNNING') {
          this.update({ interrupted: true });
        }
        return this.snapshot;
      case 'CANCEL':
        this.pressed.delete(event.input);
        if (this.owner === event.input) {
          this.owner = null;
          if (
            this.snapshot.state === 'HOLDING' ||
            this.snapshot.state === 'READY'
          ) {
            this.update({ state: this.returnTo });
          }
        }
        return this.snapshot;
      case 'UP': {
        this.pressed.delete(event.input);
        if (event.input !== this.owner) return this.snapshot;
        this.owner = null;
        if (
          this.snapshot.state !== 'HOLDING' &&
          this.snapshot.state !== 'READY'
        )
          return this.snapshot;
        const nowMs = this.readClock();
        if (nowMs === null) return this.snapshot;
        if (nowMs - this.holdStartedMs < this.holdMs) {
          this.update({ state: this.returnTo });
        } else {
          if (this.inspectionStartMs !== null) {
            this.inspectionMs = Math.floor(nowMs - this.inspectionStartMs);
            if (
              this.snapshot.clockInvalid ||
              this.inspectionMs > MAX_DURATION_MS
            ) {
              this.update({ state: 'INSPECTING', clockInvalid: true });
              return this.snapshot;
            }
            this.inspectionStartMs = null;
            this.update({ inspectingMs: null });
          }
          this.startedMs = nowMs;
          this.update({ state: 'RUNNING', durationMs: 0, result: null });
        }
        return this.snapshot;
      }
      case 'DOWN': {
        if (event.repeat || this.pressed.has(event.input)) return this.snapshot;
        const wasReleased = this.pressed.size === 0;
        this.pressed.add(event.input);
        if (this.owner !== null || this.externalActive) return this.snapshot;
        if (this.snapshot.state === 'RUNNING') {
          return this.stopRunning();
        } else if (
          (this.snapshot.state === 'INSPECTING' ||
            this.snapshot.state === 'IDLE' ||
            this.snapshot.state === 'STOPPED') &&
          wasReleased &&
          !this.snapshot.needsReview
        ) {
          const nowMs = this.readClock();
          if (nowMs === null) return this.snapshot;
          this.returnTo = this.snapshot.state;
          this.holdStartedMs = nowMs;
          if (this.returnTo !== 'INSPECTING') {
            this.attemptId = this.createId();
            this.inspectionMs = null;
            if (event.inspection) {
              // Keep the input latched, but only the next press can own a solve hold.
              this.inspectionStartMs = nowMs;
              this.update({
                ...initialSnapshot(),
                state: 'INSPECTING',
                inspectingMs: 0,
              });
              return this.snapshot;
            }
          }
          this.source = event.source;
          this.owner = event.input;
          this.update({
            state: this.holdMs === 0 ? 'READY' : 'HOLDING',
            interrupted:
              this.returnTo === 'INSPECTING' && this.snapshot.interrupted,
            clockInvalid:
              this.returnTo === 'INSPECTING' && this.snapshot.clockInvalid,
          });
        }
        return this.snapshot;
      }
      case 'TICK': {
        switch (this.snapshot.state) {
          case 'IDLE':
          case 'STOPPED':
            return this.snapshot;
          case 'INSPECTING':
          case 'HOLDING':
          case 'READY': {
            const nowMs = this.readClock();
            if (nowMs !== null && this.inspectionStartMs !== null)
              this.update({
                inspectingMs: Math.floor(nowMs - this.inspectionStartMs),
              });
            if (
              this.snapshot.state === 'HOLDING' &&
              !this.externalActive &&
              nowMs !== null &&
              nowMs - this.holdStartedMs >= this.holdMs
            )
              this.update({ state: 'READY' });
            return this.snapshot;
          }
          case 'RUNNING': {
            const nowMs = this.readClock();
            if (nowMs !== null && !this.snapshot.clockInvalid) {
              if (nowMs - this.startedMs > MAX_DURATION_MS)
                this.update({ clockInvalid: true, interrupted: true });
              else
                this.update({ durationMs: Math.floor(nowMs - this.startedMs) });
            }
            return this.snapshot;
          }
          default:
            return assertNever(this.snapshot.state);
        }
      }
      default:
        return assertNever(event);
    }
  }

  private stopRunning(): TimerSnapshot {
    const nowMs = this.readClock();
    const valid =
      nowMs !== null &&
      !this.snapshot.clockInvalid &&
      nowMs - this.startedMs <= MAX_DURATION_MS;
    const durationMs = valid
      ? nowMs - this.startedMs
      : this.snapshot.durationMs;
    const result: TimerResult | null = valid
      ? Object.freeze({
          id: this.attemptId,
          ...(this.inspectionMs === null
            ? {}
            : {
                inspectionMs: this.inspectionMs,
                penalty: inspectionPenalty(this.inspectionMs),
              }),
          durationMs,
          source: this.source,
          clockSource: 'DISPATCH',
          interrupted: this.snapshot.interrupted,
        })
      : null;
    this.update({
      state: 'STOPPED',
      durationMs,
      result,
      clockInvalid: !valid,
      needsReview: !valid || this.snapshot.interrupted,
    });
    return this.snapshot;
  }

  private stopRunningHardware(
    hardwareDurationMs: number | null,
  ): TimerSnapshot {
    const valid =
      hardwareDurationMs !== null &&
      Number.isFinite(hardwareDurationMs) &&
      hardwareDurationMs >= 0 &&
      hardwareDurationMs <= MAX_DURATION_MS &&
      !this.snapshot.clockInvalid;
    const durationMs = valid ? hardwareDurationMs : this.snapshot.durationMs;
    const result: TimerResult | null = valid
      ? Object.freeze({
          id: this.attemptId,
          ...(this.inspectionMs === null
            ? {}
            : {
                inspectionMs: this.inspectionMs,
                penalty: inspectionPenalty(this.inspectionMs),
              }),
          durationMs,
          source: 'BLUETOOTH_TIMER',
          clockSource: 'HARDWARE',
          interrupted: this.snapshot.interrupted,
        })
      : null;
    this.update({
      state: 'STOPPED',
      durationMs,
      result,
      clockInvalid: !valid,
      needsReview: !valid || this.snapshot.interrupted,
    });
    return this.snapshot;
  }

  private readClock(): number | null {
    const nowMs = this.clock.now();
    if (!Number.isFinite(nowMs) || nowMs < 0 || nowMs < this.lastNowMs) {
      if (
        this.snapshot.state === 'RUNNING' ||
        this.snapshot.state === 'INSPECTING'
      )
        this.update({ clockInvalid: true, interrupted: true });
      else if (
        this.snapshot.state === 'HOLDING' ||
        this.snapshot.state === 'READY'
      ) {
        this.owner = null;
        this.update({ state: this.returnTo, clockInvalid: true });
      }
      return null;
    }
    this.lastNowMs = nowMs;
    return nowMs;
  }

  private update(patch: Partial<TimerSnapshot>): void {
    this.snapshot = Object.freeze({ ...this.snapshot, ...patch });
  }
}

function assertNever(value: never): never {
  throw new Error(`Unhandled timer event/state: ${String(value)}`);
}
