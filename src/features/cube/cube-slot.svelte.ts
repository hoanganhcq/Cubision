import {
  connectGanSmartCube,
  type GanAdapterEvent,
  type GanSmartCubeHandle,
  type GanDeviceHint,
} from '../../adapters/bluetooth/gan-cube';
import {
  applyFaceMove,
  SmartScrambleTracker,
  type SmartScrambleSnapshot,
  ganGyroToSceneQuaternion,
  relativeGyroQuaternion,
  IDENTITY_QUATERNION,
  SOLVED_FACELETS,
  isValidFacelets,
  type CubeQuaternion,
} from '../../core/cube/smart-cube';
import type { LiveCubeRenderEvent } from './smart-cube.svelte';
import type { Message } from '../../ui/i18n.svelte';

type Move = Extract<GanAdapterEvent, { type: 'MOVE' }>;

// Reservations belong to the page, never to a module singleton.
export class CubeSlot {
  status = $state<
    'Disconnected' | 'Connecting…' | 'Connected' | 'Disconnecting…'
  >('Disconnected');
  error = $state<Message | null>(null);
  deviceId = $state('');
  name = $state('');
  battery = $state<number | null>(null);
  lastEventMs = $state<number | null>(null);
  macPrompt = $state.raw<GanDeviceHint | null>(null);
  private resolveMac: ((value: string | null) => void) | undefined;
  private attempt: AbortController | null = null;
  private handle: GanSmartCubeHandle | null = null;
  private syncTimer?: ReturnType<typeof setTimeout>;
  // Imperative subscriptions must not invalidate CubeOrbit's subscribing effects.
  // eslint-disable-next-line svelte/prefer-svelte-reactivity
  private readonly renderers = new Set<(event: LiveCubeRenderEvent) => void>();
  // eslint-disable-next-line svelte/prefer-svelte-reactivity
  private readonly sensors = new Set<(q: CubeQuaternion) => void>();
  private home: CubeQuaternion | null = null;
  private raw: CubeQuaternion | null = null;
  private orientation = IDENTITY_QUATERNION;
  private frame: number | null = null;
  private turns: Move[] = [];
  count = $state(0);
  facelets: string | null = null;
  // Opt-in for Battle only. Never feed the renderer's solved placeholder to validation.
  onBattleEvent?: (kind: 'move' | 'sync' | 'lost', ms: number) => void;
  private tracker?: SmartScrambleTracker;
  progress = $state.raw<SmartScrambleSnapshot | null>(null);
  get ready() {
    return (
      this.status === 'Connected' &&
      !this.syncing &&
      !this.error &&
      this.progress?.phase === 'READY'
    );
  }
  setScramble(alg: string) {
    this.tracker ??= new SmartScrambleTracker();
    if (this.facelets) this.tracker.syncFacelets(this.facelets);
    this.progress = this.tracker.setScramble(alg);
  }
  syncing = $state(false);
  get history(): readonly Move[] {
    return this.turns;
  }
  constructor(
    private readonly reservations: Set<string>,
    private readonly connectDevice = connectGanSmartCube,
  ) {}

