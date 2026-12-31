<script lang="ts">
  import { t } from './i18n.svelte';
  import { onMount } from 'svelte';
  import { Check, TriangleAlert } from '@lucide/svelte';
  import {
    connectBrowserTimer,
    type BrowserTimer,
  } from '../adapters/input/browser-timer';
  import { timerText } from './time-display';
  import type { Preferences } from '../data/database';
  import type { Solve } from '../features/solves/practice-solve';
  import type { TimerSnapshot } from '../core/timer/timer-engine';
  import Button from './button/Button.svelte';

  import { inspectionPenalty, warningAt } from '../core/timer/inspection';
  let {
    ready,
    inspection,
    sound,
    stopped,
    cleared,
    notice,
    options,
    snapshot,
    smartConnected = false,
    smartReady = false,
    btConnected = false,
    btNeedsReset = false,
    smartTurns = null,
    smartTps = null,
    onSnapshot,
    onKeep,
    hasMemoryData,
  }: {
    ready: boolean;
    inspection: boolean;
    sound: boolean;
    stopped: Solve | undefined;
    cleared: boolean;
    notice: string;
    options: Preferences;
    snapshot: TimerSnapshot;
    smartConnected?: boolean;
    smartReady?: boolean;
    btConnected?: boolean;
    btNeedsReset?: boolean;
    smartTurns?: number | null;
    smartTps?: string | null;
    onSnapshot: (snapshot: TimerSnapshot) => void;
    onKeep: () => void;
    hasMemoryData: () => boolean;
  } = $props();
  let surface: HTMLButtonElement;
  let controller: BrowserTimer | undefined;

  export function smartInspect(atMs?: number): void {
    controller?.smartInspect(atMs);
  }
  export function smartStart(atMs?: number): void {
    controller?.smartStart(atMs);
  }
  export function smartStop(atMs?: number): void {
    controller?.smartStop(atMs);
  }
  export function btHandsOn(atMs?: number): void {
    controller?.btHandsOn(atMs);
  }
  export function btReady(atMs?: number): void {
    controller?.btReady(atMs);
  }
  export function btHandsOff(atMs?: number): void {
    controller?.btHandsOff(atMs);
  }
  export function btStart(atMs?: number): void {
    controller?.btStart(atMs);
  }
  export function btStop(durationMs: number | null, atMs?: number): void {
    controller?.btStop(durationMs, atMs);
  }
  export function btReset(atMs?: number): void {
    controller?.btReset(atMs);
  }
  export function btDisconnect(atMs?: number): void {
    controller?.btDisconnect(atMs);
  }
  export function interrupt(atMs?: number): void {
    controller?.interrupt(atMs);
  }
  let confirmDiscard = $state(false);
  let coarse = $state(false);
  let rippleKey = $state(0);
  let inspectEnterKey = $state(0);
  let prevInspecting = false;
  const RING_RADIUS = 104;
  const ORBIT_RADIUS = 115;
  const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
  const tickPos = (deg: number, r: number) => {
    const rad = (deg * Math.PI) / 180;
    return { x: 120 + r * Math.cos(rad), y: 120 + r * Math.sin(rad) };
  };
  const DIAL_TICKS = Array.from({ length: 15 }, (_, i) => {
    const deg = (i / 15) * 360 - 90;
    const major = i === 0 || i === 8 || i === 12;
    const inner = tickPos(deg, RING_RADIUS - (major ? 5.6 : 3.4));
    const outer = tickPos(deg, RING_RADIUS + (major ? 5.6 : 3.4));
    return {
      sec: i,
      kind: i === 8 ? 'is-8' : i === 12 ? 'is-12' : i === 0 ? 'is-0' : '',
      x1: inner.x,
      y1: inner.y,
      x2: outer.x,
      y2: outer.y,
    };
  });
  const cometRay = (len: number, hw: number) => {
    const p = +(len * 0.72).toFixed(2);
    return `M0 0Q${p} ${-hw} ${len} 0Q${p} ${hw} 0 0Z`;
  };
  const FUSE_RAYS = [
    {
      angle: 174,
      d: cometRay(15, 0.78),
      dist: '40px',
      dur: '410ms',
      delay: '0ms',
      tone: 'is-hot',
    },
    {
      angle: 187,
      d: cometRay(13, 0.68),
      dist: '34px',
      dur: '370ms',
      delay: '-135ms',
      tone: 'is-warm',
    },
    {
      angle: 161,
      d: cometRay(13.5, 0.7),
      dist: '36px',
      dur: '450ms',
      delay: '-255ms',
      tone: '',
    },
    {
      angle: 201,
      d: cometRay(11, 0.62),
      dist: '27px',
      dur: '340ms',
      delay: '-65ms',
      tone: 'is-hot',
    },
    {
      angle: 148,
      d: cometRay(11.5, 0.64),
      dist: '30px',
      dur: '400ms',
      delay: '-190ms',
      tone: 'is-warm',
    },
    {
      angle: 179,
      d: cometRay(14, 0.66),
      dist: '43px',
      dur: '490ms',
      delay: '-305ms',
      tone: '',
    },
    {
      angle: 215,
      d: cometRay(9.5, 0.56),
      dist: '22px',
      dur: '310ms',
      delay: '-215ms',
      tone: 'is-warm',
    },
    {
      angle: 135,
      d: cometRay(10, 0.58),
      dist: '24px',
      dur: '350ms',
      delay: '-90ms',
      tone: '',
    },
    {
      angle: 168,
      d: cometRay(12, 0.72),
      dist: '33px',
      dur: '380ms',
      delay: '-335ms',
      tone: 'is-hot',
    },
    {
      angle: 193,
      d: cometRay(12, 0.62),
      dist: '31px',
      dur: '430ms',
      delay: '-40ms',
      tone: '',
    },
    {
      angle: 155,
      d: cometRay(10.5, 0.58),
      dist: '28px',
      dur: '330ms',
      delay: '-285ms',
      tone: 'is-hot',
    },
    {
      angle: 208,
      d: cometRay(9.5, 0.58),
      dist: '24px',
      dur: '390ms',
      delay: '-160ms',
      tone: 'is-warm',
    },
    {
      angle: 182,
      d: cometRay(8, 0.52),
      dist: '38px',
      dur: '470ms',
      delay: '-115ms',
      tone: 'is-warm',
    },
    {
      angle: 142,
      d: cometRay(8.5, 0.52),
      dist: '26px',
      dur: '360ms',
      delay: '-230ms',
      tone: 'is-hot',
    },
  ] as const;
  $effect(() => {
    if (cleared) controller?.discard();
  });
  const elapsed = $derived(snapshot.inspectingMs);
  const warning = $derived(options.visual ? warningAt(elapsed ?? 0) : 0);
  const preparing = $derived(
    elapsed == null &&
      (snapshot.state === 'HOLDING' || snapshot.state === 'READY'),
  );
  const penalty = $derived(
    preparing
      ? 'NONE'
      : elapsed != null
        ? inspectionPenalty(elapsed)
        : (stopped?.penalty ?? snapshot.result?.penalty ?? 'NONE'),
  );
  const running = $derived(snapshot.state === 'RUNNING');
  const showRing = $derived(elapsed != null && options.countdown);
  const inspectProgress = $derived(
    elapsed == null ? 0 : Math.min(1, Math.max(0, elapsed / 15000)),
  );
  const tipPoint = $derived(tickPos(inspectProgress * 360 - 90, RING_RADIUS));
  const gradTip = $derived(tickPos(inspectProgress * 360, RING_RADIUS));
  const inspectSecond = $derived(
    elapsed == null ? null : Math.ceil((15000 - elapsed) / 1000),
  );
  $effect(() => {
    const isNow = elapsed != null;
    if (isNow && !prevInspecting) inspectEnterKey += 1;
    prevInspecting = isNow;
  });
  const value = $derived.by(() => {
    if (preparing) return timerText(0, options, false);
    if (penalty === 'DNF') return 'DNF';
    if (elapsed != null)
      return penalty === 'PLUS2'
        ? '+2'
        : options.countdown
          ? String(Math.ceil((15000 - elapsed) / 1000))
          : '—';
    return timerText(
      (stopped?.durationMs ?? snapshot.durationMs) +
        (penalty === 'PLUS2' ? 2000 : 0),
      options,
      running,
    );
  });
  const status = $derived.by(() => {
    if (snapshot.clockInvalid) return t('Invalid clock');
    if (!ready && snapshot.state === 'IDLE') return t('Waiting for scramble');
    switch (snapshot.state) {
      case 'IDLE':
        return t('Ready');
      case 'HOLDING':
        return t('Holding');
      case 'READY':
        return t('Release to start');
      case 'INSPECTING':
        return 'Inspection';
      case 'RUNNING':
        return t('Solving');
      case 'STOPPED':
        return t('Stopped');
    }
  });
  const hint = $derived(
    running
      ? smartConnected
        ? t('Solve cube to stop automatically')
        : btConnected
          ? t('Stop on Bluetooth timer')
          : t(coarse ? 'Tap to stop' : 'Press Space or tap to stop')
      : btConnected
        ? snapshot.state === 'READY'
          ? t('Lift hands to start')
          : snapshot.state === 'HOLDING'
            ? t('Hold hands on timer until green')
            : elapsed != null
              ? t('Place hands on timer when ready')
              : inspection && btNeedsReset
                ? t(
                    coarse
                      ? 'Press Reset on timer (or tap) to inspect again'
                      : 'Press Reset on timer (or Space) to inspect again',
                  )
                : inspection
                  ? t('Tap both hands on timer to inspect')
                  : t('Place hands on Bluetooth timer')
        : smartConnected && elapsed != null
          ? t('Turn cube to start')
          : smartConnected && smartReady
            ? t('Scrambled · Turn cube to start')
            : smartConnected
              ? t('Follow scramble on cube')
              : inspection && elapsed == null
                ? t(coarse ? 'Tap to inspect' : 'Press Space or tap to inspect')
                : t(
                    coarse
                      ? 'Touch and hold to start'
                      : 'Hold Space or touch to start',
                  ),
  );
  const hintParts = $derived(hint.split('Space'));
  onMount(() => {
    const pointer = matchMedia('(pointer: coarse)');
    const syncPointer = () => {
      coarse = pointer.matches;
    };
    syncPointer();
    pointer.addEventListener('change', syncPointer);
    controller = connectBrowserTimer(
      surface,
      (next) => {
        if (snapshot.state === 'RUNNING' && next.state === 'STOPPED') {
          rippleKey += 1;
        }
        onSnapshot(next);
      },
      hasMemoryData,
      () => ({
        ready,
        smartConnected,
        btConnected,
        inspection,
        sound,
        volume: options.volume,
        hold: options.holdDurationMs,
      }),
    );
    return () => {
      pointer.removeEventListener('change', syncPointer);
      controller?.destroy();
    };
  });
