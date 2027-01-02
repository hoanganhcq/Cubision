<script lang="ts">
  import {
    Check,
    ChevronLeft,
    ChevronRight,
    ChevronsLeft,
    ChevronsRight,
    Copy,
    Pause,
    Play,
    RotateCcw,
  } from '@lucide/svelte';
  import { onDestroy, untrack } from 'svelte';
  import CubeOrbit from './CubeOrbit.svelte';
  import type { LiveCubeRenderEvent } from './smart-cube.svelte';
  import {
    analyzeReconstructionTimeline,
    gyroAt,
    mergeDisplayMoves,
    movesDoneAt,
    replayStates,
    type DisplayMoveToken,
    type Reconstruction,
    type ReconstructionPhaseKey,
    type ReconstructionPhaseRow,
  } from '../../core/cube/reconstruction';
  import {
    IDENTITY_QUATERNION,
    type CubeQuaternion,
  } from '../../core/cube/smart-cube';
  import { viewNotation } from '../../core/cube/view-notation';
  import { formatDuration } from '../../core/timer/format-duration';
  import { locale, t } from '../../ui/i18n.svelte';

  let {
    record,
    scramble = '',
    solvedAt = '',
    displayTime = '',
    penalty = 'NONE',
    inspectionMs = null,
    reduced = false,
    onCopyScramble,
  }: {
    record: Reconstruction;
    scramble?: string;
    solvedAt?: string;
    displayTime?: string;
    penalty?: 'NONE' | 'PLUS2' | 'DNF';
    inspectionMs?: number | null;
    reduced?: boolean;
    onCopyScramble?: (() => void) | undefined;
  } = $props();

  const SPEEDS = [0.25, 0.5, 1, 2] as const;
  /** Animate at most this many turns per frame; bigger jumps re-sync instantly. */
  const MAX_ANIMATED_STEP = 3;

  const PHASE_COLORS: Record<ReconstructionPhaseKey, string> = {
    cross: '#34d399',
    f2l: '#5b6ef5',
    oll: '#d97736',
    pll: '#d64560',
    solve: '#8b7cf6',
  };

  const CHART_W = 560;
  const CHART_H = 140;
  const PAD_L = 32;
  const PAD_R = 10;
  const PAD_T = 12;
  const PAD_B = 20;
  const PLOT_W = CHART_W - PAD_L - PAD_R;
  const PLOT_H = CHART_H - PAD_T - PAD_B;

  const states = $derived(replayStates(record));
  const timeline = $derived(analyzeReconstructionTimeline(record));
  const hasGyro = $derived(record.gyro !== null);
  /** Hand-relative names + cube rotations from gyro; null keeps colour notation. */
  const notation = $derived(viewNotation(record));
  let notationMode = $state<'view' | 'color'>('view');
  const viewing = $derived(notation !== null && notationMode === 'view');
  const moveLabel = (i: number) =>
    (viewing ? notation?.moves[i] : undefined) ?? record.moves[i] ?? '';
  const rotationsAt = (i: number): readonly string[] =>
    (viewing ? notation?.rotationsBefore[i] : undefined) ?? [];
  const rowTokens = (row: ReconstructionPhaseRow): DisplayMoveToken[] =>
    mergeDisplayMoves(
      row.startIndex,
      row.endIndex,
      moveLabel,
      (i) => record.moves[i] ?? '',
      rotationsAt,
    );
  const totalDuration = $derived(Math.max(1, record.endMs));

  let positionMs = $state(0);
  let index = $state(0);
  let playing = $state(false);
  let speed = $state<(typeof SPEEDS)[number]>(1);
  let gyroOn = $state(true);
  let viewResetRev = $state(0);
  let copiedScramble = $state(false);
  let scrubbing = $state(false);
  let playStopAtMs = $state<number | null>(null);

  let shown = 0;
  let cubeListeners: ((event: LiveCubeRenderEvent) => void)[] = [];
  let gyroListeners: ((q: CubeQuaternion) => void)[] = [];
  let rafId: number | undefined;
  let lastFrameMs = 0;
  let copyTimer: number | undefined;

  function subscribeLiveCube(listener: (event: LiveCubeRenderEvent) => void) {
    cubeListeners = [...cubeListeners, listener];
    // Called from the renderer's effect: do not let it track replay state.
    untrack(() => {
      listener({
        type: 'sync',
        facelets: states[index] ?? record.startFacelets,
      });
      shown = index;
    });
    return () => {
      cubeListeners = cubeListeners.filter((fn) => fn !== listener);
    };
  }
  function subscribeGyro(listener: (q: CubeQuaternion) => void) {
    gyroListeners = [...gyroListeners, listener];
    listener(untrack(currentQuaternion));
    return () => {
      gyroListeners = gyroListeners.filter((fn) => fn !== listener);
    };
  }
  function currentQuaternion() {
    return hasGyro && gyroOn ? gyroAt(record, positionMs) : IDENTITY_QUATERNION;
  }

  /** Push the displayed state to the renderer: animate small forward steps. */
  function render(animate: boolean) {
    const target = index;
    const delta = target - shown;
    if (delta === 0) {
      // nothing to change on the cube
    } else if (animate && !reduced && delta > 0 && delta <= MAX_ANIMATED_STEP) {
      for (let i = shown; i < target; i++) {
        const move = record.moves[i]!;
        for (const fn of cubeListeners) fn({ type: 'move', move });
      }
    } else {
      const facelets = states[target] ?? record.startFacelets;
      for (const fn of cubeListeners) fn({ type: 'sync', facelets });
    }
    shown = target;
    const q = currentQuaternion();
    for (const fn of gyroListeners) fn(q);
  }

  function seek(ms: number, animate = false) {
    positionMs = Math.max(0, Math.min(record.endMs, Math.round(ms)));
    index = movesDoneAt(record, positionMs);
    render(animate);
  }
  function setIndex(next: number, animate = true) {
    index = Math.max(0, Math.min(record.moves.length, next));
    positionMs = index > 0 ? record.moveTimesMs[index - 1]! : 0;
    render(animate);
  }

  function frame(now: number) {
    rafId = undefined;
    if (!playing) return;
    const elapsed = (now - lastFrameMs) * speed;
    lastFrameMs = now;
    const limit = playStopAtMs ?? record.endMs;
    const nextMs = Math.min(limit, positionMs + elapsed);
    seek(nextMs, true);
    if (positionMs >= limit) {
      playing = false;
      playStopAtMs = null;
      return;
    }
    rafId = requestAnimationFrame(frame);
  }
  function play(stopAtMs: number | null = null) {
    playStopAtMs = stopAtMs;
    if (stopAtMs === null && positionMs >= record.endMs) seek(0);
    playing = true;
    lastFrameMs = performance.now();
    rafId ??= requestAnimationFrame(frame);
  }
  function pause() {
    playing = false;
    playStopAtMs = null;
    if (rafId !== undefined) cancelAnimationFrame(rafId);
    rafId = undefined;
  }
  function toggle() {
    if (playing) pause();
    else play();
  }
  export function togglePlay(): void {
    toggle();
  }
  function cycleSpeed() {
    const next = (SPEEDS.indexOf(speed) + 1) % SPEEDS.length;
    speed = SPEEDS[next]!;
  }
  function stepBy(delta: number) {
    pause();
    setIndex(index + delta, delta === 1);
  }
  function jumpPhase(delta: -1 | 1) {
    pause();
    const groups = timeline.groups;
    if (!groups.length) return;
    const cur = groups.findIndex(
      (g, i) =>
        positionMs >= g.startMs &&
        (i === groups.length - 1 || positionMs < g.endMs),
    );
    if (delta < 0) {
      const idx = cur < 0 ? 0 : cur;
      const g = groups[idx]!;
      if (positionMs > g.startMs + 40) seek(g.startMs);
      else seek(groups[Math.max(0, idx - 1)]!.startMs);
    } else {
      const next = cur < 0 ? 0 : cur + 1;
      if (next >= groups.length) seek(record.endMs);
      else seek(groups[next]!.startMs);
    }
  }
  function replayRow(row: ReconstructionPhaseRow) {
    pause();
    setIndex(row.startIndex, false);
    if (row.moves.length > 0 && row.endMs > row.startMs) {
      play(row.endMs);
    }
  }

  function handleCopyScramble() {
    if (!scramble) return;
    if (onCopyScramble) {
      onCopyScramble();
    } else if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(scramble).catch(() => {});
    }
    copiedScramble = true;
    if (copyTimer !== undefined) clearTimeout(copyTimer);
    copyTimer = window.setTimeout(() => {
      copiedScramble = false;
    }, 1500);
  }

  function onKey(e: KeyboardEvent) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.target instanceof HTMLSelectElement) return;
    if (e.target instanceof HTMLInputElement) {
      if (e.target.type === 'range') {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.stopPropagation();
          return;
        }
      } else if (e.target.type === 'checkbox' && e.key === ' ') {
        return;
      }
    }
    if (e.key === ' ' || e.key === 'k') {
      if (e.target instanceof HTMLButtonElement && e.key === ' ') return;
      e.preventDefault();
      e.stopPropagation();
      toggle();
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      // Keep the history dialog's solve navigation from firing inside the player.
      e.preventDefault();
      e.stopPropagation();
      stepBy(e.key === 'ArrowLeft' ? -1 : 1);
    }
  }

  // New record (solve navigation): restart from the beginning.
  $effect(() => {
    void record;
    untrack(() => {
      pause();
      positionMs = 0;
      index = 0;
      shown = -1;
      render(false);
    });
  });

  onDestroy(() => {
    pause();
    if (copyTimer !== undefined) clearTimeout(copyTimer);
  });

  // Chart geometry helpers
  const xOf = (ms: number) => PAD_L + (ms / totalDuration) * PLOT_W;
  const yOf = (tps: number) =>
    PAD_T + PLOT_H - Math.min(1, tps / timeline.maxTps) * PLOT_H;

  const yTicks = $derived.by(() => {
    const max = timeline.maxTps;
    const step = max <= 10 ? 5 : max <= 25 ? 10 : Math.ceil(max / 3 / 5) * 5;
    const list: number[] = [];
    for (let v = 0; v <= max; v += step) list.push(v);
    return list;
  });

  const xTicks = $derived.by(() => {
    const sec = record.endMs / 1000;
    const step = sec <= 6 ? 1 : sec <= 16 ? 2 : sec <= 40 ? 5 : 10;
    const list: number[] = [];
    for (let s = step; s < sec; s += step) list.push(s * 1000);
    return list;
  });

  const chartSegments = $derived.by(() => {
    const samples = timeline.samples;
    if (samples.length < 2) return [];
    const segs: {
      key: ReconstructionPhaseKey;
      color: string;
      line: string;
      area: string;
    }[] = [];
    let start = 0;
    while (start < samples.length - 1) {
      const phaseKey = samples[start]!.phaseKey;
      let end = start + 1;
      while (end < samples.length - 1 && samples[end]!.phaseKey === phaseKey) {
        end++;
      }
      const pts = samples
        .slice(start, end + 1)
        .map((s) => [xOf(s.tMs), yOf(s.tps)] as const);
      const line = pts
        .map(
          ([x, y], i) =>
            `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`,
        )
        .join(' ');
      const baseY = (PAD_T + PLOT_H).toFixed(1);
      const firstX = pts[0]![0].toFixed(1);
      const lastX = pts.at(-1)![0].toFixed(1);
      const area = `${line} L${lastX},${baseY} L${firstX},${baseY} Z`;
      segs.push({
        key: phaseKey,
        color: PHASE_COLORS[phaseKey],
        line,
        area,
      });
      start = end;
    }
    return segs;
  });

  const playheadX = $derived(xOf(positionMs));

  function scrubChart(e: PointerEvent) {
    const svg = e.currentTarget as SVGSVGElement;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0) return;
    const svgX = ((e.clientX - rect.left) / rect.width) * CHART_W;
    const ratio = Math.max(0, Math.min(1, (svgX - PAD_L) / PLOT_W));
    pause();
    seek(ratio * record.endMs);
  }

  const activeRow = $derived.by(() => {
    const allRows = timeline.groups.flatMap((g) => g.rows);
    if (!allRows.length) return null;
    if (index === 0) {
      return allRows.find((r) => r.moves.length > 0) ?? allRows[0]!;
    }
    const moveIdx = Math.min(record.moves.length - 1, Math.max(0, index - 1));
    return (
      allRows.find((r) => moveIdx >= r.startIndex && moveIdx < r.endIndex) ??
      allRows[0]!
    );
  });

  const formattedDate = $derived.by(() => {
    if (!solvedAt) return '';
    const d = new Date(solvedAt);
    if (Number.isNaN(d.getTime())) return '';
    return new Intl.DateTimeFormat(locale.language, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(d);
  });

  const seconds = (ms: number) => formatDuration(ms);
  const heroText = $derived(displayTime || seconds(record.endMs));
  const gyroNote = $derived(
    record.gyroStatus === 'RECORDED'
      ? hasGyro
        ? null
        : t('Gyro is stored in the separate reconstruction file')
      : record.gyroStatus === 'UNSUPPORTED'
        ? t('No gyro: this cube does not support gyro')
        : t('Gyro was not recorded'),
  );
</script>

<!-- Keyboard shortcuts are delegated from the player's own controls. -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div
  class="recon-dashboard"
  role="group"
  aria-label={t('Solve reconstruction')}
  onkeydown={onKey}
  data-testid="reconstruction-player"
>
  <!-- Top-left: Scramble + Hero stats -->
  <div class="recon-summary-col">
    {#if scramble}
      <div class="recon-card recon-scramble-card">
        <p class="recon-scramble-text">{scramble}</p>
        <button
          type="button"
          class="recon-icon-btn"
          aria-label={t('Copy scramble')}
          title={t('Copy scramble')}
          onclick={handleCopyScramble}
        >
          {#if copiedScramble}<Check size={14} />{:else}<Copy size={14} />{/if}
        </button>
      </div>
    {/if}

    <div class="recon-card recon-hero-card">
      <div class="recon-hero-head">
        <span class="recon-date">{formattedDate}</span>
        {#if penalty === 'PLUS2'}
          <span class="recon-badge is-warn">+2</span>
        {:else if penalty === 'DNF'}
          <span class="recon-badge is-danger">DNF</span>
        {/if}
      </div>
      <div
        class={[
          'recon-hero-time',
          { 'is-plus2': penalty === 'PLUS2', 'is-dnf': penalty === 'DNF' },
        ]}
      >
        {heroText}
      </div>
      <div class="recon-stat-tiles">
        <div class="recon-stat-tile">
          <span>{t('moves')}</span>
          <b>{record.moves.length}</b>
        </div>
        <div class="recon-stat-tile">
          <span>TPS</span>
          <b>
            {timeline.totalTps !== null ? timeline.totalTps.toFixed(1) : '—'}
          </b>
        </div>
        <div class="recon-stat-tile">
          <span>{t('inspect')}</span>
          <b>
            {inspectionMs !== null ? (inspectionMs / 1000).toFixed(2) : '—'}
          </b>
        </div>
      </div>
    </div>
  </div>

  <!-- Top-right: TPS & Pauses Chart -->
  <div class="recon-card recon-chart-card">
    <div class="recon-chart-head">
      <span>
        {t('Solving')} <b>{(timeline.solvingMs / 1000).toFixed(2)}</b>
      </span>
      <span class="recon-pause-legend">
        <i class="recon-hatch-swatch" aria-hidden="true"></i>
        {t('Pauses')} <b>{(timeline.pauseMs / 1000).toFixed(2)}</b>
      </span>
    </div>

    <div class="recon-chart-wrap">
      <svg
        class="recon-chart-svg"
        viewBox="0 0 {CHART_W} {CHART_H}"
        role="img"
        aria-label={t('TPS chart')}
        onpointerdown={(e) => {
          scrubbing = true;
          (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
          scrubChart(e);
        }}
        onpointermove={(e) => {
          if (scrubbing) scrubChart(e);
        }}
        onpointerup={() => {
          scrubbing = false;
        }}
        onpointercancel={() => {
          scrubbing = false;
        }}
      >
        <defs>
          <pattern
            id="recon-pause-hatch"
            width="6"
            height="6"
            patternTransform="rotate(45 0 0)"
            patternUnits="userSpaceOnUse"
          >
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="6"
              stroke="currentColor"
              stroke-opacity="0.2"
              stroke-width="2"
            />
          </pattern>
          {#each Object.entries(PHASE_COLORS) as [key, color] (key)}
            <linearGradient id="recon-grad-{key}" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color={color} stop-opacity="0.58" />
              <stop offset="100%" stop-color={color} stop-opacity="0.08" />
            </linearGradient>
          {/each}
        </defs>

        <!-- Phase background bands -->
        {#each timeline.groups as g (g.key)}
          <rect
            x={xOf(g.startMs)}
            y={PAD_T}
            width={Math.max(0, xOf(g.endMs) - xOf(g.startMs))}
            height={PLOT_H}
            fill={PHASE_COLORS[g.key]}
            fill-opacity="0.1"
          />
        {/each}

        <!-- Pause hatch bands -->
        {#each timeline.pauses as p, pi (pi)}
          <rect
            x={xOf(p.startMs)}
            y={PAD_T}
            width={Math.max(0, xOf(p.endMs) - xOf(p.startMs))}
            height={PLOT_H}
            fill="url(#recon-pause-hatch)"
          />
        {/each}

        <!-- Y grid + labels -->
        <text
          x={PAD_L - 6}
          y={PAD_T - 3}
          text-anchor="end"
          class="recon-axis-title"
        >
          TPS
        </text>
        {#each yTicks as val (val)}
          <line
            x1={PAD_L}
            y1={yOf(val)}
            x2={CHART_W - PAD_R}
            y2={yOf(val)}
            class="recon-grid-line"
          />
          <text
            x={PAD_L - 7}
            y={yOf(val) + 3.5}
            text-anchor="end"
            class="recon-axis-label"
          >
            {val}
          </text>
        {/each}

        <!-- X grid + labels -->
        {#each xTicks as ms (ms)}
          <line
            x1={xOf(ms)}
            y1={PAD_T}
            x2={xOf(ms)}
            y2={PAD_T + PLOT_H}
            class="recon-grid-line"
          />
          <text
            x={xOf(ms)}
            y={CHART_H - 6}
            text-anchor="middle"
            class="recon-axis-label"
          >
            {Math.round(ms / 1000)}s
          </text>
        {/each}

        <!-- Axes -->
        <line
          x1={PAD_L}
          y1={PAD_T}
          x2={PAD_L}
          y2={PAD_T + PLOT_H}
          class="recon-axis-line"
        />
        <line
          x1={PAD_L}
          y1={PAD_T + PLOT_H}
          x2={CHART_W - PAD_R}
          y2={PAD_T + PLOT_H}
          class="recon-axis-line"
        />

        <!-- TPS area + line segments -->
        {#each chartSegments as seg, si (si)}
          <path d={seg.area} fill="url(#recon-grad-{seg.key})" />
          <path
            d={seg.line}
            fill="none"
            stroke={seg.color}
            stroke-width="1.8"
            stroke-linejoin="round"
            stroke-linecap="round"
          />
        {/each}

        <!-- Playhead -->
        <line
          x1={playheadX}
          y1={PAD_T}
          x2={playheadX}
          y2={PAD_T + PLOT_H}
          class="recon-playhead-line"
        />
        <circle
          cx={playheadX}
          cy={PAD_T + PLOT_H}
          r="4.2"
          class="recon-playhead-dot"
        />
      </svg>

      <input
        class="recon-range"
        type="range"
        min="0"
        max={record.endMs}
        step="1"
        value={positionMs}
        aria-label={t('Replay position')}
        aria-valuetext={seconds(positionMs)}
        oninput={(e) => {
          pause();
          seek(Number(e.currentTarget.value));
        }}
      />
    </div>
  </div>

  <!-- Bottom-left: CFOP Phase Breakdown & Moves -->
  <div class="recon-card recon-cfop-card">
    {#if hasGyro && notation}
      <div class="recon-cfop-head">
        <div
          class="recon-notation-toggle"
          role="radiogroup"
          aria-label={t('Notation')}
          title={t(
            'View notation follows your grip from the gyro. Reset gyro while holding white on top and green in front.',
          )}
        >
          <button
            type="button"
            role="radio"
            aria-checked={notationMode === 'view'}
            data-testid="notation-view"
            onclick={() => (notationMode = 'view')}
          >
            {t('As seen')}
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={notationMode === 'color'}
            data-testid="notation-color"
            onclick={() => (notationMode = 'color')}
          >
            {t('Fixed colours')}
          </button>
        </div>
      </div>
    {/if}
    {#each timeline.groups as g (g.key)}
      <div
        class={[
          'recon-phase-group',
          {
            'is-active':
              positionMs >= g.startMs &&
              (g.key === timeline.groups.at(-1)?.key
                ? true
                : positionMs < g.endMs),
          },
        ]}
        style:--phase={PHASE_COLORS[g.key]}
      >
        <button
          type="button"
          class="recon-phase-tile"
          title={t('Jump to step')}
          onclick={() => {
            pause();
            seek(g.startMs);
          }}
        >
          <b>{g.label}</b>
          <span>{(g.durationMs / 1000).toFixed(2)}s</span>
        </button>

        <div class="recon-phase-body">
          <div class="recon-phase-meta">
            <span><b>{g.moveCount}</b> {t('Moves')}</span>
            <span>
              <b>{g.tps !== null ? g.tps.toFixed(1) : '—'}</b> TPS
            </span>
          </div>

          <div class="recon-alg-rows">
            {#each g.rows as row (row.key)}
              <div
                class={[
                  'recon-alg-row',
                  { 'is-active': activeRow?.key === row.key },
                ]}
              >
                <div class="recon-alg-moves">
                  {#if row.moves.length === 0}
                    <span class="recon-skip">—</span>
                  {:else}
                    {#each rowTokens(row) as tok (tok.startIndex)}
                      {#each tok.rotationsBefore as rot, ri (ri)}
                        <span class="recon-rot-chip" title={t('Cube rotation')}>
                          {rot}
                        </span>
                      {/each}
                      <button
                        type="button"
                        data-move={tok.rawMove}
                        class={[
                          'recon-move-chip',
                          {
                            'is-done': index >= tok.endIndex,
                            'is-current':
                              (index === 0 && tok.startIndex === 0) ||
                              (index > tok.startIndex && index <= tok.endIndex),
                          },
                        ]}
                        title={seconds(record.moveTimesMs[tok.endIndex - 1]!)}
                        onclick={() => {
                          pause();
                          setIndex(tok.endIndex, false);
                        }}
                      >
                        {tok.label}
                      </button>
                    {/each}
                  {/if}
                </div>
                {#if row.moves.length > 0}
                  <button
                    type="button"
                    class="recon-row-replay"
                    aria-label={t('Replay step') + ' ' + row.label}
                    title={t('Replay step')}
                    onclick={() => replayRow(row)}
                  >
                    <RotateCcw size={12} />
                  </button>
                {/if}
              </div>
            {/each}
          </div>
        </div>
      </div>
    {/each}
  </div>

  <!-- Bottom-right: 3D Cube Player & Transport -->
  <div class="recon-card recon-player-card">
    <div class="recon-player-top">
      <div class="recon-player-left">
        {#if hasGyro}
          <label class={['recon-gyro-pill', { 'is-on': gyroOn }]}>
            <input
              type="checkbox"
              bind:checked={gyroOn}
              onchange={() => render(false)}
            />
            <span>{t('Gyro')}</span>
          </label>
        {:else if gyroNote}
          <span class="recon-gyro-note" title={gyroNote}>{t('No gyro')}</span>
        {/if}
      </div>

      <b class="recon-live-clock" aria-live="off">{seconds(positionMs)}</b>

      <div class="recon-player-right">
        <button
          type="button"
          class="recon-angle-btn"
          onclick={() => (viewResetRev += 1)}
        >
          {t('Reset view')}
        </button>
      </div>
    </div>

    <div class="recon-stage">
      <CubeOrbit
        scramble=""
        live
        stage
        gyroResetRevision={viewResetRev}
        {subscribeLiveCube}
        {subscribeGyro}
      />
    </div>

    <div class="recon-active-bar">
      {#if activeRow && activeRow.moves.length > 0}
        <div class="recon-active-moves" aria-hidden="true">
          {#each rowTokens(activeRow) as tok (tok.startIndex)}
            {#each tok.rotationsBefore as rot, ri (ri)}
              <span class="recon-rot-chip">{rot}</span>
            {/each}
            <span
              data-move={tok.rawMove}
              class={{
                'is-current':
                  (index === 0 && tok.startIndex === 0) ||
                  (index > tok.startIndex && index <= tok.endIndex),
                'is-done': index >= tok.endIndex,
              }}
            >
              {tok.label}
            </span>
          {/each}
        </div>
      {/if}
      <div class="recon-subreadout">
        <span>{t('Move')} {index}/{record.moves.length}</span>
        {#if viewing && notation && notation.rotationCount > 0}
          <span class="recon-note-inline">
            · {notation.rotationCount}
            {t('cube rotations')}
          </span>
        {/if}
        {#if gyroNote && !hasGyro}
          <span class="recon-note-inline">· {gyroNote}</span>
        {/if}
      </div>
    </div>

    <div class="recon-controls-pill">
      <button
        type="button"
        class="recon-ctrl-btn"
        title={t('Start')}
        aria-label={t('Start')}
        onclick={() => {
          pause();
          setIndex(0, false);
        }}
      >
        <RotateCcw size={15} />
      </button>
      <button
        type="button"
        class="recon-ctrl-btn"
        title={t('Previous step')}
        aria-label={t('Previous step')}
        disabled={positionMs === 0}
        onclick={() => jumpPhase(-1)}
      >
        <ChevronsLeft size={16} />
      </button>
      <button
        type="button"
        class="recon-ctrl-btn"
        title={t('Previous move') + ' (←)'}
        aria-label={t('Previous move')}
        disabled={index === 0}
        onclick={() => stepBy(-1)}
      >
        <ChevronLeft size={16} />
      </button>
      <button
        type="button"
        class="recon-play-btn"
        aria-label={playing ? t('Pause') : t('Play')}
        title={(playing ? t('Pause') : t('Play')) + ' (K)'}
        data-testid="reconstruction-play"
        onclick={toggle}
      >
        {#if playing}<Pause size={18} />{:else}<Play size={18} />{/if}
      </button>
      <button
        type="button"
        class="recon-ctrl-btn"
        title={t('Next move') + ' (→)'}
        aria-label={t('Next move')}
        disabled={index >= record.moves.length}
        onclick={() => stepBy(1)}
      >
        <ChevronRight size={16} />
      </button>
      <button
        type="button"
        class="recon-ctrl-btn"
        title={t('Next step')}
        aria-label={t('Next step')}
        disabled={positionMs >= record.endMs}
        onclick={() => jumpPhase(1)}
      >
        <ChevronsRight size={16} />
      </button>
      <button
        type="button"
        class="recon-speed-btn"
        aria-label={t('Speed') + ': ' + speed + '×'}
        title={t('Speed')}
        onclick={cycleSpeed}
      >
        {speed}×
      </button>
    </div>
  </div>
</div>

<style>
  .recon-dashboard {
    display: grid;
    grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
    gap: 8px;
    align-items: stretch;
  }

  .recon-card {
    background: color-mix(in srgb, var(--surface) 88%, var(--background));
    border: 1px solid color-mix(in srgb, var(--border) 75%, transparent);
    border-radius: 12px;
    padding: 9px 11px;
  }

  /* Top-left */
  .recon-summary-col {
    display: grid;
    grid-template-rows: auto 1fr;
    gap: 8px;
    min-width: 0;
  }
  .recon-scramble-card {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 7px 10px;
  }
  .recon-scramble-text {
    margin: 0;
    flex: 1;
    min-width: 0;
    font-family: var(--mono);
    font-size: 12px;
    line-height: 1.4;
    letter-spacing: 0.015em;
    color: var(--foreground);
    word-break: break-word;
  }
  .recon-icon-btn {
    flex: none;
    width: 26px;
    height: 26px;
    min-width: 26px;
    min-height: 26px;
    padding: 0;
    border-radius: 7px;
    background: color-mix(in srgb, var(--muted) 75%, transparent);
    border: 1px solid color-mix(in srgb, var(--border) 70%, transparent);
    color: var(--muted-foreground);
  }
  .recon-icon-btn:hover {
    color: var(--foreground);
  }

  .recon-hero-card {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 8px;
  }
  .recon-hero-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    font-size: 11.5px;
    color: var(--muted-foreground);
  }
  .recon-badge {
    padding: 2px 7px;
    border-radius: 999px;
    font: 600 11px/1.2 var(--mono);
  }
  .recon-badge.is-warn {
    background: color-mix(in srgb, var(--orange) 18%, transparent);
    color: var(--orange);
  }
  .recon-badge.is-danger {
    background: color-mix(in srgb, var(--red) 18%, transparent);
    color: var(--red);
  }
  .recon-hero-time {
    text-align: center;
    font-family: var(--mono);
    font-size: clamp(26px, 3.2vw, 34px);
    font-weight: 700;
    line-height: 1.05;
    letter-spacing: -0.02em;
    font-variant-numeric: tabular-nums;
    color: var(--foreground);
  }
  .recon-hero-time.is-plus2 {
    color: var(--orange);
  }
  .recon-hero-time.is-dnf {
    color: var(--red);
  }
  .recon-stat-tiles {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 6px;
  }
  .recon-stat-tile {
    display: grid;
    justify-items: center;
    gap: 2px;
    padding: 5px 4px;
    border-radius: 8px;
    background: color-mix(in srgb, var(--muted) 70%, transparent);
    border: 1px solid color-mix(in srgb, var(--border) 55%, transparent);
  }
  .recon-stat-tile span {
    font-size: 10.5px;
    color: var(--muted-foreground);
  }
  .recon-stat-tile b {
    font-family: var(--mono);
    font-size: 13.5px;
    font-weight: 650;
    font-variant-numeric: tabular-nums;
    color: var(--foreground);
  }

  /* Top-right: Chart */
  .recon-chart-card {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }
  .recon-chart-head {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 14px;
    font-size: 11.5px;
    color: var(--muted-foreground);
  }
  .recon-chart-head b {
    font-family: var(--mono);
    font-weight: 650;
    color: var(--foreground);
    font-variant-numeric: tabular-nums;
  }
  .recon-pause-legend {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }
  .recon-hatch-swatch {
    display: inline-block;
    width: 10px;
    height: 10px;
    border-radius: 2px;
    background: repeating-linear-gradient(
      -45deg,
      color-mix(in srgb, var(--foreground) 45%, transparent) 0 2px,
      transparent 2px 4px
    );
  }
  .recon-chart-wrap {
    position: relative;
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: center;
    min-height: 120px;
  }
  .recon-chart-svg {
    width: 100%;
    height: auto;
    display: block;
    cursor: ew-resize;
    touch-action: none;
    user-select: none;
    color: var(--foreground);
  }
  .recon-grid-line {
    stroke: var(--border);
    stroke-opacity: 0.45;
    stroke-dasharray: 2 3;
    stroke-width: 1;
  }
  .recon-axis-line {
    stroke: var(--border);
    stroke-opacity: 0.85;
    stroke-width: 1;
  }
  .recon-axis-label,
  .recon-axis-title {
    fill: var(--muted-foreground);
    font-family: var(--mono);
    font-size: 9.5px;
  }
  .recon-playhead-line {
    stroke: var(--foreground);
    stroke-opacity: 0.8;
    stroke-width: 1.5;
  }
  .recon-playhead-dot {
    fill: var(--foreground);
    stroke: var(--surface);
    stroke-width: 1.5;
  }
  .recon-range {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    width: 100%;
    height: 8px;
    margin: 0;
    opacity: 0;
    pointer-events: none;
    accent-color: var(--accent);
  }
  .recon-range:focus-visible {
    opacity: 0.9;
    pointer-events: auto;
  }

  /* Bottom-left: CFOP breakdown */
  .recon-cfop-card {
    display: grid;
    gap: 6px;
    align-content: start;
    min-width: 0;
  }
  .recon-cfop-head {
    display: flex;
    justify-content: flex-end;
    margin-bottom: -2px;
  }
  .recon-phase-group {
    display: grid;
    grid-template-columns: 70px minmax(0, 1fr);
    gap: 8px;
    align-items: stretch;
  }
  .recon-phase-tile {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: flex-start;
    gap: 2px;
    padding: 5px 7px;
    border-radius: 8px;
    text-align: left;
    background: color-mix(in srgb, var(--phase) 18%, var(--muted));
    border: 1px solid color-mix(in srgb, var(--phase) 32%, transparent);
    color: var(--foreground);
    transition:
      background 0.14s ease,
      border-color 0.14s ease;
  }
  .recon-phase-group.is-active .recon-phase-tile {
    background: color-mix(in srgb, var(--phase) 28%, var(--muted));
    border-color: color-mix(in srgb, var(--phase) 65%, transparent);
  }
  .recon-phase-tile b {
    font-size: 11.5px;
    font-weight: 700;
    color: var(--phase);
  }
  .recon-phase-tile span {
    font-family: var(--mono);
    font-size: 11px;
    font-variant-numeric: tabular-nums;
    color: var(--foreground);
    opacity: 0.9;
  }
  .recon-phase-body {
    display: grid;
    gap: 3px;
    min-width: 0;
    align-content: start;
  }
  .recon-phase-meta {
    display: flex;
    align-items: baseline;
    gap: 10px;
    font-size: 10.5px;
    color: var(--muted-foreground);
    padding-left: 2px;
  }
  .recon-phase-meta b {
    font-family: var(--mono);
    color: var(--foreground);
    font-weight: 650;
  }
  .recon-alg-rows {
    display: grid;
    gap: 3px;
  }
  .recon-alg-row {
    display: flex;
    align-items: center;
    gap: 4px;
    min-height: 25px;
    padding: 2px 4px 2px 6px;
    border-radius: 7px;
    background: color-mix(in srgb, var(--muted) 68%, transparent);
    border: 1px solid color-mix(in srgb, var(--border) 55%, transparent);
  }
  .recon-alg-row.is-active {
    background: color-mix(in srgb, var(--phase) 12%, var(--muted));
    border-color: color-mix(in srgb, var(--phase) 42%, transparent);
  }
  .recon-alg-moves {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 1px;
    flex: 1;
    min-width: 0;
  }
  .recon-skip {
    font-family: var(--mono);
    font-size: 11px;
    color: var(--muted-foreground);
    opacity: 0.55;
    padding: 0 4px;
  }
  .recon-move-chip {
    min-width: 19px;
    height: 20px;
    min-height: 20px;
    padding: 0 3px;
    border-radius: 4px;
    border: 1px solid transparent;
    background: transparent;
    font-family: var(--mono);
    font-size: 11.5px;
    font-weight: 600;
    color: var(--muted-foreground);
  }
  .recon-move-chip:hover {
    background: color-mix(in srgb, var(--phase) 18%, transparent);
    color: var(--foreground);
  }
  .recon-move-chip.is-done {
    color: var(--foreground);
  }
  .recon-move-chip.is-current {
    background: color-mix(in srgb, var(--phase) 26%, var(--surface));
    border-color: color-mix(in srgb, var(--phase) 65%, transparent);
    color: var(--foreground);
  }
  .recon-row-replay {
    flex: none;
    width: 20px;
    height: 20px;
    min-width: 20px;
    min-height: 20px;
    padding: 0;
    border-radius: 4px;
    border: none;
    background: transparent;
    color: var(--muted-foreground);
    opacity: 0.7;
  }
  .recon-row-replay:hover {
    opacity: 1;
    color: var(--foreground);
    background: color-mix(in srgb, var(--border) 45%, transparent);
  }

  /* Bottom-right: 3D Player */
  .recon-player-card {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 6px;
    min-width: 0;
  }
  .recon-player-top {
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    gap: 6px;
  }
  .recon-player-left {
    justify-self: start;
  }
  .recon-player-right {
    justify-self: end;
  }
  .recon-gyro-pill {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 3px 8px;
    border-radius: 999px;
    font-size: 11.5px;
    font-weight: 550;
    background: color-mix(in srgb, var(--muted) 80%, transparent);
    border: 1px solid color-mix(in srgb, var(--border) 70%, transparent);
    color: var(--muted-foreground);
    cursor: pointer;
    user-select: none;
  }
  .recon-gyro-pill.is-on {
    color: var(--foreground);
    border-color: color-mix(in srgb, var(--accent) 55%, transparent);
    background: color-mix(in srgb, var(--accent) 16%, var(--muted));
  }
  .recon-gyro-pill input {
    margin: 0;
    accent-color: var(--accent);
  }
  .recon-gyro-note {
    font-size: 11px;
    color: var(--muted-foreground);
  }
  .recon-live-clock {
    font-family: var(--mono);
    font-size: 20px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    color: var(--foreground);
    letter-spacing: -0.01em;
  }
  .recon-angle-btn {
    padding: 3px 8px;
    min-height: 26px;
    border-radius: 7px;
    font-size: 11px;
    background: transparent;
    border: 1px solid color-mix(in srgb, var(--border) 65%, transparent);
    color: var(--muted-foreground);
  }
  .recon-angle-btn:hover {
    color: var(--foreground);
    background: color-mix(in srgb, var(--muted) 70%, transparent);
  }

  .recon-stage {
    flex: 1;
    min-height: 200px;
    border-radius: 10px;
    overflow: hidden;
    background: radial-gradient(
      circle at 50% 48%,
      color-mix(in srgb, var(--muted) 65%, transparent),
      transparent 72%
    );
  }
  .recon-stage :global(.orbit-wrap) {
    height: 100%;
  }

  .recon-active-bar {
    display: grid;
    justify-items: center;
    gap: 2px;
    min-height: 32px;
  }
  .recon-rot-chip {
    display: inline-flex;
    align-items: center;
    padding: 1px 5px;
    border-radius: 6px;
    font-family: var(--mono);
    font-size: 0.85em;
    font-style: italic;
    color: var(--gold);
    border: 1px dashed color-mix(in srgb, var(--gold) 55%, transparent);
    opacity: 0.9;
  }
  .recon-notation-toggle {
    display: inline-flex;
    border: 1px solid var(--border);
    border-radius: 999px;
    overflow: hidden;
    margin-left: 6px;
  }
  .recon-notation-toggle button {
    padding: 3px 9px;
    font-size: 11.5px;
    border: 0;
    border-radius: 0;
    background: transparent;
    color: var(--muted-foreground);
  }
  .recon-notation-toggle button[aria-checked='true'] {
    background: color-mix(in srgb, var(--accent) 24%, transparent);
    color: var(--foreground);
  }
  .recon-active-moves {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 5px;
    font-family: var(--mono);
    font-size: 13px;
    color: var(--muted-foreground);
  }
  .recon-active-moves span {
    opacity: 0.45;
  }
  .recon-active-moves span.is-done {
    opacity: 0.85;
    color: var(--foreground);
  }
  .recon-active-moves span.is-current {
    opacity: 1;
    color: var(--foreground);
    font-weight: 750;
  }
  .recon-subreadout {
    font-family: var(--mono);
    font-size: 11px;
    color: var(--muted-foreground);
  }
  .recon-note-inline {
    font-family: inherit;
  }

  .recon-controls-pill {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 3px;
    margin: 0 auto;
    padding: 4px 8px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--muted) 88%, transparent);
    border: 1px solid color-mix(in srgb, var(--border) 75%, transparent);
  }
  .recon-ctrl-btn {
    flex: none;
    width: 28px;
    height: 28px;
    min-width: 28px;
    min-height: 28px;
    padding: 0;
    border-radius: 50%;
    border: none;
    background: transparent;
    color: var(--muted-foreground);
  }
  .recon-ctrl-btn:not(:disabled):hover {
    color: var(--foreground);
    background: color-mix(in srgb, var(--border) 45%, transparent);
  }
  .recon-play-btn {
    flex: none;
    width: 36px;
    height: 36px;
    min-width: 36px;
    min-height: 36px;
    padding: 0;
    border-radius: 50%;
    border: none;
    background: var(--foreground);
    color: var(--background);
    margin: 0 3px;
  }
  .recon-play-btn:hover {
    opacity: 0.92;
  }
  .recon-speed-btn {
    flex: none;
    min-width: 36px;
    height: 28px;
    min-height: 28px;
    padding: 0 7px;
    border-radius: 999px;
    border: none;
    background: transparent;
    font-family: var(--mono);
    font-size: 12px;
    font-weight: 650;
    font-variant-numeric: tabular-nums;
    color: var(--foreground);
  }
  .recon-speed-btn:hover {
    background: color-mix(in srgb, var(--border) 45%, transparent);
  }

  @media (max-width: 820px) {
    .recon-dashboard {
      grid-template-columns: minmax(0, 1fr);
    }
    .recon-summary-col {
      order: 1;
    }
    .recon-player-card {
      order: 2;
    }
    .recon-chart-card {
      order: 3;
    }
    .recon-cfop-card {
      order: 4;
    }
    .recon-angle-btn,
    .recon-notation-toggle button {
      white-space: nowrap;
    }
    .recon-phase-group {
      grid-template-columns: 64px minmax(0, 1fr);
    }
    .recon-stage {
      min-height: 180px;
      height: 180px;
    }
  }
</style>
