<script lang="ts">
  import { untrack } from 'svelte';
  import { Rotate3d, RotateCcw } from '@lucide/svelte';
  import type { KTransformation, KPuzzle } from 'cubing/kpuzzle';
  import type { TwistyPlayer } from 'cubing/twisty';
  import {
    faceletsToCubingTransformation,
    SOLVED_FACELETS,
  } from '../../core/cube/smart-cube';
  import { t } from '../../ui/i18n.svelte';

  let {
    scramble,
    live = false,
    baseFacelets = SOLVED_FACELETS,
    syncSeq = 0,
    moveSeq = 0,
    lastMove = '',
  }: {
    scramble: string;
    live?: boolean;
    baseFacelets?: string;
    syncSeq?: number;
    moveSeq?: number;
    lastMove?: string;
  } = $props();
  let player = $state.raw<TwistyPlayer>();
  let kpuzzle = $state.raw<KPuzzle>();
  let transformCtor = $state.raw<typeof KTransformation>();
  let loading = $state(true);
  let failed = $state(false);
  let moved = $state(false);
  let retry = $state(0);
  let appliedSyncSeq = -1;
  let appliedMoveSeq = 0;

  function resetView() {
    if (!player) return;
    player.experimentalModel.twistySceneModel.orbitCoordinatesRequest.set(
      'auto',
    );
    moved = false;
  }

  $effect(() => {
    void retry;
    let mounted = true;
    let cleanupOrbit: (() => void) | undefined;
    loading = true;
    failed = false;
    moved = false;
    appliedSyncSeq = -1;
    // Snapshot only: moves update the existing player, never its lifecycle.
    appliedMoveSeq = untrack(() => moveSeq);
    Promise.all([
      import('cubing/twisty'),
      import('cubing/puzzles'),
      import('cubing/kpuzzle'),
    ])
      .then(
        async ([
          { TwistyPlayer },
          { cube3x3x3 },
          { KTransformation: KTransformationCtor },
        ]) => {
          const loadedPuzzle = await cube3x3x3.kpuzzle();
          if (!mounted) return;
          const instance = new TwistyPlayer({
            puzzle: '3x3x3',
            experimentalSetupAlg: live ? '' : scramble,
            controlPanel: 'none',
            background: 'none',
            hintFacelets: 'none',
            viewerLink: 'none',
            experimentalMovePressInput: 'none',
            cameraLatitudeLimit: 90,
            tempoScale: live ? 4 : 1,
          });
          const orbit =
            instance.experimentalModel.twistySceneModel.orbitCoordinates;
          let home: { latitude: number; longitude: number } | undefined;
          const onOrbit = (coords: { latitude: number; longitude: number }) => {
            if (!mounted) return;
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
          transformCtor = KTransformationCtor;
          kpuzzle = loadedPuzzle;
          player = instance;
          loading = false;
        },
      )
      .catch(() => {
        if (mounted) {
          failed = true;
          loading = false;
        }
      });
    return () => {
      mounted = false;
      cleanupOrbit?.();
      player = undefined;
      kpuzzle = undefined;
      transformCtor = undefined;
    };
  });

  $effect(() => {
    if (!player || !kpuzzle || !transformCtor) return;
    if (!live) {
      appliedSyncSeq = -1;
      appliedMoveSeq = moveSeq;
      player.tempoScale = 1;
      player.experimentalModel.setupTransformation.set(null);
      player.alg = '';
      player.experimentalSetupAlg = scramble;
      return;
    }
    player.tempoScale = 4;
    if (appliedSyncSeq !== syncSeq) {
      appliedSyncSeq = syncSeq;
      appliedMoveSeq = moveSeq;
      const transData = faceletsToCubingTransformation(baseFacelets);
      player.experimentalSetupAlg = '';
      player.alg = '';
      if (transData) {
        const Ctor = transformCtor;
        player.experimentalModel.setupTransformation.set(
          new Ctor(kpuzzle, transData),
        );
      } else {
        player.experimentalModel.setupTransformation.set(null);
      }
    }
  });

  $effect(() => {
    if (!player || !live) return;
    if (moveSeq !== appliedMoveSeq && lastMove) {
      appliedMoveSeq = moveSeq;
      player.experimentalAddMove(lastMove);
    }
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