</script>

<section
  class="timer-stage"
  aria-label="Timer"
  data-state={snapshot.state}
  data-hidden={running && options.mode === 'hidden'}
  data-warning={warning}
  data-penalty={penalty}
  data-ring={showRing}
  style:--hold-ms={(btConnected ? 0 : options.holdDurationMs) + 'ms'}
>
  {#if rippleKey}<span class="timer-fx" aria-hidden="true">
      {#key rippleKey}<span class="stop-ripple"></span>{/key}
    </span>{/if}
  <button
    bind:this={surface}
    type="button"
    class="timer-surface"
    data-testid="timer-surface"
    aria-label={'Timer · ' + hint}
    aria-describedby="timer-instruction"
    aria-disabled={snapshot.needsReview || !ready}
  >
    <span class="timer-state" role="status" aria-live="polite">
      {#if snapshot.state === 'READY'}<Check
          size={15}
        />{:else if snapshot.interrupted || snapshot.clockInvalid}<TriangleAlert
          size={15}
        />{:else}<span class="status-dot" aria-hidden="true"
        ></span>{/if}{#if elapsed != null && penalty === 'DNF'}DNF{:else if elapsed != null && penalty === 'PLUS2'}Inspection
        + 2{:else}{status}{snapshot.interrupted
          ? ' · ' + t('Interrupted')
          : ''}{elapsed != null && warning
          ? ' · ' + warning + 's'
          : ''}{penalty === 'PLUS2' ? ' · +2' : ''}{/if}
      {#if options.holdDurationMs > 0}<span class="hold-bar" aria-hidden="true">
          <span class="hold-fill"></span>
        </span>{/if}
    </span>
    <span class="timer-dial">
      {#if showRing}
        {#if inspectEnterKey}{#key inspectEnterKey}<span
              class="inspect-enter-ring"
              aria-hidden="true"
            ></span>{/key}{/if}
        {#if warning}{#key warning}<span
              class="inspect-warning-ring"
              aria-hidden="true"
            ></span>{/key}{/if}
        <svg
          class="inspect-ring"
          viewBox="0 0 240 240"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient
              id="inspect-arc-grad"
              gradientUnits="userSpaceOnUse"
              x1={gradTip.x}
              y1={gradTip.y}
              x2={240 - gradTip.x}
              y2={240 - gradTip.y}
            >
              <stop offset="0%" class="inspect-grad-tip" />
              <stop offset="38%" class="inspect-grad-mid" />
              <stop offset="100%" class="inspect-grad-tail" />
            </linearGradient>
            <linearGradient
              id="fuse-wake-grad"
              gradientUnits="userSpaceOnUse"
              x1="0"
              y1="0"
              x2="-26"
              y2="3"
            >
              <stop offset="0%" class="fuse-wake-start" />
              <stop offset="45%" class="fuse-wake-mid" />
              <stop offset="100%" class="fuse-wake-end" />
            </linearGradient>
          </defs>
          <g class="inspect-orbit-group">
            <circle
              class="inspect-orbit"
              cx="120"
              cy="120"
              r={ORBIT_RADIUS}
              stroke-dasharray="2 8 11 8 2 14"
            />
            <circle
              class="inspect-orbit-echo"
              cx="120"
              cy="120"
              r={ORBIT_RADIUS + 3.6}
              stroke-dasharray="16 42 4 48"
            />
          </g>
          <circle
            class="inspect-ring-track"
            cx="120"
            cy="120"
            r={RING_RADIUS}
          />
          {#each DIAL_TICKS as tick (tick.sec)}
            <line
              class={[
                'inspect-tick-mark',
                tick.kind,
                {
                  'is-passed':
                    (elapsed ?? 0) >= tick.sec * 1000 && tick.sec > 0,
                },
              ]}
              x1={tick.x1}
              y1={tick.y1}
              x2={tick.x2}
              y2={tick.y2}
            />
          {/each}
          {#if inspectProgress < 1}
            <circle
              class="inspect-ring-glow"
              cx="120"
              cy="120"
              r={RING_RADIUS}
              stroke-dasharray={RING_CIRCUMFERENCE}
              stroke-dashoffset={-RING_CIRCUMFERENCE * inspectProgress}
              transform="rotate(-90 120 120)"
            />
            <circle
              class="inspect-ring-progress"
              cx="120"
              cy="120"
              r={RING_RADIUS}
              stroke="url(#inspect-arc-grad)"
              stroke-dasharray={RING_CIRCUMFERENCE}
              stroke-dashoffset={-RING_CIRCUMFERENCE * inspectProgress}
              transform="rotate(-90 120 120)"
            />
            <g
              class="fuse-head"
              transform={`translate(${tipPoint.x} ${tipPoint.y}) rotate(${inspectProgress * 360})`}
            >
              <circle class="inspect-tip-halo" cx="0" cy="0" r="8.5" />
              <path
                class="fuse-wake"
                d="M0 0Q-12 0.7 -25 3"
                stroke="url(#fuse-wake-grad)"
              />
              <g class="fuse-sparks">
                {#each FUSE_RAYS as ray, idx (idx)}
                  <g transform={`rotate(${ray.angle})`}>
                    <path
                      class={['fuse-ray', ray.tone]}
                      d={ray.d}
                      style:--dist={ray.dist}
                      style:--dur={ray.dur}
                      style:--delay={ray.delay}
                    />
                  </g>
                {/each}
              </g>
              <path
                class="fuse-star"
                d="M-8.5 0L0 -1.15L5 0L0 1.15ZM0 -5.4L0.95 0L0 5.4L-0.95 0Z"
              />
              <circle class="inspect-tip-dot" cx="0" cy="0" r="3.2" />
            </g>
          {/if}
        </svg>
      {/if}
      <span
        class="timer-digits"
        style:--fit={Math.min(
          34,
          (options.font === 'mono' ? 174 : 150) /
            Math.max(
              5,
              value.length +
                (value.indexOf('.') === 1
                  ? 2
                  : value.indexOf('.') === 2
                    ? 1
                    : 0),
            ),
        ) + 'cqw'}
        style:--shift={value.indexOf('.') === 2
          ? options.font === 'mono'
            ? '-0.2675em'
            : '-0.29em'
          : '0px'}
        data-testid="timer-value"
        aria-live="off"
      >
        {#if snapshot.state === 'INSPECTING' && elapsed != null && options.countdown && penalty === 'NONE' && inspectSecond !== null}{#key inspectSecond}<span
              class="inspect-digit"
            >
              {value}
            </span>{/key}{:else}{value}{/if}
      </span>
    </span>
    <span class="timer-guide" id="timer-instruction">
      {#if notice}{#key notice}<span class="pb-toast" role="status">
            {notice}
          </span>{/key}{:else if smartConnected && snapshot.state === 'STOPPED' && smartTps !== null && smartTurns !== null && !snapshot.needsReview}
        <span class="smart-solve-stats" data-testid="smart-solve-stats">
          <span class="smart-result-metric">
            <strong>{smartTps}</strong><span>TPS</span>
          </span>
          <span class="smart-result-metric">
            <strong>{smartTurns}</strong><span>{t('turns')}</span>
          </span>
        </span>
      {:else if smartConnected && running && smartTurns !== null}
        <span class="smart-solve-stats is-running">
          {smartTurns}
          {t('turns')}
        </span>
      {:else if options.hints && snapshot.state !== 'READY' && snapshot.state !== 'HOLDING' && !snapshot.needsReview}{#if hintParts.length === 2}{hintParts[0]}<kbd
            class="keycap"
          >
            Space
          </kbd>{hintParts[1]}{:else}{hint}{/if}{/if}
    </span>
  </button>
  {#if elapsed != null}<div class="inspect-cancel">
      <Button
        variant="ghost"
        onclick={() => {
          controller?.cancelInspection();
          surface.focus({ preventScroll: true });
        }}
      >
        {t('Cancel inspection')}
      </Button>
      {#if !coarse}<kbd class="keycap" aria-hidden="true">Esc</kbd>{/if}
    </div>{:else if snapshot.needsReview}
    <div class="review-panel" role="alert" data-testid="review-panel">
      <p>
        {snapshot.clockInvalid
          ? t('Timing error. This result cannot be saved.')
          : t('Keep the interrupted result?')}
      </p>
      <div class="review-actions">
        {#if !snapshot.clockInvalid}<Button
            onclick={() => {
              onKeep();
              controller?.resolve();
              confirmDiscard = false;
            }}
          >
            {t('Keep result')}
          </Button>{/if}
        <Button
          variant="outline"
          onclick={() => {
            if (confirmDiscard) {
              controller?.discard();
              confirmDiscard = false;
            } else confirmDiscard = true;
          }}
        >
          {confirmDiscard ? t('Confirm discard') : t('Discard')}
        </Button>
        {#if confirmDiscard}<Button
            variant="ghost"
            onclick={() => (confirmDiscard = false)}
          >
            {t('Cancel')}
          </Button>{/if}
      </div>
    </div>
  {/if}
</section>
