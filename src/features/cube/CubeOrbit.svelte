<script lang="ts">
  import { Rotate3d, RotateCcw } from '@lucide/svelte';
  import type { TwistyPlayer } from 'cubing/twisty';
  import { t } from '../../ui/i18n.svelte';

  let { scramble }: { scramble: string } = $props();
  let player = $state.raw<TwistyPlayer>();
  let loading = $state(true);
  let failed = $state(false);
  let moved = $state(false);
  let retry = $state(0);

  function resetView() {
    if (!player) return;
    player.experimentalModel.twistySceneModel.orbitCoordinatesRequest.set(
      'auto',
    );
    moved = false;
  }

  $effect(() => {
    void retry;
    let live = true;
    let cleanupOrbit: (() => void) | undefined;
    loading = true;
    failed = false;
    moved = false;
    import('cubing/twisty')
      .then(({ TwistyPlayer }) => {
        if (!live) return;
        const instance = new TwistyPlayer({
          puzzle: '3x3x3',
          experimentalSetupAlg: scramble,
          controlPanel: 'none',
          background: 'none',
          hintFacelets: 'none',
          viewerLink: 'none',
          experimentalMovePressInput: 'none',
          cameraLatitudeLimit: 90,
        });
        const orbit =
          instance.experimentalModel.twistySceneModel.orbitCoordinates;
        let home: { latitude: number; longitude: number } | undefined;
        const onOrbit = (coords: { latitude: number; longitude: number }) => {
          if (!live) return;
          if (!home) {
            home = { latitude: coords.latitude, longitude: coords.longitude };
            return;
          }
          moved =
            Math.abs(coords.latitude - home.latitude) > 0.6 ||
            Math.abs(coords.longitude - home.longitude) > 0.6;
        };
        orbit.addFreshListener(onOrbit);
        cleanupOrbit = () => orbit.removeFreshListener(onOrbit);
        player = instance;
        loading = false;
      })
      .catch(() => {
        if (live) {
          failed = true;
          loading = false;
        }
      });
    return () => {
      live = false;
      cleanupOrbit?.();
      player = undefined;
    };
  });

  $effect(() => {
    if (player) player.experimentalSetupAlg = scramble;
  });
</script>

<div class="orbit-wrap">
  <div
    class="orbit"
    aria-label={t('Drag to rotate the cube')}
    role="img"
    ondblclick={resetView}
    {@attach (host) => {
      if (!player) return;
      const current = player;
      host.append(current);
      return () => current.remove();
    }}
  >
    {#if loading}
      <p class="orbit-status" role="status">{t('Rendering cube…')}</p>
    {/if}
  </div>
  {#if failed}
    <button type="button" class="orbit-retry" onclick={() => retry++}>
      {t('Preview failed · Retry')}
    </button>
  {:else}
    <div class="orbit-bar">
      <span class="orbit-hint">
        <Rotate3d size={13} aria-hidden="true" />{t('Drag to rotate the cube')}
      </span>
      <button
        type="button"
        class="orbit-reset"
        disabled={!moved}
        title={t('Reset view')}
        aria-label={t('Reset view')}
        onclick={resetView}
      >
        <RotateCcw size={12} aria-hidden="true" /><span>{t('Reset view')}</span>
      </button>
    </div>
  {/if}
</div>
