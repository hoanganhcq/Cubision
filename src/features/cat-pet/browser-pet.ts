// Viewport host for the vendored Cat Cursor Pet engine. Ported from
// CatCursor `src/playground/browser-pet.ts`: the same clock, input mapping,
// grip/scroll handling and RAF loop, but listening on `window` so the
// overlay can stay `pointer-events: none` over the whole app.
import controller from './vendor/controller.js';
import rig from './vendor/rig.js';

export interface PetRuntimeSettings {
  follow: boolean;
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

const MAX_DPR = 2;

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

  const time = (now: number) =>
    Math.max(virtualTime, virtualOrigin + (now - clockOrigin) * settings.speed);
  const scale = () => settings.size / 100;
  const reduced = () => settings.reduced || reducedMotion.matches;
  const acceptsInput = () => active && settings.follow && !document.hidden;
  const running = () => active && !document.hidden;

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
    const ratio = Math.min(devicePixelRatio || 1, MAX_DPR);
    const pixelWidth = Math.ceil(width * ratio);
    const pixelHeight = Math.ceil(height * ratio);
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
    context.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0);
    cat?.setBounds(width, height);
    if (!events.signal.aborted) watchRatio();
  }

  function point(event: PointerEvent) {
    const margin = Math.min(settings.size * 0.38, width / 2, height / 2);
    const top = Math.min(settings.size * 0.76, height / 2);
    return {
      x: Math.max(margin, Math.min(width - margin, event.clientX)),
      y: Math.max(top, Math.min(height - margin, event.clientY)),
    };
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
    cat = controller.create({
      x: width * 0.5,
      y: height * 0.58,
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
    const dt = previous
      ? Math.max(0, Math.min(0.05, (now - previous) / 1000))
      : 1 / 60;
    previous = now;
    if (held && now - held.start >= 420) startGrip();
    virtualTime = time(now);
    const elapsed = lastRenderedTime
      ? (virtualTime - lastRenderedTime) / 1000
      : dt * settings.speed;
    lastRenderedTime = virtualTime;
    const pose = cat.update(
      Math.max(0.0001, Math.min(elapsed, 0.05)),
      virtualTime,
    );
    context.clearRect(0, 0, width, height);
    rig.draw(context, pose.pose, {
      x: pose.x,
      y: pose.y,
      scale: pose.scale,
      coat: 'black',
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
    release();
    cat.pointerLeave();
  }

  sizeCanvas();
  reset();
  window.addEventListener('resize', sizeCanvas, passive);
  window.addEventListener(
    'pointermove',
    (event) => {
      if (!acceptsInput() || event.pointerType === 'touch') return;
      if (held?.id === event.pointerId) {
        if (!(event.buttons & 1)) release();
        else if (
          Math.hypot(event.clientX - held.x, event.clientY - held.y) > 10
        )
          startGrip();
      }
      const samples = event.getCoalescedEvents?.();
      for (const sample of samples?.length ? samples : [event]) {
        const { x, y } = point(sample);
        cat.pointerMove(x, y, time(sample.timeStamp));
      }
    },
    capture,
  );
  window.addEventListener(
    'pointerdown',
    (event) => {
      if (
        !acceptsInput() ||
        event.pointerType === 'touch' ||
        event.button > 2 ||
        event.button < 0
      )
        return;
      const { x, y } = point(event);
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
      cat.press(side, x, y, time(event.timeStamp));
    },
    capture,
  );
  for (const type of ['pointerup', 'pointercancel'] as const) {
    window.addEventListener(
      type,
      (event) => {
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
      if (settings.follow && !next.follow) leave();
      if (settings.speed !== next.speed) {
        const now = performance.now();
        virtualOrigin = time(now);
        clockOrigin = now;
      }
      const motionChanged = settings.reduced !== next.reduced;
      settings = next;
      cat.setScale(scale());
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
