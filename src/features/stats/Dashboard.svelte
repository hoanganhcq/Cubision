<script lang="ts">
  import {
    Activity,
    Award,
    Calendar,
    CircleCheck,
    Clock,
    Flame,
    Gauge,
    Hash,
    Trophy,
  } from '@lucide/svelte';
  import { t, locale } from '../../ui/i18n.svelte';
  import {
    summary,
    subX,
    allTime,
    label,
    type Detail,
  } from '../../core/statistics';
  import type { Practice } from '../practice.svelte';
  import { display, percent } from './display';
  import Charts from './Charts.svelte';
  let { store, show }: { store: Practice; show: (d: Detail) => void } =
    $props();
  const stats = $derived(store.stats);
  const info = $derived(summary(stats.rows));
  const others = $derived.by(() => {
    void store.sessions;
    return store.otherRecords();
  });
  let threshold = $state(15);
  const sub = $derived(subX(stats.rows, threshold));
  const overview = $derived([
    { key: 'total', label: t('Total solves'), value: info.total, tone: '' },
    {
      key: 'single',
      label: t('Best') + ' Single',
      value: display(stats.metric(1).best?.ms),
      tone: 'is-gold',
    },
    {
      key: 'ao5',
      label: t('Best') + ' Ao5',
      value: display(stats.metric(5).best?.ms),
      tone: 'is-accent',
    },
    {
      key: 'ao12',
      label: t('Best') + ' Ao12',
      value: display(stats.metric(12).best?.ms),
      tone: 'is-accent',
    },
    { key: 'mean', label: t('Mean'), value: display(info.mean), tone: '' },
    {
      key: 'success',
      label: t('Success rate'),
      value: percent(info.success),
      tone: (info.success ?? 0) >= 0.95 ? 'is-green' : '',
    },
    {
      key: 'sd',
      label: t('Standard deviation'),
      value: display(info.sd),
      tone: '',
    },
    {
      key: 'raw',
      label: t('Solving time'),
      value: display(info.raw),
      tone: '',
    },
  ]);
  const date = (iso?: string) =>
    iso ? new Date(iso).toLocaleString(locale.language) : '—';
</script>

<section class="dashboard">
  <h1 class="dashboard-title">
    <span>{t('Statistics')}</span>
    {#if store.current?.name}
      <span class="dashboard-session-pill">{store.current.name}</span>
    {/if}
  </h1>
  <div class="overview">
    {#each overview as item (item.key)}
      <div class={['panel', 'kpi-card', item.tone]}>
        <span class="kpi-label">
          {#if item.key === 'total'}<Hash
              size={13}
            />{:else if item.key === 'single'}<Trophy
              size={13}
            />{:else if item.key === 'ao5'}<Flame
              size={13}
            />{:else if item.key === 'ao12'}<Award
              size={13}
            />{:else if item.key === 'mean'}<Activity
              size={13}
            />{:else if item.key === 'success'}<CircleCheck
              size={13}
            />{:else if item.key === 'sd'}<Gauge size={13} />{:else}<Clock
              size={13}
            />{/if}{item.label}
        </span>
        <strong>{item.value}</strong>
      </div>
    {/each}
  </div>
  <section class="panel records-panel">
    <h2>{t('Records')}</h2>
    {#await others}<p>{t('Calculating records…')}</p>{:then records}
      <table>
        <thead>
          <tr>
            <th>{t('Metric')}</th><th>{t('Current')}</th><th>
              {t('Session best')}
            </th><th>
              {t('All-time best')}
            </th>
          </tr>
        </thead><tbody>
          {#each stats.series as s (s.n)}
            <tr>
              <th>{label(s.n)}</th>
              {#each [s.at(stats.rows, stats.rows.length - 1), s.best, allTime(s.best ? [...records, s.best] : records, s.n)] as d, i (i)}<td
                  class={i === 0
                    ? 'rec-current'
                    : i === 1
                      ? 'rec-session'
                      : 'rec-alltime'}
                >
                  {#if d}<button onclick={() => show(d)}>
                      {display(d.ms)}
                    </button>{:else}—{/if}
                </td>{/each}
            </tr>
          {/each}
        </tbody>
      </table>
    {:catch}<p>{t('Could not read other sessions.')}</p>{/await}
    <p class="records-footnote">
      {t('Includes archived sessions. Averages never cross sessions.')}
    </p>
  </section>
  <section class="panel summary-panel">
    <h2>{t('Session summary')}</h2>
    <div class="summary-grid">
      <div class="summary-tile">
        <span>{t('Valid')}</span>
        <b>{info.valid} / {info.total}</b>
      </div>
      <div class={['summary-tile', { 'is-warn': info.plus > 0 }]}>
        <span>+2</span>
        <b>+2: {info.plus}</b>
      </div>
      <div class={['summary-tile', { 'is-danger': info.dnf > 0 }]}>
        <span>DNF</span>
        <b>DNF: {info.dnf}</b>
      </div>
      <div class="summary-tile is-gold">
        <span>{t('Fastest')}</span>
        <b>{display(stats.metric(1).best?.ms)}</b>
      </div>
      <div class="summary-tile">
        <span>{t('Median')}</span>
        <b>{display(info.median)}</b>
      </div>
      <div class="summary-tile">
        <span>{t('Slowest')}</span>
        <b>{display(info.worst)}</b>
      </div>
    </div>
    <p class="summary-dates">
      <Calendar size={12} />
      <span>{t('Started')}: {date(store.current?.createdAt)}</span>
      <span aria-hidden="true">·</span>
      <span>{t('Latest')}: {date(stats.rows.at(-1)?.solvedAt)}</span>
    </p>
  </section>
  <section class="panel subx-panel">
    <h2>Sub-X</h2>
    <div class="filters">
      {#each [10, 12, 15, 20, 25, 30, 60] as target (target)}<button
          class={{ selected: threshold === target }}
          onclick={() => (threshold = target)}
        >
          {target}s
        </button>{/each}
      <input
        aria-label={t('Target in seconds')}
        type="number"
        min="0.001"
        step="0.001"
        bind:value={threshold}
      />
    </div>
    {#if !info.total}
      <p>{t('No solves yet')}</p>
    {:else if threshold > 0}
      <div class="subx-stats">
        <div class="subx-head">
          <strong class="subx-count">
            Sub-{threshold}: {sub.count}/{sub.total}
          </strong>
          <span class="subx-rate">{percent(sub.rate)}</span>
        </div>
        <div class="subx-bar" aria-hidden="true">
          <span
            class="subx-bar-fill"
            style:transform={`scaleX(${Math.max(0, Math.min(1, sub.rate ?? 0))})`}
          ></span>
        </div>
        <div class="subx-streaks">
          <span>
            {t('Current streak')}: <b>{sub.current}</b>
          </span>
          <span>
            {t('Longest')}: <b>{sub.longest}</b>
          </span>
        </div>
      </div>
    {:else}
      <p>{t('Enter a positive number of seconds.')}</p>
    {/if}
  </section>
  <Charts
    {stats}
    name={store.current?.name ?? ''}
    targetMs={threshold > 0 ? threshold * 1000 : null}
  />
</section>
