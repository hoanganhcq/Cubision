<script lang="ts">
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
    [t('Total solves'), info.total],
    [t('Best') + ' Single', display(stats.metric(1).best?.ms)],
    [t('Best') + ' Ao5', display(stats.metric(5).best?.ms)],
    [t('Best') + ' Ao12', display(stats.metric(12).best?.ms)],
    [t('Mean'), display(info.mean)],
    [t('Success rate'), percent(info.success)],
    [t('Standard deviation'), display(info.sd)],
    [t('Solving time'), display(info.raw)],
  ]);
  const date = (iso?: string) =>
    iso ? new Date(iso).toLocaleString(locale.language) : '—';
</script>

<section class="dashboard">
  <h1>{t('Statistics')} · {store.current?.name}</h1>
  <div class="overview">
    {#each overview as item (item[0])}<div class="panel">
        <span>{item[0]}</span><strong>{item[1]}</strong>
      </div>{/each}
  </div>
  <section class="panel">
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
              {#each [s.at(stats.rows, stats.rows.length - 1), s.best, allTime(s.best ? [...records, s.best] : records, s.n)] as d, i (i)}<td>
                  {#if d}<button onclick={() => show(d)}>
                      {display(d.ms)}
                    </button>{:else}—{/if}
                </td>{/each}
            </tr>
          {/each}
        </tbody>
      </table>
    {:catch}<p>{t('Could not read other sessions.')}</p>{/await}
    <p>{t('Includes archived sessions. Averages never cross sessions.')}</p>
  </section>
  <section class="panel">
    <h2>{t('Session summary')}</h2>
    <p>
      {info.valid}
      {t('valid')} / {info.total}
      {t('solves')} · +2: {info.plus} · DNF: {info.dnf}
    </p>
    <p>
      {t('Median')}
      {display(info.median)} · {t('Slowest')}
      {display(info.worst)} · {t('Fastest')}
      {display(stats.metric(1).best?.ms)}
    </p>
    <p>
      {t('Started')}
      {date(store.current?.createdAt)} · {t('Latest')}
      {date(stats.rows.at(-1)?.solvedAt)}
    </p>
  </section>
  <section class="panel">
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
    {#if !info.total}<p>{t('No solves yet')}</p>{:else if threshold > 0}<p>
        Sub-{threshold}: {sub.count}/{sub.total} ({percent(sub.rate)}) · {t(
          'Current streak',
        )}
        {sub.current} · {t('Longest')}
        {sub.longest}
      </p>{:else}<p>{t('Enter a positive number of seconds.')}</p>{/if}
  </section>
  <Charts {stats} name={store.current?.name ?? ''} />
</section>
