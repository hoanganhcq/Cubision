<script lang="ts">
  import { Compass, Rotate3d, RotateCcw } from '@lucide/svelte';
  import type { KTransformation, KPuzzle } from 'cubing/kpuzzle';
  import type { TwistyPlayer } from 'cubing/twisty';
  import { untrack } from 'svelte';
  import {
    faceletsToCubingTransformation,
    IDENTITY_QUATERNION,
    quaternionDelta,
    slerpQuaternion,
    type CubeQuaternion,
  } from '../../core/cube/smart-cube';
  import { t } from '../../ui/i18n.svelte';
  import type { LiveCubeRenderEvent } from './smart-cube.svelte';

  interface QuaternionSink {
    quaternion: {
      set(x: number, y: number, z: number, w: number): unknown;
    };
  }
  interface RenderableVantage {
    scheduleRender(): void;
  }

  let {
    scramble,
    live = false,
    stage = false,
    gyroResetRevision = 0,
    subscribeLiveCube,
    subscribeGyro,
    onResetGyro,
  }: {
    scramble: string;
    live?: boolean;
    stage?: boolean;
    gyroResetRevision?: number;
    subscribeLiveCube?:
      | ((listener: (event: LiveCubeRenderEvent) => void) => () => void)
      | undefined;
    subscribeGyro?:
      ((listener: (q: CubeQuaternion) => void) => () => void) | undefined;
    onResetGyro?: (() => void) | undefined;
  } = $props();

  let player = $state.raw<TwistyPlayer>();
  let kpuzzle = $state.raw<KPuzzle>();
  let transformCtor = $state.raw<typeof KTransformation>();
  let puzzleObj = $state.raw<QuaternionSink>();
  let vantages = $state.raw<readonly RenderableVantage[]>([]);
  let loading = $state(true);
  let failed = $state(false);
  let moved = $state(false);
  let retry = $state(0);

  function resetView() {
    if (player) {
      player.experimentalModel.twistySceneModel.orbitCoordinatesRequest.set(
        live ? { latitude: 25, longitude: 0 } : 'auto',
      );
    }
    onResetGyro?.();
    moved = false;
  }

  // Mount TwistyPlayer ONCE (re-runs ONLY on manual error retry — never on moves/scramble/gyro).
  $effect(() => {
    void retry;
    const initialLive = untrack(() => live);
    const initialScramble = untrack(() => scramble);
    let mounted = true;
    let cleanupOrbit: (() => void) | undefined;
    loading = true;
    failed = false;
    moved = false;

    Promise.all([import('cubing/twisty'), import('cubing/kpuzzle')])
      .then(
        async ([
          { TwistyPlayer },
          { KTransformation: KTransformationCtor },
        ]) => {
          if (!mounted) return;
          const instance = new TwistyPlayer({
            puzzle: '3x3x3',
            experimentalSetupAlg: initialLive ? '' : initialScramble,
            controlPanel: 'none',
            background: 'none',
            hintFacelets: 'none',
            viewerLink: 'none',
            experimentalMovePressInput: 'none',
            cameraLatitude: 25,
            cameraLongitude: initialLive ? 0 : 28,
            cameraLatitudeLimit: 90,
            tempoScale: initialLive ? 5 : 1,
          });
          // Share TwistyPlayer's own KPuzzle instance so KTransformation always matches its indexer.
          const loadedPuzzle = await instance.experimentalModel.kpuzzle.get();
          if (!mounted) return;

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
      puzzleObj = undefined;
      vantages = [];
    };
  });

  // Reset the camera as well as the sensor reference, including toolbar/keyboard resets.
  $effect(() => {
    void gyroResetRevision;
    if (player && live) {
      player.experimentalModel.twistySceneModel.orbitCoordinatesRequest.set({
        latitude: 25,
        longitude: 0,
      });
      moved = false;
    }
  });

  // Static scramble mode (when NOT connected to a live smart cube).
  $effect(() => {
    if (!player || live) return;
    player.tempoScale = 1;
    player.experimentalModel.setupTransformation.set(null);
    player.alg = '';
    player.experimentalSetupAlg = scramble;
  });

  // Live smart-cube facelets sync + animated move stream.
  $effect(() => {
    const activePlayer = player;
    const activePuzzle = kpuzzle;
    const Ctor = transformCtor;
    if (!activePlayer || !activePuzzle || !Ctor || !live || !subscribeLiveCube)
      return;

    activePlayer.tempoScale = 5;
    const unsubscribe = subscribeLiveCube((event) => {
      if (event.type === 'sync') {
        const transData = faceletsToCubingTransformation(event.facelets);
        activePlayer.experimentalSetupAlg = '';
        activePlayer.alg = '';
        activePlayer.experimentalModel.setupTransformation.set(
          transData ? new Ctor(activePuzzle, transData) : null,
        );
        for (const v of vantages) v.scheduleRender();
      } else {
        activePlayer.experimentalAddMove(event.move);
      }
    });

    return () => {
      unsubscribe();
    };
  });

  // Real-time 3D gyroscope quaternion slerp loop (runs outside Svelte DOM reconciliation).
  $effect(() => {
    const obj = puzzleObj;
    const activeVantages = vantages;
    if (!live || !subscribeGyro || !obj || activeVantages.length === 0) {
      if (obj) {
        obj.quaternion.set(0, 0, 0, 1);
        for (const v of activeVantages) v.scheduleRender();
      }
      return;
    }

    let displayed: CubeQuaternion = IDENTITY_QUATERNION;
    let target: CubeQuaternion = IDENTITY_QUATERNION;
    let rafId: number | undefined;

    const applyQuaternion = (q: CubeQuaternion) => {
      obj.quaternion.set(q.x, q.y, q.z, q.w);
      for (const v of activeVantages) v.scheduleRender();
    };

    const step = () => {
      rafId = undefined;
      if (quaternionDelta(displayed, target) > 0.000015) {
        displayed = slerpQuaternion(displayed, target, 0.36);
        applyQuaternion(displayed);
        rafId = requestAnimationFrame(step);
      } else if (displayed !== target) {
        displayed = target;
        applyQuaternion(displayed);
      }
    };

    const unsubscribe = subscribeGyro((next) => {
      target = next;
      if (
        next.x === 0 &&
        next.y === 0 &&
        next.z === 0 &&
        next.w === 1 &&
        quaternionDelta(displayed, next) > 0.02
      ) {
        displayed = IDENTITY_QUATERNION;
        applyQuaternion(displayed);
        return;
      }
      if (rafId === undefined) {
        rafId = requestAnimationFrame(step);
      }
    });

    return () => {
      unsubscribe();
      if (rafId !== undefined) cancelAnimationFrame(rafId);
      obj.quaternion.set(0, 0, 0, 1);
      for (const v of activeVantages) v.scheduleRender();
    };
  });
</script>

<div class={['orbit-wrap', { 'is-stage': stage }]}>
  <div
    class="orbit"
    aria-label={stage
      ? t('Double-click to reset orientation')
      : t('Drag to rotate the cube')}
    title={stage ? t('Double-click to reset orientation') : undefined}
    role="img"
    ondblclick={resetView}
    {@attach (host) => {
      if (!player) return;
      const current = player;
      let alive = true;
      host.append(current);

      // Resolve ThreeJS Object3D and Twisty3DVantage AFTER custom element connects to the live DOM.
      void (async () => {
        try {
          const obj = await current.experimentalCurrentThreeJSPuzzleObject();
          if (!alive) return;
          let loadedVantages = [
            ...(await current.experimentalCurrentVantages()),
          ];
          for (let i = 0; i < 20 && alive && loadedVantages.length === 0; i++) {
            await new Promise((r) => requestAnimationFrame(r));
            loadedVantages = [...(await current.experimentalCurrentVantages())];
          }
          if (!alive) return;
          puzzleObj = obj;
          vantages = loadedVantages;
        } catch {
          /* Face turns via experimentalAddMove continue working even if ThreeJS object hook is unavailable. */
        }
      })();

      return () => {
        alive = false;
        puzzleObj = undefined;
        vantages = [];
        current.remove();
      };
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
  {:else if !stage}
    <div class="orbit-bar">
      <span class="orbit-hint">
        <Rotate3d size={13} aria-hidden="true" />{t('Drag to rotate the cube')}
      </span>
      <button
        type="button"
        class="orbit-reset"
        disabled={!moved && !onResetGyro}
        title={onResetGyro ? t('Reset gyro') : t('Reset view')}
        aria-label={onResetGyro ? t('Reset gyro') : t('Reset view')}
        onclick={resetView}
      >
        {#if onResetGyro}<Compass
            size={12}
            aria-hidden="true"
          />{:else}<RotateCcw size={12} aria-hidden="true" />{/if}<span>
          {onResetGyro ? t('Reset gyro') : t('Reset view')}
        </span>
      </button>
    </div>
  {/if}
</div>
