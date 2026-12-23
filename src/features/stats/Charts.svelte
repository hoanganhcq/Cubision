<script lang="ts">
  import { t, locale } from '../../ui/i18n.svelte';
  import * as echarts from 'echarts/core';
  import { LineChart, BarChart, ScatterChart } from 'echarts/charts';
  import {
    GridComponent,
    TooltipComponent,
    LegendComponent,
    DataZoomComponent,
    MarkPointComponent,
  } from 'echarts/components';
  import { CanvasRenderer } from 'echarts/renderers';
  import {
    chartData,
    label,
    type Statistics,
    type Size,
  } from '../../core/statistics';
  import { display, percent } from './display';
  echarts.use([
    LineChart,
    BarChart,
    ScatterChart,
    GridComponent,
    TooltipComponent,
    LegendComponent,
    DataZoomComponent,
    MarkPointComponent,
    CanvasRenderer,
  ]);
  let { stats, name }: { stats: Statistics; name: string } = $props();
  let limit = $state(100),
    metric = $state<Size>(1);
  const data = $derived(chartData(stats, limit));
  const pb = $derived(data.lines.find((l) => l.n === metric)!.records);
  const choices: Size[] = [1, 5, 12, 100];
  type ChartOptions = typeof progress | typeof distribution | typeof records;
  function plot(node: HTMLElement, option: ChartOptions) {
    const chart = echarts.init(node);
    const observer = new ResizeObserver(() => chart.resize());
    observer.observe(node);
    function update(value: ChartOptions) {
      const style = getComputedStyle(node);
      const color = style.getPropertyValue('--muted-foreground').trim();
      const line = style.getPropertyValue('--border').trim();
      const labels = { color, hideOverlap: true };
      chart.setOption(
        {
          color: [
            style.getPropertyValue('--accent').trim(),
            '#23bda4',
            '#e99932',
            '#ef779f',
            '#589ff7',
          ],
          textStyle: { color },
          grid: { left: 56, right: 20, top: 64, bottom: 58 },
          ...value,
          xAxis: {
            ...value.xAxis,
            axisLabel: labels,
            axisLine: { lineStyle: { color: line } },
          },
          yAxis: {
            ...value.yAxis,
            axisLabel: {
              ...labels,
              ...(value.yAxis === axis ? axis.axisLabel : {}),
            },
            splitLine: { lineStyle: { color: line } },
          },
          ...('legend' in value
            ? {
                legend: {
                  ...value.legend,
                  top: 4,
                  textStyle: { color },
                  itemWidth: 16,
                  itemGap: 12,
                },
              }
            : {}),
        },
        true,
      );
    }
    const theme = new MutationObserver(() => update(option));
    theme.observe(node.closest('.app-shell')!, {
      attributes: true,
      attributeFilter: ['data-theme', 'data-accent'],
    });
    update(option);
    return {
      destroy() {
        theme.disconnect();
        observer.disconnect();
        chart.dispose();
      },
    };
  }
  const axis = {
    type: 'value',
    scale: true,
    axisLabel: { formatter: (v: number) => v / 1000 + 's' },
  };
  const zoom = [
    { type: 'inside', zoomOnMouseWheel: false },
    { type: 'slider', height: 16, bottom: 4 },
  ];
  const progress = $derived.by(() => {
    const top =
      data.lines[0]!.data.reduce<number>(
        (max, t) => Math.max(max, t ?? 0),
        1000,
      ) * 1.08;
    return {
      legend: {
        selected: { Ao50: false, Ao100: false },
        type: 'plain',
      },
      tooltip: {
        trigger: 'axis',
        renderMode: 'richText',
        formatter: (params: { dataIndex: number; seriesName: string }[]) => {
          const first = params.find((p) => p.seriesName !== 'DNF');
          if (!first) return 'DNF';
          const index = data.start + first.dataIndex;
          return [
            '#' + (index + 1),
            ...data.lines
              .filter((l) => params.some((p) => p.seriesName === label(l.n)))
              .map(
                (l) =>
                  label(l.n) + ': ' + display(stats.metric(l.n).values[index]),
              ),
          ].join('\n');
        },
      },
      dataZoom: zoom,
      xAxis: {
        type: 'category',
        data: data.rows.map((_, i) => String(data.start + i + 1)),
      },
      yAxis: axis,
      series: [
        ...data.lines.map((l) => ({
          type: 'line',
          name: label(l.n),
          showSymbol: data.rows.length < 60,
          data: l.data,
          markPoint: {
            symbol: 'diamond',
            symbolSize: 11,
            label: { show: false },
            data: l.records.map((r) => ({
              coord: [stats.index.get(r.end.id)! - data.start, r.ms],
            })),
          },
        })),
        {
          type: 'scatter',
          name: 'DNF',
          symbol: 'triangle',
          itemStyle: { color: '#ef6262' },
          tooltip: { valueFormatter: () => 'DNF' },
          data: data.rows.flatMap((r, i) =>
            r.penalty === 'DNF' ? [[i, top]] : [],
          ),
        },
      ],
    };
  });
  const distribution = $derived({
    tooltip: {
      renderMode: 'richText',
      valueFormatter: (v: number) =>
        v + ' ' + t('solves') + ' · ' + percent(v / data.valid),
    },
    xAxis: {
      type: 'category',
      data: data.bins.map(
        ([b]) => b / 1000 + '–' + (b + data.width) / 1000 + 's',
      ),
    },
    yAxis: { type: 'value', minInterval: 1 },
    series: [{ type: 'bar', data: data.bins.map((b) => b[1]) }],
  });
  const records = $derived({
    tooltip: {
      trigger: 'item',
      renderMode: 'richText',
      formatter: (p: { dataIndex: number }) => {
        const r = pb[p.dataIndex]!;
        return (
          name +
          ' · ' +
          new Date(r.end.solvedAt).toLocaleString(locale.language) +
          '\n' +
          display(r.ms) +
          (r.gain === null ? '' : ' · −' + display(r.gain))
        );
      },
    },
    xAxis: {
      type: 'category',
      data: pb.map((r) =>
        new Date(r.end.solvedAt).toLocaleDateString(locale.language),
      ),
    },
    yAxis: axis,
    series: [
      {
        type: 'line',
        step: 'end',
        showAllSymbol: true,
        data: pb.map((r) => r.ms),
      },
    ],
  });
</script>

<div class="filters">
  <label>
    {t('Chart range')}
    <select bind:value={limit}>
      {#each [50, 100, 500, 0] as n (n)}<option value={n}>
          {n ? n + ' ' + t('latest solves') : t('Full session')}
        </option>{/each}
    </select>
  </label>{t('Records are unaffected')}
</div>
{#each [t('Solve progression'), t('Time distribution'), t('PB progression')] as title, i (title)}
  <section class="panel">
    <h2>{title}</h2>
    {#if i === 0}<p>
        {t('◆ Session PB · ▲ DNF (not timed)')}
      </p>{:else if i === 1}<p>
        {t('Excluded')}
        {data.rows.length - data.valid} DNF
      </p>{:else}<select aria-label={t('PB metric')} bind:value={metric}>
        {#each choices as n (n)}<option value={n}>{label(n)}</option>{/each}
      </select>{/if}
    {#if i === 0 ? data.rows.length : i === 1 ? data.valid : pb.length}
      <div
        role="img"
        aria-label={title}
        class="plot"
        {@attach (node) =>
          plot(node, i === 0 ? progress : i === 1 ? distribution : records)
            .destroy}
      ></div>
    {:else}<p>{t('No data in this range.')}</p>{/if}
  </section>
{/each}
