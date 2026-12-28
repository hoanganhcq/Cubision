<script lang="ts">
  import { onMount } from 'svelte';

  let {
    solving,
    reduced = false,
    override,
  }: {
    solving: boolean;
    reduced?: boolean;
    /** Another cursor (Cat Pet laser/system/hidden) owns the page outside dialogs. */
    override?: 'hidden' | 'native' | undefined;
  } = $props();
  let layer: HTMLDivElement;
  let dot: HTMLSpanElement;
  let ring: HTMLDivElement;
  let ripple: HTMLSpanElement;
  let ringPulse: HTMLDivElement;
  let trail: HTMLSpanElement;
  let refresh: (() => void) | undefined;

  $effect(() => {
    void solving;
    void reduced;
    void override;
    refresh?.();
  });

  onMount(() => {
    const fine = matchMedia('(hover: hover) and (pointer: fine)');
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const root = document.documentElement;
    const lifetime = new AbortController();
    const opts = { passive: true, signal: lifetime.signal };
    let energyAnimations: Animation[] = [];
    let energyGeneration = 0;
    const clearEnergy = () => {
      energyGeneration++;
      for (const animation of energyAnimations) animation.cancel();
      energyAnimations = [];
      ripple.style.visibility = 'hidden';
    };
    const energyRipple = (clickX: number, clickY: number) => {
      clearEnergy();
      if (solving || reduced || motion.matches) return;
      const generation = energyGeneration;
      ripple.style.transform = `translate3d(${clickX}px, ${clickY}px, 0)`;
      ripple.style.visibility = 'visible';
      const animate = (
        element: Element,
        frames: Parameters<Element['animate']>[0],
        duration: number,
        delay = 0,
      ) => {
        const animation = element.animate(frames, {
          duration,
          delay,
          easing: 'ease-out',
          fill: 'both',
        });
        energyAnimations.push(animation);
      };
      animate(
        ringPulse,
        [
          { transform: 'scale(1)', offset: 0 },
          { transform: 'scale(0.7)', offset: 0.1 },
          { transform: 'scale(1.06)', offset: 0.42 },
          { transform: 'scale(0.99)', offset: 0.7 },
          { transform: 'scale(1)', offset: 1 },
        ],
        500,
      );
      ripple.querySelectorAll('.energy-wave').forEach((wave, index) => {
        animate(
          wave,
          [
            {
              transform: 'translate(-50%, -50%) scale(0.24) rotate(0deg)',
              opacity: 0.65,
            },
            {
              transform: `translate(-50%, -50%) scale(${index === 0 ? 0.7 : 1}) rotate(30deg)`,
              opacity: 0,
            },
          ],
          440,
          index * 80,
        );
      });
      ripple.querySelectorAll('.energy-particle').forEach((particle, index) => {
        const angle = ((index * 60 - 90) * Math.PI) / 180;
        const dx = Math.cos(angle),
          dy = Math.sin(angle);
        animate(
          particle,
          [
            {
              transform: `translate(${dx * 12}px, ${dy * 12}px) scale(1)`,
              opacity: 0.8,
            },
            {
              transform: `translate(${dx * 45}px, ${dy * 45}px) scale(0.25)`,
              opacity: 0,
            },
          ],
          480,
        );
      });
      const flash = ripple.querySelector('.energy-flash');
      if (flash)
        animate(
          flash,
          [
            { opacity: 0.9, transform: 'translate(-50%, -50%) scale(0.7)' },
            { opacity: 0, transform: 'translate(-50%, -50%) scale(1.8)' },
          ],
          200,
        );
      void Promise.all(energyAnimations.map((animation) => animation.finished))
        .then(() => {
          if (generation === energyGeneration) clearEnergy();
        })
        .catch(() => {
          /* Repeated clicks and teardown cancel prior energy effects. */
        });
    };
    const originalParent = layer.parentElement;
    // Native modal dialogs live above every z-index. Keep this noninteractive
    // manual popover in the active dialog's subtree and above its top layer.
    const syncLayer = () => {
      const dialogs = [...document.querySelectorAll('dialog[open]')];
      const host = dialogs.at(-1) ?? originalParent;
      if (host && layer.parentElement !== host) host.append(layer);
      if (typeof layer.showPopover === 'function') {
        if (layer.matches(':popover-open')) layer.hidePopover();
        layer.showPopover();
      }
      inspect(document.elementFromPoint(x, y));
      schedule();
    };
    let x = 0,
      y = 0,
      ringX = 0,
      ringY = 0;
    let seen = false,
      mouse = false,
      interactive = false;
    let native = false,
      draggingCube = false;
    let frame: number | undefined;
    let lastFrame = 0,
      trailAt = -Infinity;
    let trailAngle = 0,
      trailLength = 0;

    const inspect = (target: EventTarget | null | undefined) => {
      const el = target instanceof Element ? target : null;
      native = !!el?.closest(
        'input, textarea, select, [contenteditable]:not([contenteditable="false"]), .orbit, [role="textbox"]',
      );
      interactive = !!el?.closest(
        'button:enabled, a[href], [role="button"], summary, label',
      );
    };
    const mode = () => {
      if (
        !fine.matches ||
        !mouse ||
        !seen ||
        native ||
        draggingCube ||
        document.hidden ||
        !document.hasFocus()
      )
        return 'native';
      if (solving) return 'hidden';
      // Modal dialogs sit above the Cat Pet layer, so keep this cursor there.
      if (override && !document.querySelector('dialog[open]')) return override;
      return 'custom';
    };
    const paint = (now: number) => {
      frame = undefined;
      const state = mode();
      if (state === 'native') delete root.dataset.cubisionCursor;
      else root.dataset.cubisionCursor = state;
      layer.style.opacity = state === 'custom' ? '1' : '0';
      if (state !== 'custom') {
        clearEnergy();
        lastFrame = 0;
        return;
      }
      const noMotion = reduced || motion.matches;
      if (noMotion && energyAnimations.length) clearEnergy();
      const dt = lastFrame ? Math.min(64, now - lastFrame) : 16;
      lastFrame = now;
      const blend = noMotion ? 1 : 1 - Math.exp(-dt / 70);
      ringX += (x - ringX) * blend;
      ringY += (y - ringY) * blend;
      dot.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0)`;
      ring.style.setProperty(
        '--cursor-scale',
        String(interactive ? 32 / 24 : 1),
      );
      ring.style.setProperty('--cursor-angle', interactive ? '30deg' : '0deg');
      ring.classList.toggle('hovering', interactive);
      const tailAge = now - trailAt;
      trail.style.opacity =
        !noMotion && tailAge < 130 ? String(0.22 * (1 - tailAge / 130)) : '0';
      trail.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${trailAngle}rad) scaleX(${trailLength})`;
      if (
        Math.hypot(x - ringX, y - ringY) > 0.1 ||
        (!noMotion && tailAge < 130)
      )
        schedule();
      else lastFrame = 0;
    };
    const schedule = () => {
      if (frame === undefined) frame = requestAnimationFrame(paint);
    };
    refresh = schedule;
    const observer = new MutationObserver(syncLayer);
    observer.observe(document.body, {
      subtree: true,
      attributes: true,
      attributeFilter: ['open'],
    });
    syncLayer();
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') {
        mouse = false;
        schedule();
        return;
      }
      const dx = e.clientX - x,
        dy = e.clientY - y;
      if (seen && Math.hypot(dx, dy) > 10) {
        trailAt = performance.now();
        trailAngle = Math.atan2(dy, dx);
        trailLength = Math.min(28, Math.hypot(dx, dy));
      }
      x = e.clientX;
      y = e.clientY;
      if (!seen || !mouse) {
        ringX = x;
        ringY = y;
      }
      seen = true;
      mouse = true;
      inspect(e.composedPath()[0]);
      schedule();
    };
    document.addEventListener('pointermove', move, opts);
    document.addEventListener(
      'pointerover',
      (e) => {
        inspect(e.composedPath()[0]);
        schedule();
      },
      opts,
    );
    document.addEventListener(
      'pointerdown',
      (e) => {
        if (e.pointerType !== 'mouse') {
          mouse = false;
          schedule();
          return;
        }
        inspect(e.composedPath()[0]);
        draggingCube = !!(
          e.target instanceof Element && e.target.closest('.orbit')
        );
        if (mode() === 'custom' && e.button === 0) {
          energyRipple(e.clientX, e.clientY);
        }
        schedule();
      },
      opts,
    );
    window.addEventListener(
      'pointerup',
      () => {
        draggingCube = false;
        schedule();
      },
      opts,
    );
    window.addEventListener(
      'pointercancel',
      () => {
        draggingCube = false;
        seen = false;
        schedule();
      },
      opts,
    );
    document.addEventListener(
      'pointerout',
      (e) => {
        if (!e.relatedTarget) {
          seen = false;
          schedule();
        }
      },
      opts,
    );
    window.addEventListener(
      'blur',
      () => {
        seen = false;
        draggingCube = false;
        schedule();
      },
      opts,
    );
    document.addEventListener('visibilitychange', schedule, opts);
    document.addEventListener(
      'scroll',
      () => {
        inspect(document.elementFromPoint(x, y));
        schedule();
      },
      { ...opts, capture: true },
    );
    fine.addEventListener('change', schedule, opts);
    motion.addEventListener('change', schedule, opts);
    return () => {
      lifetime.abort();
      clearEnergy();
      observer.disconnect();
      if (layer.matches(':popover-open')) layer.hidePopover();
      originalParent?.append(layer);
      refresh = undefined;
      if (frame !== undefined) cancelAnimationFrame(frame);
      delete root.dataset.cubisionCursor;
    };
  });
