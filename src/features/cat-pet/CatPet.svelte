<script lang="ts">
  import { untrack } from 'svelte';
  import type { CatPetPreferences } from './cat-pet.svelte';
  import { catVisible, type CatActivity } from './settings';
  import type { PetHandle, PetRuntimeSettings } from './browser-pet';
  import type { LaserHandle, LaserSettings } from './laser-pointer';

  let {
    prefs,
    activity,
    reduced,
    preparing,
  }: {
    prefs: CatPetPreferences;
    activity: CatActivity;
    reduced: boolean;
    preparing: boolean;
  } = $props();
  let host: HTMLDivElement;
  let canvas: HTMLCanvasElement;
  // Handles are plain objects: engine frames never touch Svelte state.
  let pet = $state.raw<PetHandle>();
  let laser = $state.raw<LaserHandle>();

  const settings = $derived(prefs.settings);
  const runtime: PetRuntimeSettings = $derived({
    appearance: settings.appearance,
    behavior: settings.behavior,
    mobile: prefs.mobile,
    preparing,
    size: settings.size,
    speed: settings.speed,
    reduced,
  });
  const laserSettings: LaserSettings = $derived({
    size: settings.laserSize,
    glow: settings.laserGlow,
    color: settings.laserColor,
  });
  const visible = $derived(catVisible(settings, activity));
  const useLaser = $derived(
    prefs.active && prefs.finePointer && settings.cursorStyle === 'laser',
  );

  // Mount at most one engine; the module and vendor chunk load on first use.
  $effect(() => {
    if (!prefs.active) return;
    let cancelled = false;
    let handle: PetHandle | undefined;
    import('./browser-pet')
      .then(({ mountPet }) => {
        if (cancelled) return;
        handle = mountPet(
          canvas,
          untrack(() => runtime),
        );
        handle.setActive(untrack(() => visible));
        pet = handle;
      })
      .catch(() => {
        if (!cancelled) prefs.error = 'Cat Pet could not be loaded.';
      });
    return () => {
      cancelled = true;
      handle?.destroy();
      pet = undefined;
    };
  });

  $effect(() => {
    if (!useLaser) return;
    let cancelled = false;
    let handle: LaserHandle | undefined;
    import('./laser-pointer')
      .then(({ mountLaserPointer }) => {
        if (cancelled) return;
        handle = mountLaserPointer(
          host,
          untrack(() => laserSettings),
        );
        handle.setActive(untrack(() => activity !== 'solving'));
        laser = handle;
      })
      .catch(() => {
        if (!cancelled) prefs.error = 'Cat Pet could not be loaded.';
      });
    return () => {
      cancelled = true;
      handle?.destroy();
      laser = undefined;
    };
  });

  $effect(() => pet?.configure(runtime));
  $effect(() => pet?.setActive(visible));
  $effect(() => laser?.configure(laserSettings));
  // Cubision's own cursor is hidden while solving; the laser follows suit.
  $effect(() => laser?.setActive(activity !== 'solving'));
  $effect(() => {
    if (prefs.resetRequest) untrack(() => pet)?.reset();
  });
</script>

<div
  class="cat-pet-layer"
  bind:this={host}
  aria-hidden="true"
  data-active={prefs.active ? '' : undefined}
  data-reduced={reduced ? '' : undefined}
  data-visible={visible ? '' : undefined}
  data-follows={settings.behavior === 'auto' || settings.behavior === 'follow'
    ? ''
    : undefined}
>
  <canvas class="cat-pet-canvas" bind:this={canvas}></canvas>
</div>

<style>
  .cat-pet-layer {
    position: fixed;
    inset: 0;
    z-index: 200;
    pointer-events: none;
    overflow: hidden;
    contain: strict;
    padding: env(safe-area-inset-top) env(safe-area-inset-right)
      env(safe-area-inset-bottom) env(safe-area-inset-left);
    display: none;
  }
  .cat-pet-layer[data-active] {
    display: block;
  }
  .cat-pet-canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
    visibility: hidden;
  }
  .cat-pet-layer[data-visible] .cat-pet-canvas {
    visibility: visible;
  }
  /* Let the browser own vertical scroll and zoom. Only static text surfaces
     without horizontal controls opt into horizontal pointer dragging. */
  .cat-pet-layer[data-active][data-visible][data-follows]
    ~ :global(.workspace .scramble-panel .algorithm) {
    touch-action: pan-y pinch-zoom;
  }
</style>
