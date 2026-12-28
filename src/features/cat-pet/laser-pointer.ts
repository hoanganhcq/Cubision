// Ported from CatCursor `src/playground/laser-pointer.ts`. The laser tracks the
// raw pointer position over the viewport (not a stage) and never adds a RAF;
// CSS handles the glow, breathing and click flash. Hiding the system cursor is
// delegated to Cubision's CustomCursor, which still owns modal dialogs.
import './laser-pointer.css';

export interface LaserSettings {
  size: number;
  glow: number;
  color: string;
}

export interface LaserHandle {
  configure(settings: LaserSettings): void;
  setActive(active: boolean): void;
  destroy(): void;
}

export function mountLaserPointer(
  host: HTMLElement,
  initial: LaserSettings,
): LaserHandle {
  const dot = document.createElement('span');
  dot.className = 'laser-pointer';
  dot.setAttribute('aria-hidden', 'true');
  const events = new AbortController();
  const options = { passive: true, signal: events.signal };
  const capture = { ...options, capture: true };
  let active = true;
  let idleTimer: number | undefined;
  let pointer: { x: number; y: number } | undefined;

  function hide() {
    window.clearTimeout(idleTimer);
    idleTimer = undefined;
    pointer = undefined;
    delete host.dataset.laserActive;
    dot.classList.remove('is-idle', 'is-flashing');
  }

  function place(x: number, y: number) {
    if (
      !active ||
      x < 0 ||
      y < 0 ||
      x >= window.innerWidth ||
      y >= window.innerHeight
    ) {
      hide();
      return false;
    }
    dot.style.setProperty('--laser-x', `${x}px`);
    dot.style.setProperty('--laser-y', `${y}px`);
    host.dataset.laserActive = 'true';
    return true;
  }

  function track(event: PointerEvent) {
    if (
      event.pointerType === 'touch' ||
      document.hidden ||
      !place(event.clientX, event.clientY)
    )
      return;
    if (pointer?.x === event.clientX && pointer.y === event.clientY) return;
    pointer = { x: event.clientX, y: event.clientY };
    window.clearTimeout(idleTimer);
    dot.classList.remove('is-idle');
    idleTimer = window.setTimeout(() => {
      idleTimer = undefined;
      dot.classList.add('is-idle');
    }, 130);
  }

  function reposition() {
    if (pointer) place(pointer.x, pointer.y);
  }

  host.append(dot);
  window.addEventListener('pointermove', track, capture);
  window.addEventListener(
    'pointerdown',
    (event) => {
      if (event.pointerType === 'touch') {
        hide();
        return;
      }
      track(event);
      if (!pointer) return;
      // Restart the flash even when another click arrives within 150 ms.
      dot.classList.remove('is-flashing');
      void dot.offsetWidth;
      dot.classList.add('is-flashing');
    },
    capture,
  );
  dot.addEventListener(
    'animationend',
    (event) => {
      if (event.animationName === 'laser-flash')
        dot.classList.remove('is-flashing');
    },
    options,
  );
  document.addEventListener(
    'pointerout',
    (event) => {
      if (!event.relatedTarget) hide();
    },
    options,
  );
  window.addEventListener('pointercancel', hide, options);
  window.addEventListener('dragstart', hide, capture);
  window.addEventListener('blur', hide, options);
  window.addEventListener('resize', reposition, options);
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) hide();
    },
    options,
  );

  function configure(settings: LaserSettings) {
    dot.style.setProperty('--laser-size', `${settings.size}px`);
    dot.style.setProperty('--laser-glow', String(settings.glow / 100));
    dot.style.setProperty('--laser-color', settings.color);
  }

  configure(initial);
  return {
    configure,
    setActive(next) {
      active = next;
      if (!active) hide();
    },
    destroy() {
      events.abort();
      hide();
      dot.remove();
    },
  };
}
