<script lang="ts">
  import { BarChart3, ChevronRight, X } from '@lucide/svelte';
  import type { CfopResult } from '../../core/cube/cfop';
  import { t } from '../../ui/i18n.svelte';
  let {
    result,
    solveDurationMs = null,
  }: { result: CfopResult; solveDurationMs?: number | null } = $props();
  let selected = $state<number | null>(null);
  let dismissed = $state<number | null>(null);
  let timelineEl = $state<HTMLElement>();
  let detailsDialog = $state<HTMLDialogElement>();
  const totalMs = $derived(result.durationsMs.reduce((sum, ms) => sum + ms, 0));
  const displayTotalMs = $derived(solveDurationMs ?? totalMs);
  const totalRecognitionMs = $derived(
    result.steps.reduce((sum, step) => sum + (step.recognitionMs ?? 0), 0),
  );
  const totalExecutionMs = $derived(
    result.steps.reduce((sum, step) => sum + step.executionMs, 0),
  );
  const totalTurns = $derived(
    result.steps.reduce((sum, step) => sum + step.turns, 0),
  );
  const slowestRecIdx = $derived.by(() => {
    let bestIdx = -1;
    let bestMs = 0;
    for (let i = 0; i < result.steps.length; i++) {
      const rec = result.steps[i]!.recognitionMs ?? 0;
      if (rec > bestMs) {
        bestMs = rec;
        bestIdx = i;
      }
    }
    return bestIdx;
  });
  const f2lTurns = $derived(
    result.steps.slice(1, 5).reduce((sum, step) => sum + step.turns, 0),
  );
  const phaseColor = (i: number) =>
    i === 0 ? '#a78bfa' : i < 5 ? '#818cf8' : i === 5 ? '#38bdf8' : '#34d399';
  const seconds = (ms: number) => (ms / 1000).toFixed(2) + 's';
  const tps = (turns: number, ms: number) =>
    ms > 0 ? ((turns * 1000) / ms).toFixed(2) : '—';
  const percent = (ms: number) =>
    totalMs > 0 ? ((100 * ms) / totalMs).toFixed(1) + '%' : '—';
  const recPct = (step: CfopResult['steps'][number]) =>
    step.durationMs > 0
      ? ((step.recognitionMs ?? 0) / step.durationMs) * 100
      : 0;
  const tipAnchor = (index: number) => {
    const widths = result.steps.map((step) => Math.max(0.001, step.durationMs));
    return (
      (100 *
        (widths.slice(0, index).reduce((sum, width) => sum + width, 0) +
          widths[index]! / 2)) /
        widths.reduce((sum, width) => sum + width, 0) +
      '%'
    );
  };
</script>

<svelte:window
  onpointerdown={(event) => {
    if (
      selected !== null &&
      timelineEl &&
      event.target instanceof Node &&
      !timelineEl.contains(event.target)
    ) {
      selected = null;
    }
  }}
/>

