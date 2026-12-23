<script lang="ts">
  import { t } from './i18n.svelte';
  import { onMount } from 'svelte';
  import { Check, Circle, TriangleAlert } from '@lucide/svelte';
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
    onSnapshot: (snapshot: TimerSnapshot) => void;
    onKeep: () => void;
    hasMemoryData: () => boolean;
  } = $props();
  let surface: HTMLButtonElement;
  let controller: BrowserTimer | undefined;
  let confirmDiscard = $state(false);
  let rippleKey = $state(0);
  let inspectEnterKey = $state(0);
  let prevInspecting = false;
  const RING_RADIUS = 112;
  const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
  const TICK_8_ANGLE = (8 / 15) * 360 - 90;
  const TICK_12_ANGLE = (12 / 15) * 360 - 90;
  const tickPos = (deg: number, r: number) => {
    const rad = (deg * Math.PI) / 180;
    return { x: 120 + r * Math.cos(rad), y: 120 + r * Math.sin(rad) };
  };
  const tick8A = tickPos(TICK_8_ANGLE, RING_RADIUS - 5);
  const tick8B = tickPos(TICK_8_ANGLE, RING_RADIUS + 5);
  const tick12A = tickPos(TICK_12_ANGLE, RING_RADIUS - 5);
  const tick12B = tickPos(TICK_12_ANGLE, RING_RADIUS + 5);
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
      ? t('Press Space or tap to stop')
      : inspection && elapsed == null
        ? t('Press Space or tap to inspect')
        : t('Hold Space or touch to start'),
  );
  const hintParts = $derived(hint.split('Space'));
  onMount(() => {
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
        inspection,
        sound,
        volume: options.volume,
        hold: options.holdDurationMs,
      }),
    );
    return () => controller?.destroy();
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
  style:--hold-ms={options.holdDurationMs + 'ms'}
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
        />{:else}<Circle
          size={7}
          fill="currentColor"
        />{/if}{status}{snapshot.interrupted
        ? ' · ' + t('Interrupted')
        : ''}{elapsed != null && warning
        ? ' · ' + warning + 's'
        : ''}{penalty === 'PLUS2' ? ' · +2' : ''}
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
          <circle
            class="inspect-ring-track"
            cx="120"
            cy="120"
            r={RING_RADIUS}
          />
          <line
            class="inspect-tick-mark is-8"
            x1={tick8A.x}
            y1={tick8A.y}
            x2={tick8B.x}
            y2={tick8B.y}
          />
          <line
            class="inspect-tick-mark is-12"
            x1={tick12A.x}
            y1={tick12A.y}
            x2={tick12B.x}
            y2={tick12B.y}
          />
          {#if inspectProgress < 1}<circle
              class="inspect-ring-progress"
              cx="120"
              cy="120"
              r={RING_RADIUS}
              stroke-dasharray={RING_CIRCUMFERENCE}
              stroke-dashoffset={-RING_CIRCUMFERENCE * inspectProgress}
              transform="rotate(-90 120 120)"
            />{/if}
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
          </span>{/key}{:else if options.hints && snapshot.state !== 'READY' && snapshot.state !== 'HOLDING' && !snapshot.needsReview}{#if hintParts.length === 2}{hintParts[0]}<kbd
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
      <kbd class="keycap" aria-hidden="true">Esc</kbd>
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