  subscribeLiveCube = (listener: (event: LiveCubeRenderEvent) => void) => {
    this.renderers.add(listener);
    listener({ type: 'sync', facelets: this.facelets ?? SOLVED_FACELETS });
    return () => this.renderers.delete(listener);
  };
  subscribeGyro = (listener: (q: CubeQuaternion) => void) => {
    this.sensors.add(listener);
    listener(this.orientation);
    return () => this.sensors.delete(listener);
  };
  resetGyro = () => {
    this.home = this.raw;
    this.orientation = IDENTITY_QUATERNION;
    for (const listener of this.sensors) listener(this.orientation);
  };
  clearHistory() {
    this.turns = [];
    this.count = 0;
  }
  answerMac(value: string | null) {
    this.macPrompt = null;
    this.resolveMac?.(value);
    this.resolveMac = undefined;
  }
  async connect() {
    if (this.status !== 'Disconnected') return;
    const attempt = new AbortController();
    this.attempt = attempt;
    this.status = 'Connecting…';
    this.error = null;
    let reserved = '';
    let released = false;
    const result = await this.connectDevice({
      signal: attempt.signal,
      claimDevice: (id) => {
        if (this.reservations.has(id)) {
          this.error = 'This cube is already connected to the other player.';
          throw new Error('Duplicate device');
        }
        this.reservations.add(id);
        reserved = id;
      },
      requestMacAddress: (hint) =>
        new Promise((resolve) => {
          this.macPrompt = hint;
          this.resolveMac = resolve;
        }),
      onEvent: (event) => {
        if (this.attempt !== attempt) return;
        if (event.type === 'DISCONNECT') {
          this.reservations.delete(reserved);
          released = true;
          this.reset();
          this.error = 'Bluetooth connection lost.';
          this.lastEventMs = event.receivedAtMs;
          return;
        }
        this.receive(event);
      },
    });
    if (this.attempt !== attempt) {
      if (result.ok) await result.handle.disconnect();
      if (!released) this.reservations.delete(reserved);
      return;
    }
    if (!result.ok) {
      this.reservations.delete(reserved);
      this.reset();
      if (result.code !== 'CANCELLED')
        this.error ??=
          result.code === 'UNSUPPORTED'
            ? 'Web Bluetooth requires HTTPS or localhost and a compatible browser.'
            : 'Could not connect. Try again.';
      return;
    }
    this.handle = result.handle;
    this.deviceId = reserved;
    this.name = result.handle.deviceName;
    this.status = 'Connected';
    if (!this.facelets) this.waitForState();
    else this.onBattleEvent?.('sync', performance.now());
  }
  private waitForState() {
    this.syncing = true;
    clearTimeout(this.syncTimer);
    this.syncTimer = setTimeout(() => {
      this.syncing = false;
      this.error = 'No data from cube yet — turn a face or re-enter MAC.';
    }, 4500);
  }
  resync() {
    if (!this.handle) return;
    this.error = null;
    this.waitForState();
    void this.handle.requestFacelets();
    void this.handle.requestBattery();
  }
  private receive(event: Exclude<GanAdapterEvent, { type: 'DISCONNECT' }>) {
    if (event.type === 'GYRO') {
      this.raw = ganGyroToSceneQuaternion(event.quaternion);
      this.home ??= this.raw;
      this.orientation = relativeGyroQuaternion(this.home, this.raw);
      for (const listener of this.sensors) listener(this.orientation);
      // Only the DOM clock is sampled; CubeOrbit interpolates the latest target.
      this.latestMs = event.receivedAtMs;
      this.frame ??= requestAnimationFrame(() => {
        this.frame = null;
        this.lastEventMs = this.latestMs;
      });
      return;
    }
    this.lastEventMs = this.latestMs = event.receivedAtMs;
    if (event.type === 'BATTERY') this.battery = event.level;
    if (event.type === 'FACELETS' && isValidFacelets(event.facelets)) {
      this.syncing = false;
      clearTimeout(this.syncTimer);
      this.error = null;
      this.facelets = event.facelets;
      if (this.tracker)
        this.progress = this.tracker.syncFacelets(event.facelets);
      this.onBattleEvent?.('sync', event.receivedAtMs);
      for (const listener of this.renderers)
        listener({ type: 'sync', facelets: event.facelets });
    }
    if (event.type === 'MOVE') {
      this.turns.push(event);
      this.count = this.turns.length;
      if (this.tracker) {
        this.progress = this.tracker.applyMove(event.move).snapshot;
        this.facelets = this.progress.currentFacelets;
      } else if (this.facelets)
        this.facelets = applyFaceMove(this.facelets, event.move);
      for (const listener of this.renderers)
        listener({ type: 'move', move: event.move });
      this.onBattleEvent?.('move', event.receivedAtMs);
    }
  }
  private latestMs = 0;
  private reset() {
    this.attempt = null;
    this.handle = null;
    this.answerMac(null);
    clearTimeout(this.syncTimer);
    this.syncing = false;
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    this.frame = null;
    this.home = this.raw = null;
    this.resetGyro();
    this.facelets = null;
    if (this.tracker) this.progress = this.tracker.resetDisconnected();
    for (const listener of this.renderers)
      listener({ type: 'sync', facelets: SOLVED_FACELETS });
    this.deviceId = this.name = '';
    this.battery = this.lastEventMs = null;
    this.clearHistory();
    this.status = 'Disconnected';
    this.onBattleEvent?.('lost', performance.now());
  }
  async disconnect() {
    if (!this.attempt || this.status === 'Disconnecting…') return;
    this.status = 'Disconnecting…';
    const handle = this.handle;
    this.attempt.abort();
    this.attempt = null;
    this.answerMac(null);
    try {
      await handle?.disconnect();
    } finally {
      this.reservations.delete(this.deviceId);
      this.reset();
    }
  }
}