<div class="cfop-timeline" aria-label="CFOP" bind:this={timelineEl}>
  <div class="cfop-phase-labels">
    {#each ['Cross', 'F2L', 'OLL', 'PLL'] as phase, i (phase)}
      <div style:flex-grow={Math.max(0.001, result.durationsMs[i]!)}>
        <strong>{seconds(result.durationsMs[i]!)}</strong><span>{phase}</span>
      </div>
    {/each}
  </div>
  <div class="cfop-track">
    {#each result.steps as step, i (step.label)}
      <div
        class={['cfop-piece', { 'is-dismissed': dismissed === i }]}
        style:--tip-anchor={tipAnchor(i)}
        style:flex-grow={Math.max(0.001, step.durationMs)}
        style:--phase-color={i === 0
          ? '#a78bfa'
          : i < 5
            ? '#818cf8'
            : i === 5
              ? '#38bdf8'
              : '#34d399'}
      >
        <button
          class="cfop-hit"
          aria-label={step.label + ' · ' + seconds(step.durationMs)}
          aria-expanded={selected === i}
          aria-controls={'cfop-tip-' + i}
          onpointerleave={() => {
            if (dismissed === i) dismissed = null;
          }}
          onclick={(event) => {
            if (selected === i) {
              selected = null;
              dismissed = i;
              event.currentTarget.blur();
            } else {
              dismissed = null;
              selected = i;
            }
          }}
          onkeydown={(event) => {
            if (event.key === 'Escape') {
              selected = null;
              dismissed = i;
              event.currentTarget.blur();
            }
          }}
        >
          <span
            class="cfop-pause"
            style:width={(step.durationMs
              ? ((step.recognitionMs ?? 0) / step.durationMs) * 100
              : 0) + '%'}
          ></span>
        </button>
        <div
          class={['cfop-tooltip', { 'is-open': selected === i }]}
          id={'cfop-tip-' + i}
          role="tooltip"
        >
          <strong>{step.label}</strong>
          <dl>
            <dt>{t('Total')}</dt>
            <dd>{seconds(step.durationMs)}</dd>
            <dt>{t('Recognition estimate')}</dt>
            <dd>
              {step.recognitionMs === null ? '—' : seconds(step.recognitionMs)}
            </dd>
            <dt>{t('Execution')}</dt>
            <dd>{seconds(step.executionMs)}</dd>
            <dt>TPS</dt>
            <dd>{tps(step.turns, step.durationMs)}</dd>
            <dt>{t('turns')}</dt>
            <dd>{step.turns}</dd>
            <dt>{t('Percentage')}</dt>
            <dd>{percent(step.durationMs)}</dd>
          </dl>
          {#if i > 0 && i < 5}
            <b>{t('F2L totals')}</b>
            <dl>
              <dt>{t('Total')}</dt>
              <dd>{seconds(result.durationsMs[1]!)}</dd>
              <dt>{t('Recognition estimate')}</dt>
              <dd>{seconds(result.recognitionMs[1] ?? 0)}</dd>
              <dt>TPS</dt>
              <dd>{tps(f2lTurns, result.durationsMs[1]!)}</dd>
              <dt>{t('turns')}</dt>
              <dd>{f2lTurns}</dd>
              <dt>{t('Percentage')}</dt>
              <dd>{percent(result.durationsMs[1]!)}</dd>
            </dl>
          {/if}
        </div>
      </div>
    {/each}
  </div>
  <button
    type="button"
    class="cfop-details-trigger"
    data-testid="cfop-details-trigger"
    onclick={() => detailsDialog?.showModal()}
  >
    <BarChart3 size={14} class="cfop-trigger-icon" aria-hidden="true" />
    <span>{t('CFOP details')}</span>
    <span class="cfop-legend" aria-hidden="true">
      <span class="cfop-legend-dot is-rec"></span>{t('Recognition')}
      <span class="cfop-legend-dot is-exec"></span>{t('Execution')}
    </span>
    <span class="cfop-summary-total">{seconds(displayTotalMs)}</span>
    <ChevronRight size={14} class="cfop-trigger-chevron" aria-hidden="true" />
  </button>
  <dialog
    bind:this={detailsDialog}
    class="panel cfop-dialog"
    aria-label={t('CFOP recognition and execution')}
    onclick={(event) => {
      if (event.target === event.currentTarget) detailsDialog?.close();
    }}
  >
    <div class="dialog-header">
      <div class="dialog-title-group">
        <h2>{t('CFOP recognition and execution')}</h2>
        <span class="cfop-summary-total">{seconds(displayTotalMs)}</span>
      </div>
      <button
        type="button"
        class="dialog-close"
        aria-label={t('Close')}
        onclick={() => detailsDialog?.close()}
      >
        <X size={18} />
      </button>
    </div>
    <div class="cfop-kpi-grid">
      <div class="cfop-kpi-card">
        <span>{t('Recognition')}</span>
        <strong>{seconds(totalRecognitionMs)}</strong>
        <small>{percent(totalRecognitionMs)}</small>
      </div>
      <div class="cfop-kpi-card">
        <span>{t('Execution')}</span>
        <strong>{seconds(totalExecutionMs)}</strong>
        <small>{percent(totalExecutionMs)}</small>
      </div>
      <div class="cfop-kpi-card">
        <span>F2L</span>
        <strong>{seconds(result.durationsMs[1]!)}</strong>
        <small>{f2lTurns} {t('turns')}</small>
      </div>
      <div class="cfop-kpi-card">
        <span>TPS</span>
        <strong class="is-accent">{tps(totalTurns, displayTotalMs)}</strong>
        <small>{totalTurns} {t('turns')}</small>
      </div>
    </div>
    <p class="cfop-dialog-note">
      {t(
        'Recognition is estimated from the pause before the next move; it includes movement and Bluetooth delay. Cross inspection is not recorded.',
      )}
    </p>
    <div class="cfop-table-scroll">
      <table>
        <thead>
          <tr>
            <th scope="col">{t('Stage')}</th><th scope="col">
              {t('Total')}
            </th><th scope="col">
              {t('Recognition')}
            </th><th scope="col">{t('Execution')}</th><th scope="col">
              {t('turns')}
            </th><th scope="col">TPS</th>
          </tr>
        </thead>
        <tbody>
          {#each result.steps as step, i (step.label)}
            <tr
              class={{
                'cfop-pair-row': i > 0 && i < 5,
                'cfop-bottleneck-row': i === slowestRecIdx,
              }}
            >
              <th scope="row">
                <span class="cfop-stage-cell">
                  <span class="cfop-row-dot" style:background={phaseColor(i)}
                  ></span>
                  <span>{step.label}</span>
                  {#if i === slowestRecIdx}
                    <span class="cfop-bottleneck-badge">
                      {t('Slowest pause')}
                    </span>
                  {/if}
                </span>
              </th><td class="cfop-total-cell">
                <div class="cfop-total-stack">
                  <span>{seconds(step.durationMs)}</span>
                  <span class="cfop-mini-bar" aria-hidden="true">
                    <span class="cfop-mini-rec" style:width={recPct(step) + '%'}
                    ></span>
                    <span
                      class="cfop-mini-exec"
                      style:width={100 - recPct(step) + '%'}
                      style:background={phaseColor(i)}
                    ></span>
                  </span>
                </div>
              </td><td class={{ 'is-bottleneck': i === slowestRecIdx }}>
                {step.recognitionMs === null
                  ? '—'
                  : seconds(step.recognitionMs)}
              </td><td>{seconds(step.executionMs)}</td><td>{step.turns}</td><td
                class="cfop-tps-cell"
              >
                {tps(step.turns, step.durationMs)}
              </td>
            </tr>{/each}
        </tbody>
        <tfoot>
          <tr class="cfop-total-row">
            <th scope="row">{t('Total')}</th>
            <td class="cfop-total-cell">{seconds(displayTotalMs)}</td>
            <td>{seconds(totalRecognitionMs)}</td>
            <td>{seconds(totalExecutionMs)}</td>
            <td>{totalTurns}</td>
            <td class="cfop-tps-cell">{tps(totalTurns, displayTotalMs)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  </dialog>
</div>
