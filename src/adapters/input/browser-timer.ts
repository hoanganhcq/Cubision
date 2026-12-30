import { warningAt } from '../../core/timer/inspection';
import {
  TimerEngine,
  type InputId,
  type TimerEvent,
  type TimerSnapshot,
} from '../../core/timer/timer-engine';

export interface BrowserTimer {
  smartInspect(atMs?: number): void;
  smartStart(atMs?: number): void;
  smartStop(atMs?: number): void;
  btHandsOn(atMs?: number): void;
  btReady(atMs?: number): void;
  btHandsOff(atMs?: number): void;
  btStart(atMs?: number): void;
  btStop(durationMs: number | null, atMs?: number): void;
  btReset(atMs?: number): void;
  btDisconnect(atMs?: number): void;
  interrupt(atMs?: number): void;
  cancelInspection(): void;
  resolve(): void;
  discard(): void;
  destroy(): void;
}

/** DISPATCH is fixed before arming. Event.timeStamp is deliberately NOT an
 * endpoint: same-origin Event timestamps have not been certified on devices.
 * Sample performance.now() at handler entry for both endpoints; rAF only renders.
 */
export function connectBrowserTimer(
  surface: HTMLButtonElement,
  publish: (snapshot: TimerSnapshot) => void,
  hasMemoryData: () => boolean,
  settings: () => {
    ready: boolean;
    smartConnected?: boolean;
    btConnected?: boolean;
    inspection: boolean;
    sound: boolean;
    hold: number;
    volume: number;
  },
): BrowserTimer {
  let sampledMs = performance.now();
  const engine = new TimerEngine(
    { now: () => sampledMs },
    () => crypto.randomUUID(),
    settings().hold,
  );
  const cleanup = new AbortController();
  const options = { signal: cleanup.signal };
  let frameId: number | undefined;
  let spaceHeld = false;
  let capturedPointer: number | null = null;

  let audio: AudioContext | undefined;
  function unlock() {
    try {
      audio ??= new AudioContext();
      void audio.resume().catch(() => {});
    } catch {
      /* Visual cues remain available. */
    }
  }
  function cue(warning: 8 | 12) {
    if (!settings().volume || audio?.state !== 'running' || document.hidden)
      return;
    try {
      const tone = audio.createOscillator(),
        gain = audio.createGain(),
        now = audio.currentTime;
      tone.frequency.value = warning === 8 ? 660 : 990;
      gain.gain.setValueAtTime(
        Math.max(0.0001, (0.2 * settings().volume) / 100),
        now,
      );
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      tone.connect(gain).connect(audio.destination);
      tone.start();
      tone.stop(now + 0.26);
    } catch {
      /* Audio failure never changes timing. */
    }
  }
  function scheduleFrame(): void {
    const { state } = engine.getSnapshot();
    if (
      frameId === undefined &&
      (state === 'INSPECTING' ||
        state === 'HOLDING' ||
        state === 'READY' ||
        state === 'RUNNING')
    ) {
      frameId = requestAnimationFrame(() => {
        frameId = undefined;
        send({ type: 'TICK' }, performance.now());
      });
    }
  }

  function send(event: TimerEvent, atMs: number): void {
    sampledMs = atMs;
    const previous = engine.getSnapshot();
    if (event.type === 'DOWN') {
      const config = settings();
      if (!config.ready) return;
      event = { ...event, inspection: config.inspection };
      if (config.inspection && config.sound && previous.state !== 'RUNNING')
        unlock();
    } else if (
      event.type === 'SMART_INSPECT' ||
      event.type === 'SMART_START' ||
      event.type === 'BT_HANDS_ON' ||
      event.type === 'BT_READY' ||
      event.type === 'BT_START'
    ) {
      const config = settings();
      if (!config.ready) return;
      if (event.type === 'BT_HANDS_ON') {
        event = { ...event, inspection: config.inspection };
        if (
          config.inspection &&
          config.sound &&
          (previous.state === 'IDLE' || previous.state === 'STOPPED')
        )
          unlock();
      } else if (
        event.type === 'SMART_INSPECT' &&
        config.inspection &&
        config.sound
      )
        unlock();
    }
    const next = engine.dispatch(event);
    if (next.inspectingMs != null && settings().sound) {
      const warning = warningAt(next.inspectingMs);
      if (
        warning &&
        next.inspectingMs < 15000 &&
        warning !== warningAt(previous.inspectingMs ?? 0)
      )
        cue(warning);
    }
    if (next !== previous) publish(next);
    scheduleFrame();
  }

  function protectedTarget(target: EventTarget | null): boolean {
    return (
      target instanceof Element &&
      !surface.contains(target) &&
      Boolean(
        target.closest(
          'input, textarea, select, [contenteditable]:not([contenteditable="false"]), dialog, [role="dialog"], [role="menu"], button, a, [role="button"]',
        ),
      )
    );
  }

  document.addEventListener(
    'keydown',
    (event) => {
      const atMs = performance.now();
      if (
        document.querySelector('dialog[open]') ||
        event.repeat ||
        event.isComposing ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey
      )
        return;
      if (event.key === 'Escape' && engine.getSnapshot().inspectingMs != null) {
        event.preventDefault();
        send({ type: 'CANCEL_INSPECTION' }, atMs);
        return;
      }
      if (event.code !== 'Space' || protectedTarget(event.target)) return;
      event.preventDefault();
      const config = settings();
      if (config.smartConnected) return;
      if (config.btConnected) {
        const st = engine.getSnapshot().state;
        if (!config.inspection || (st !== 'IDLE' && st !== 'STOPPED')) return;
      }
      spaceHeld = true;
      send({ type: 'DOWN', input: 'space', source: 'KEYBOARD' }, atMs);
    },
    options,
  );

  document.addEventListener(
    'keyup',
    (event) => {
      const atMs = performance.now();
      if (event.code !== 'Space' || !spaceHeld) return;
      event.preventDefault();
      spaceHeld = false;
      send({ type: 'UP', input: 'space' }, atMs);
    },
    options,
  );

  surface.addEventListener(
    'pointerdown',
    (event) => {
      const atMs = performance.now();
      if (!event.isPrimary || event.button !== 0 || capturedPointer !== null)
        return;
      const config = settings();
      if (config.smartConnected) return;
      if (config.btConnected) {
        const st = engine.getSnapshot().state;
        if (!config.inspection || (st !== 'IDLE' && st !== 'STOPPED')) return;
      }
      event.preventDefault();
      surface.focus({ preventScroll: true });
      capturedPointer = event.pointerId;
      surface.setPointerCapture(event.pointerId);
      send(
        {
          type: 'DOWN',
          input: pointerInput(event.pointerId),
          source: event.pointerType === 'touch' ? 'TOUCH' : 'MOUSE',
        },
        atMs,
      );
    },
    options,
  );

  function releasePointer(event: PointerEvent, cancelled: boolean): void {
    const atMs = performance.now();
    if (event.pointerId !== capturedPointer) return;
    const pointerId = capturedPointer;
    capturedPointer = null;
    send(
      { type: cancelled ? 'CANCEL' : 'UP', input: pointerInput(pointerId) },
      atMs,
    );
    if (surface.hasPointerCapture(pointerId))
      surface.releasePointerCapture(pointerId);
  }
  surface.addEventListener(
    'pointerup',
    (event) => releasePointer(event, false),
    options,
  );
  surface.addEventListener(
    'pointercancel',
    (event) => releasePointer(event, true),
    options,
  );
  surface.addEventListener(
    'lostpointercapture',
    (event) => releasePointer(event, true),
    options,
  );

  // No click listener: synthetic/ghost clicks cannot create a second action.
  function interrupt(atMs = performance.now()): void {
    spaceHeld = false;
    const pointerId = capturedPointer;
    capturedPointer = null;
    send({ type: 'INTERRUPT' }, atMs);
    if (pointerId !== null && surface.hasPointerCapture(pointerId))
      surface.releasePointerCapture(pointerId);
  }
  window.addEventListener('blur', () => interrupt(), options);
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) interrupt();
      else send({ type: 'TICK' }, performance.now());
    },
    options,
  );
  document.addEventListener(
    'focusin',
    (event) => {
      if (protectedTarget(event.target)) interrupt();
    },
    options,
  );
  window.addEventListener(
    'beforeunload',
    (event) => {
      const { state, needsReview } = engine.getSnapshot();
      if (
        hasMemoryData() ||
        needsReview ||
        state === 'INSPECTING' ||
        state === 'RUNNING' ||
        state === 'HOLDING' ||
        state === 'READY'
      ) {
        event.preventDefault();
        // preventDefault is the current API; no deprecated returnValue assignment.
      }
    },
    options,
  );

  publish(engine.getSnapshot());
  return {
    smartInspect: (atMs = performance.now()) =>
      send({ type: 'SMART_INSPECT' }, atMs),
    smartStart: (atMs = performance.now()) =>
      send({ type: 'SMART_START' }, atMs),
    smartStop: (atMs = performance.now()) => send({ type: 'SMART_STOP' }, atMs),
    btHandsOn: (atMs = performance.now()) =>
      send({ type: 'BT_HANDS_ON' }, atMs),
    btReady: (atMs = performance.now()) => send({ type: 'BT_READY' }, atMs),
    btHandsOff: (atMs = performance.now()) =>
      send({ type: 'BT_HANDS_OFF' }, atMs),
    btStart: (atMs = performance.now()) => send({ type: 'BT_START' }, atMs),
    btStop: (durationMs: number | null, atMs = performance.now()) =>
      send({ type: 'BT_STOP', durationMs }, atMs),
    btReset: (atMs = performance.now()) => send({ type: 'BT_RESET' }, atMs),
    btDisconnect: (atMs = performance.now()) =>
      send({ type: 'BT_DISCONNECT' }, atMs),
    interrupt: (atMs = performance.now()) => interrupt(atMs),
    cancelInspection: () =>
      send({ type: 'CANCEL_INSPECTION' }, performance.now()),
    resolve: () => send({ type: 'RESOLVE' }, performance.now()),
    discard: () => send({ type: 'RESET' }, performance.now()),
    destroy: () => {
      cleanup.abort();
      void audio?.close().catch(() => {});
      if (frameId !== undefined) cancelAnimationFrame(frameId);
      if (
        capturedPointer !== null &&
        surface.hasPointerCapture(capturedPointer)
      )
        surface.releasePointerCapture(capturedPointer);
    },
  };
}

function pointerInput(id: number): InputId {
  return `pointer:${id}`;
}
