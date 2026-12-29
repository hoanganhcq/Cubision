// Viewport host for the vendored Cat Cursor Pet engine. Ported from
// CatCursor `src/playground/browser-pet.ts`: the same clock, input mapping,
// grip/scroll handling and RAF loop, but listening on `window` so the
// overlay can stay `pointer-events: none` over the whole app.
import controller from './vendor/controller.js';
import { drawCat } from './renderer';
import type { CatAppearance } from './appearance';
import type { CatBehavior } from './settings';

export interface PetRuntimeSettings {
  appearance: CatAppearance;
  behavior: CatBehavior;
  mobile: boolean;
  preparing: boolean;
  size: number;
  speed: number;
  reduced: boolean;
}

export interface PetHandle {
  reset(): void;
  configure(next: PetRuntimeSettings): void;
  setActive(active: boolean): void;
  destroy(): void;
}

const TOUCH_LIFT = 50;
const TOUCH_SLOP = 10;
const LONG_PRESS_MS = 480;
const MOBILE_FRAME_MS = 1000 / 30;
const PROTECTED =
  '.timer-surface, .touchpad, .orbit-wrap, dialog, button, a, input, select, textarea, label, summary, [contenteditable], [role="button"], [role="combobox"], [role="listbox"]';
type Point = { x: number; y: number };
type Touch = Point & {
  id: number;
  start: number;
  dragging: boolean;
  pressed: boolean;
  pending?: Point;
};

