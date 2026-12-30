<script lang="ts">
  import { X } from '@lucide/svelte';
  import type { CfopResult } from '../../core/cube/cfop';
  import { t } from '../../ui/i18n.svelte';
  let { result }: { result: CfopResult } = $props();
  let selected = $state<number | null>(null);
  let detailsDialog = $state<HTMLDialogElement>();
  const totalMs = $derived(result.durationsMs.reduce((sum, ms) => sum + ms, 0));
  const f2lTurns = $derived(
    result.steps.slice(1, 5).reduce((sum, step) => sum + step.turns, 0),
  );
  const seconds = (ms: number) => (ms / 1000).toFixed(2) + 's';
  const tps = (turns: number, ms: number) =>
    ms > 0 ? ((turns * 1000) / ms).toFixed(2) : '—';
  const percent = (ms: number) =>
    totalMs > 0 ? ((100 * ms) / totalMs).toFixed(1) + '%' : '—';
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

<div class="cfop-timeline" aria-label="CFOP">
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
        class="cfop-piece"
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
          onclick={() => (selected = selected === i ? null : i)}
          onkeydown={(event) => {
            if (event.key === 'Escape') selected = null;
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
    <span class="cfop-trigger-plus" aria-hidden="true">+</span>
    <span>{t('CFOP recognition and execution')}</span>
    <span class="cfop-summary-total">{seconds(totalMs)}</span>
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
        <span class="cfop-summary-total">{seconds(totalMs)}</span>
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
              {t('Recognition estimate')}
            </th><th scope="col">{t('Execution')}</th>
          </tr>
        </thead>
        <tbody>
          {#each result.steps as step, i (step.label)}<tr
              class={{ 'cfop-pair-row': i > 0 && i < 5 }}
            >
              <th scope="row">
                <span
                  class="cfop-row-dot"
                  style:background={i === 0
                    ? '#a78bfa'
                    : i < 5
                      ? '#818cf8'
                      : i === 5
                        ? '#38bdf8'
                        : '#34d399'}
                ></span>{step.label}
              </th><td class="cfop-total-cell">
                {seconds(step.durationMs)}
              </td><td>
                {step.recognitionMs === null
                  ? '—'
                  : seconds(step.recognitionMs)}
              </td><td>{seconds(step.executionMs)}</td>
            </tr>{/each}
        </tbody>
      </table>
    </div>
  </dialog>
</div>