</script>

<div
  class="custom-cursor"
  popover="manual"
  bind:this={layer}
  aria-hidden="true"
>
  <span class="cursor-trail" bind:this={trail}></span>
  <span class="cursor-ripple" bind:this={ripple}>
    {#each [0, 1] as wave (wave)}
      <svg
        class="energy-wave"
        viewBox="-50 -50 100 100"
        width="100"
        height="100"
        fill="none"
      >
        <polygon
          points="0,-50 43.301,-25 43.301,25 0,50 -43.301,25 -43.301,-25"
          stroke="#A78BFA"
          stroke-width="1"
          vector-effect="non-scaling-stroke"
        />
      </svg>
    {/each}
    {#each [0, 1, 2, 3, 4, 5] as particle (particle)}
      <span class="energy-particle"></span>
    {/each}
    <span class="energy-flash"></span>
  </span>
  <div class="cursor-ring" bind:this={ring}>
    <div class="cursor-pulse" bind:this={ringPulse}>
      <svg viewBox="0 0 26 26" width="26" height="26" fill="none">
        <path
          d="M11.5 2.2 Q13 1.3 14.5 2.2 L22 6.6 Q23.5 7.5 23.5 9.2 V16.8 Q23.5 18.5 22 19.4 L14.5 23.8 Q13 24.7 11.5 23.8 L4 19.4 Q2.5 18.5 2.5 16.8 V9.2 Q2.5 7.5 4 6.6 Z"
          stroke="currentColor"
          stroke-width="1"
          vector-effect="non-scaling-stroke"
        />
      </svg>
    </div>
  </div>
  <span class="cursor-dot" bind:this={dot}></span>
</div>

<style>
  :global(html[data-cubision-cursor] .app-shell),
  :global(html[data-cubision-cursor] .app-shell *) {
    cursor: none !important;
  }
  :global(html[data-cubision-cursor] dialog::backdrop) {
    cursor: none !important;
  }
  .custom-cursor {
    position: fixed;
    inset: 0;
    pointer-events: none;
    z-index: 10000;
    opacity: 0;
    color: #a78bfa;
    margin: 0;
    padding: 0;
    border: 0;
    width: 100vw;
    height: 100vh;
    max-width: none;
    max-height: none;
    overflow: visible;
    background: transparent;
  }
  .custom-cursor::backdrop {
    pointer-events: none;
    background: transparent;
  }
  .custom-cursor > * {
    position: absolute;
    left: 0;
    top: 0;
    will-change: transform;
    pointer-events: none;
  }
  .cursor-dot::after {
    content: '';
    display: block;
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: #f3edff;
    box-shadow: 0 0 2px #a78bfa80;
    transform: translate(-50%, -50%);
  }
  .cursor-ring svg {
    display: block;
    width: 24px;
    height: 24px;
    overflow: visible;
    transform: translate(-50%, -50%) rotate(var(--cursor-angle, 0deg))
      scale(var(--cursor-scale, 1));
    transition:
      transform 150ms ease,
      filter 150ms ease;
    filter: drop-shadow(0 0 2px #a78bfa55);
  }
  .cursor-ring:global(.hovering) svg {
    filter: drop-shadow(0 0 3px #a78bfaaa);
  }
  .cursor-pulse {
    transform-origin: 0 0;
  }
  .cursor-ripple {
    visibility: hidden;
  }
  .energy-wave {
    position: absolute;
    left: 0;
    top: 0;
    overflow: visible;
    filter: drop-shadow(0 0 2px #a78bfa99);
  }
  .energy-particle {
    position: absolute;
    left: -1px;
    top: -1px;
    width: 2px;
    height: 2px;
    border-radius: 50%;
    background: #ede3ff;
    box-shadow: 0 0 3px #a78bfa;
  }
  .energy-flash {
    position: absolute;
    left: 0;
    top: 0;
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #f8f3ff;
    box-shadow: 0 0 6px #a78bfa;
  }
  .cursor-trail {
    width: 1px;
    height: 2px;
    background: linear-gradient(90deg, transparent, #a78bfa);
    transform-origin: right center;
    margin-left: -1px;
    border-radius: 50%;
  }
  :global([data-theme='light']) .cursor-dot::after {
    background: #70549e;
    box-shadow: 0 0 0 1px #f3edff;
  }
  @media (prefers-reduced-motion: reduce) {
    .cursor-ring svg {
      transition: none;
    }
  }
</style>