export function mountPet(
  canvas: HTMLCanvasElement,
  initial: PetRuntimeSettings,
): PetHandle {
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) throw new Error('Canvas 2D is unavailable.');
  const context = ctx;
  const events = new AbortController();
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const passive = { passive: true, signal: events.signal };
  const capture = { ...passive, capture: true };
  let settings = initial;
  let active = true;
  let width = 1;
  let height = 1;
  let frame = 0;
  let previous = 0;
  let lastRenderedTime = 0;
  let virtualTime = 0;
  let clockOrigin = performance.now();
  let virtualOrigin = 0;
  let lastState = '';
  let dprQuery: MediaQueryList | undefined;
  let dprEvents: AbortController | undefined;
  let held:
    | { id: number; x: number; y: number; start: number; gripping: boolean }
    | undefined;
  let cat: ReturnType<typeof controller.create>;
  let target: Point;
  let touch: Touch | undefined;
  let nextRoamMs = 0;
  let stroll:
    { from: Point; to: Point; startMs: number; durationMs: number } | undefined;
  let bounds = { left: 0, top: 0, right: 1, bottom: 1 };

  const time = (now: number) =>
    Math.max(virtualTime, virtualOrigin + (now - clockOrigin) * settings.speed);
  const scale = () => settings.size / 100;
  const reduced = () => settings.reduced || reducedMotion.matches;
  const running = () => active && !settings.preparing && !document.hidden;
  const acceptsInput = () =>
    running() &&
    (settings.behavior === 'follow' || settings.behavior === 'auto');

  function watchRatio() {
    dprEvents?.abort();
    dprEvents = new AbortController();
    dprQuery = matchMedia(`(resolution: ${devicePixelRatio || 1}dppx)`);
    dprQuery.addEventListener('change', sizeCanvas, {
      once: true,
      signal: dprEvents.signal,
    });
  }

  function sizeCanvas() {
    width = Math.max(1, window.innerWidth);
    height = Math.max(1, window.innerHeight);
    const ratio = Math.min(devicePixelRatio || 1, settings.mobile ? 1.5 : 2);
    const pixelWidth = Math.ceil(width * ratio);
    const pixelHeight = Math.ceil(height * ratio);
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
    context.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0);
    cat?.setBounds(width, height);
    updateBounds();
    if (!events.signal.aborted) watchRatio();
  }

  function updateBounds() {
    const style = getComputedStyle(canvas.parentElement!);
    const viewport = window.visualViewport;
    const left = viewport?.offsetLeft ?? 0;
    const top = viewport?.offsetTop ?? 0;
    const w = viewport?.width ?? width;
    const h = viewport?.height ?? height;
    const margin = settings.size * (settings.mobile ? 0.65 : 0.38);
    bounds = {
      left: left + Math.min(w / 2, parseFloat(style.paddingLeft) + margin),
      right:
        left + w - Math.min(w / 2, parseFloat(style.paddingRight) + margin),
      top:
        top +
        Math.min(h / 2, parseFloat(style.paddingTop) + settings.size * 0.76),
      bottom:
        top + h - Math.min(h / 2, parseFloat(style.paddingBottom) + margin),
    };
    stroll = undefined;
    if (target) {
      const safe = point(target.x, target.y);
      if (safe.x !== target.x || safe.y !== target.y) move(safe, virtualTime);
    }
  }

  function point(x: number, y: number) {
    return {
      x: Math.max(bounds.left, Math.min(bounds.right, x)),
      y: Math.max(bounds.top, Math.min(bounds.bottom, y)),
    };
  }

  function move(to: Point, atMs: number) {
    target = to;
    cat.pointerMove(to.x, to.y, atMs);
  }

  function rest() {
    stroll = undefined;
    nextRoamMs = virtualTime + (settings.behavior === 'auto' ? 12000 : 4000);
  }

  function roam() {
    if (settings.behavior !== 'roam' && settings.behavior !== 'auto') return;
    if (held || touch || reduced() || virtualTime < nextRoamMs) return;
    if (!stroll) {
      if (
        lastState !== 'sleep' &&
        lastState !== 'sit' &&
        lastState !== 'lieDown'
      )
        return;
      // Step inward near edges. A short walk is followed by a longer nap.
      const angle = Math.random() * Math.PI * 2;
      const distance =
        Math.min(width, height, 360) * (0.22 + Math.random() * 0.22);
      const dx = Math.cos(angle) * distance;
      const dy = Math.sin(angle) * distance;
      const x = target.x + dx;
      const y = target.y + dy;
      const to = point(
        x < bounds.left || x > bounds.right ? target.x - dx : x,
        y < bounds.top || y > bounds.bottom ? target.y - dy : y,
      );
      stroll = {
        from: target,
        to,
        startMs: virtualTime,
        durationMs: (distance * 1000) / (settings.size * 0.85),
      };
    }
    const { from, to, startMs, durationMs } = stroll;
    const progress = Math.min(1, (virtualTime - startMs) / durationMs);
    move(
      {
        x: from.x + (to.x - from.x) * progress,
        y: from.y + (to.y - from.y) * progress,
      },
      virtualTime,
    );
    if (progress === 1) {
      stroll = undefined;
      nextRoamMs = virtualTime + 7000 + Math.random() * 9000;
    }
  }

  function release() {
    if (held?.gripping) cat.drop();
    held = undefined;
  }

  function startGrip() {
    if (held && !held.gripping) held.gripping = cat.grab({ height: 18, dy: 0 });
  }

  function reset() {
    release();
    touch = undefined;
    rest();
    target = point(width * 0.5, height * 0.58);
    cat = controller.create({
      ...target,
      scale: scale(),
      reducedMotion: reduced(),
    });
    cat.setBounds(width, height);
  }

  function requestFrame() {
    if (!frame && running()) frame = requestAnimationFrame(tick);
  }

  function stopFrames() {
    cancelAnimationFrame(frame);
    frame = 0;
  }

  // Resume without catching up on the time spent paused or hidden.
  function rebaseClock() {
    clockOrigin = performance.now();
    virtualOrigin = virtualTime;
    previous = lastRenderedTime = 0;
  }

  function tick(now: number) {
    frame = 0;
    if (!running()) return;
    // Allow for sub-millisecond timestamp rounding on 60/120 Hz displays.
    if (settings.mobile && previous && now - previous < MOBILE_FRAME_MS - 0.5) {
      requestFrame();
      return;
    }
    const dt = previous
      ? Math.max(0, Math.min(0.05, (now - previous) / 1000))
      : 1 / 60;
    previous = now;
    if (held && now - held.start >= 420) startGrip();
    virtualTime = time(now);
    if (touch?.pending) {
      move(touch.pending, virtualTime);
      delete touch.pending;
    } else if (
      touch &&
      !touch.dragging &&
      !touch.pressed &&
      now - touch.start >= LONG_PRESS_MS
    ) {
      touch.pressed = true;
      target = point(touch.x, touch.y - TOUCH_LIFT);
      cat.press('right', target.x, target.y, virtualTime);
    }
    const elapsed = lastRenderedTime
      ? (virtualTime - lastRenderedTime) / 1000
      : dt * settings.speed;
    lastRenderedTime = virtualTime;
    const step = Math.max(0.0001, Math.min(elapsed, 0.05));
    roam();
    const pose = cat.update(step, virtualTime);
    context.clearRect(0, 0, width, height);
    drawCat(context, pose.pose, {
      x: pose.x,
      y: pose.y,
      scale: pose.scale,
      coat: settings.appearance,
      debug: false,
      view: [0, 0, width, height],
    });
    if (pose.state !== lastState) {
      lastState = pose.state;
      canvas.dataset.state = lastState;
    }
    requestFrame();
  }

  function leave() {
    touch = undefined;
    rest();
    release();
    cat.pointerLeave();
  }

  sizeCanvas();
  reset();
  window.addEventListener('resize', sizeCanvas, passive);
  window.visualViewport?.addEventListener('resize', updateBounds, passive);
  window.visualViewport?.addEventListener('scroll', updateBounds, passive);
  document.addEventListener(
    'scroll',
    () => {
      touch = undefined;
      if (settings.behavior === 'auto') rest();
    },
    capture,
  );
  window.addEventListener(
    'pointermove',
    (event) => {
      if (!acceptsInput()) return;
      if (event.pointerType === 'touch') {
        if (touch?.id !== event.pointerId) return;
        if (!touch.dragging) {
          const dx = event.clientX - touch.x;
          const dy = event.clientY - touch.y;
          if (Math.hypot(dx, dy) < TOUCH_SLOP) return;
          touch.dragging = true;
        }
        // Coalesce touch input until paint. Native scroll/zoom can cancel
        // the gesture without forwarding its first movement to the engine.
        touch.pending = point(event.clientX, event.clientY - TOUCH_LIFT);
        return;
      }
      if (touch) return;
      rest();
      if (held?.id === event.pointerId) {
        if (!(event.buttons & 1)) release();
        else if (
          Math.hypot(event.clientX - held.x, event.clientY - held.y) > 10
        )
          startGrip();
      }
      const samples = event.getCoalescedEvents?.();
      for (const sample of samples?.length ? samples : [event]) {
        move(point(sample.clientX, sample.clientY), time(sample.timeStamp));
      }
    },
    capture,
  );
  window.addEventListener(
    'pointerdown',
    (event) => {
      if (!acceptsInput()) return;
      if (event.pointerType === 'touch') {
        release();
        if (touch || !event.isPrimary) {
          touch = undefined;
          return;
        }
        if (
          event.defaultPrevented ||
          (event.target instanceof Element && event.target.closest(PROTECTED))
        )
          return;
        rest();
        touch = {
          id: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          start: performance.now(),
          dragging: false,
          pressed: false,
        };
        return;
      }
      if (
        touch ||
        (event.target instanceof Element &&
          event.target.closest('.timer-surface, .touchpad')) ||
        event.button > 2 ||
        event.button < 0
      )
        return;
      rest();
      target = point(event.clientX, event.clientY);
      const side =
        event.button === 2 ? 'right' : event.button === 1 ? 'both' : 'left';
      if (event.button === 0) {
        release();
        held = {
          id: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          start: performance.now(),
          gripping: false,
        };
      }
      cat.press(side, target.x, target.y, time(event.timeStamp));
    },
    passive,
  );
  for (const type of ['pointerup', 'pointercancel'] as const) {
    window.addEventListener(
      type,
      (event) => {
        if (touch?.id === event.pointerId) {
          const gesture = touch;
          touch = undefined;
          rest();
          if (type === 'pointercancel' || !acceptsInput()) return;
          if (gesture.dragging) {
            move(
              point(event.clientX, event.clientY - TOUCH_LIFT),
              time(event.timeStamp),
            );
          } else if (!gesture.pressed) {
            target = point(event.clientX, event.clientY);
            cat.press('left', target.x, target.y, time(event.timeStamp));
          }
          return;
        }
        if (held?.id === event.pointerId) release();
      },
      capture,
    );
  }
  // The pointer left the document (the stage in the source playground).
  document.addEventListener(
    'pointerout',
    (event) => {
      if (!event.relatedTarget && event.pointerType !== 'touch') leave();
    },
    passive,
  );
  window.addEventListener('blur', leave, passive);
  window.addEventListener(
    'wheel',
    (event) => {
      if (!acceptsInput() || event.ctrlKey) return;
      rest();
      const factor =
        event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? height : 1;
      cat.scroll(
        event.deltaX * factor,
        event.deltaY * factor,
        time(event.timeStamp),
      );
    },
    capture,
  );
  reducedMotion.addEventListener(
    'change',
    () => cat.setReducedMotion(reduced()),
    passive,
  );
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) {
        leave();
        stopFrames();
        return;
      }
      rebaseClock();
      requestFrame();
    },
    passive,
  );
  requestFrame();

  return {
    reset,
    configure(next) {
      const modeChanged = settings.behavior !== next.behavior;
      const resize =
        settings.mobile !== next.mobile || settings.size !== next.size;
      const preparingChanged = settings.preparing !== next.preparing;
      if (settings.speed !== next.speed) {
        const now = performance.now();
        virtualOrigin = time(now);
        clockOrigin = now;
      }
      const motionChanged = settings.reduced !== next.reduced;
      settings = next;
      if (modeChanged || preparingChanged) leave();
      if (preparingChanged) {
        stopFrames();
        rebaseClock();
        requestFrame();
      }
      cat.setScale(scale());
      if (resize) sizeCanvas();
      if (motionChanged) cat.setReducedMotion(reduced());
    },
    setActive(next) {
      if (active === next) return;
      active = next;
      if (!active) {
        leave();
        stopFrames();
        context.clearRect(0, 0, width, height);
        return;
      }
      rebaseClock();
      requestFrame();
    },
    destroy() {
      events.abort();
      dprEvents?.abort();
      stopFrames();
      release();
      delete canvas.dataset.state;
      context.clearRect(0, 0, width, height);
    },
  };
}
