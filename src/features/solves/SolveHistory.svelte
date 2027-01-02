<script lang="ts">
  import { t, locale, type Message } from '../../ui/i18n.svelte';
  import FilterSelect from '../../ui/FilterSelect.svelte';
  import CubePreview from '../cube/CubePreview.svelte';
  import ReconstructionPlayer from '../cube/ReconstructionPlayer.svelte';
  import type { Reconstruction } from '../../core/cube/reconstruction';
  import { spotlight } from '../../ui/spotlight';
  import {
    Award,
    Bluetooth,
    Calendar,
    Check,
    ChevronLeft,
    ChevronRight,
    ChevronsLeft,
    ChevronsRight,
    Clock,
    Copy,
    Eye,
    Film,
    FileSpreadsheet,
    Hand,
    Keyboard,
    Mouse,
    Pencil,
    Plus,
    RotateCcw,
    Search,
    Timer,
    Trash2,
    TriangleAlert,
    X,
  } from '@lucide/svelte';
  import type { Penalty } from '../../core/timer/inspection';
  import { formatDuration } from '../../core/timer/format-duration';
  import {
    scoreCs,
    single,
    editPenalty,
    type Solve,
    manual,
    parseTime,
  } from './practice-solve';

  import type { Practice } from '../practice.svelte';
  import {
    breakdown,
    score,
    label,
    type Detail,
    type Size,
  } from '../../core/statistics';
  import { display } from '../stats/display';
  let query = $state(''),
    filter = $state(''),
    source = $state(''),
    sort = $state('new'),
    rangeMetric = $state<'time' | 'ao5' | 'ao12'>('time'),
    minText = $state(''),
    maxText = $state(''),
    pageSize = $state<30 | 50 | 100>(30);
  let {
    full = false,
    collapsed = false,
    show,
    active,
    store,
    scramble,
    focus,
    advance,
    solves,
    bestCs,
  }: {
    full?: boolean;
    collapsed?: boolean;
    show: (record: Detail) => void;
    active: boolean;
    store: Practice;
    scramble: string | null;
    focus: () => void;
    advance: () => void;
    solves: readonly Solve[];
    bestCs: number | null;
  } = $props();
  let dialog: HTMLDialogElement;
  let selected = $state.raw<Solve>();
  let reconstruction = $state.raw<Reconstruction | null>(null);
  let replayOpen = $state(false);
  let reconstructionToken = 0;
  let comment = $state(''),
    time = $state(''),
    attach = $state(false),
    feedback = $state(''),
    copiedKey = $state<'scramble' | 'result' | 'full' | ''>('');
  let copyTimer: ReturnType<typeof setTimeout> | undefined;
  let entry: HTMLDialogElement;
  let page = $state(0);
  function parseFilterBound(raw: string): number | null {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const match = /^(?:(\d+):([0-5]\d)|(\d+))(?:\.(\d{1,3}))?$/.exec(trimmed);
    if (!match) return null;
    const ms =
      (Number(match[1] ?? 0) * 60 + Number(match[2] ?? match[3])) * 1000 +
      Number((match[4] ?? '').padEnd(3, '0'));
    return ms <= 86400000 ? ms : null;
  }
  const minBound = $derived(parseFilterBound(minText));
  const maxBound = $derived(parseFilterBound(maxText));
  const minInvalid = $derived(minText.trim().length > 0 && minBound === null);
  const maxInvalid = $derived(maxText.trim().length > 0 && maxBound === null);
  const hasRangeFilter = $derived(minBound !== null || maxBound !== null);
  const hasActiveFilters = $derived(
    Boolean(
      query.trim() ||
      filter ||
      source ||
      sort !== 'new' ||
      minText.trim() ||
      maxText.trim(),
    ),
  );
  function clearFilters() {
    query = '';
    filter = '';
    source = '';
    sort = 'new';
    rangeMetric = 'time';
    minText = '';
    maxText = '';
    page = 0;
  }
  const filtered = $derived.by(() => {
    if (!full) return solves;
    const q = query.trim().toLowerCase();
    const ao5Values =
      hasRangeFilter && rangeMetric === 'ao5'
        ? store.stats.metric(5).values
        : null;
    const ao12Values =
      hasRangeFilter && rangeMetric === 'ao12'
        ? store.stats.metric(12).values
        : null;
    const items = solves.filter((s) => {
      if (filter && s.penalty !== filter) return false;
      if (source && s.source !== source) return false;
      if (q && !(s.comment + ' ' + s.scramble).toLowerCase().includes(q))
        return false;
      if (hasRangeFilter) {
        let val: number | null | undefined;
        if (rangeMetric === 'time') {
          val = score(s);
        } else {
          const idx = store.stats.index.get(s.id);
          val =
            idx === undefined
              ? undefined
              : rangeMetric === 'ao5'
                ? ao5Values?.[idx]
                : ao12Values?.[idx];
        }
        if (val === null || val === undefined) return false;
        if (minBound !== null && val < minBound) return false;
        if (maxBound !== null && val > maxBound) return false;
      }
      return true;
    });
    if (sort === 'old') items.reverse();
    if (sort === 'fast' || sort === 'slow')
      items.sort(
        (a, b) =>
          ((score(b) ?? Infinity) - (score(a) ?? Infinity)) *
          (sort === 'fast' ? 1 : -1),
      );
    return items;
  });
  const filteredStats = $derived.by(() => {
    if (!full || !hasActiveFilters || !filtered.length) return null;
    let best: number | undefined;
    let sum = 0;
    let valid = 0;
    let dnf = 0;
    for (const s of filtered) {
      const ms = score(s);
      if (ms === null) {
        dnf++;
      } else {
        valid++;
        sum += ms;
        if (best === undefined || ms < best) best = ms;
      }
    }
    return {
      total: filtered.length,
      best,
      mean: valid ? Math.round(sum / valid / 10) * 10 : undefined,
      dnf,
    };
  });
  const columns: Size[] = [5, 12];
  const activePageSize = $derived(full ? pageSize : 30);
  const totalPages = $derived(
    Math.max(1, Math.ceil(filtered.length / activePageSize)),
  );
  const currentPage = $derived(Math.min(page, totalPages - 1));
  const offset = $derived(currentPage * activePageSize);
  const rangeStart = $derived(filtered.length ? offset + 1 : 0);
  const rangeEnd = $derived(Math.min(filtered.length, offset + activePageSize));
  let pageInput = $derived(String(currentPage + 1));
  function commitPageInput() {
    const parsed = Number.parseInt(pageInput.trim(), 10);
    if (!Number.isFinite(parsed)) {
      pageInput = String(currentPage + 1);
      return;
    }
    const clamped = Math.max(1, Math.min(totalPages, parsed));
    page = clamped - 1;
    pageInput = String(clamped);
  }
  function clearCopyTimer() {
    clearTimeout(copyTimer);
    copyTimer = undefined;
  }
  async function copy(value: string, key: 'scramble' | 'result' | 'full') {
    clearCopyTimer();
    try {
      await navigator.clipboard.writeText(value);
      copiedKey = key;
      feedback = t('Copied');
      copyTimer = setTimeout(() => {
        copiedKey = '';
        feedback = '';
      }, 1800);
    } catch {
      copiedKey = '';
      feedback = t('Copy failed');
    }
  }
  function formatPrecise(ms: number) {
    const text = formatDuration(ms) + Math.floor(Math.max(0, ms) % 10);
    return text.includes(':') ? text : text + 's';
  }
  const sourceLabels: Record<Solve['source'], Message | 'csTimer'> = {
    SMART_CUBE: 'Smart Cube',
    BLUETOOTH_TIMER: 'Bluetooth Timer',
    KEYBOARD: 'Keyboard',
    TOUCH: 'Touch',
    MOUSE: 'Mouse',
    MANUAL: 'Manual',
    CSTIMER: 'csTimer',
  };
  function sourceText(value: Solve['source']) {
    const labelText = sourceLabels[value];
    return labelText === 'csTimer' ? 'csTimer' : t(labelText);
  }

  let windowView = $state.raw<
    { anchor: string; first: string; marks: Map<string, boolean> } | undefined
  >();
  const contiguous = $derived(
    !full ||
      (sort === 'new' &&
        !query.trim() &&
        !filter &&
        !source &&
        !hasRangeFilter),
  );
  function previewWindow(n: Size, index: number) {
    const d = store.stats.metric(n).at(store.stats.rows, index);
    if (!d || !d.rows.length) return;
    windowView = {
      anchor: d.end.id,
      first: d.rows[0]?.id ?? '',
      marks: new Map(breakdown(d.rows, n).map((r) => [r.p.id, r.removed])),
    };
  }
  function clearWindow() {
    windowView = undefined;
  }
  function quickPenalty(solve: Solve, p: 'PLUS2' | 'DNF') {
    if (active) return;
    const next = solve.penalty === p ? 'NONE' : p;
    if (solve.penaltyReason === 'INSPECTION') {
      clearActionsNow();
      open(solve, false, next);
      return;
    }
    void store.save({ ...solve, ...editPenalty(solve, next) }, 'edit');
  }
  let panelEl = $state<HTMLElement>();
  let floating = $state.raw<
    { solve: Solve; top: number; left: number } | undefined
  >();
  let hideTimer: ReturnType<typeof setTimeout> | undefined;
  function showRowActions(solve: Solve, e: PointerEvent) {
    if (full || active || e.pointerType !== 'mouse') return;
    if (solve.sessionId !== store.current?.id || !panelEl) return;
    const tr = e.currentTarget;
    if (!(tr instanceof HTMLElement)) return;
    const pRect = panelEl.getBoundingClientRect();
    if (pRect.right + 122 > window.innerWidth) return;
    const rRect = tr.getBoundingClientRect();
    clearTimeout(hideTimer);
    floating = {
      solve,
      top: rRect.top + rRect.height / 2,
      left: pRect.right + 8,
    };
  }
  function scheduleHideActions() {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      floating = undefined;
    }, 120);
  }
  function keepActions() {
    clearTimeout(hideTimer);
  }
  function clearActionsNow() {
    clearTimeout(hideTimer);
    floating = undefined;
  }
  const floatingSolve = $derived(
    floating
      ? (solves.find((s) => s.id === floating?.solve.id) ?? floating.solve)
      : undefined,
  );
  $effect(() => {
    if (active) clearActionsNow();
    return () => {
      clearTimeout(hideTimer);
      clearCopyTimer();
    };
  });
  let choice = $state<Penalty>('NONE');
  const selectedIndex = $derived(
    selected && selected.sessionId === store.current?.id
      ? (store.stats.index.get(selected.id) ?? -1)
      : -1,
  );
  const previewSolve = $derived(
    selected ? { ...selected, penalty: choice } : undefined,
  );
  const dirty = $derived(
    !!selected && (choice !== selected.penalty || comment !== selected.comment),
  );
  const isSessionPb = $derived(
    !!selected &&
      selected.sessionId === store.current?.id &&
      bestCs !== null &&
      scoreCs(selected) === bestCs,
  );
  const contextAverages = $derived.by(() => {
    if (selectedIndex < 0) return [];
    return ([5, 12] as const)
      .map((n) => {
        const series = store.stats.metric(n);
        const value = series.values[selectedIndex];
        return value === undefined
          ? null
          : { n, value, detail: series.at(store.stats.rows, selectedIndex) };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  });
  function loadSolve(solve: Solve, penalty = solve.penalty) {
    clearCopyTimer();
    selected = solve;
    const token = ++reconstructionToken;
    if (reconstruction?.solveId !== solve.id) {
      reconstruction = null;
      replayOpen = false;
    }
    if (solve.source === 'SMART_CUBE')
      void store
        .readReconstruction(solve.id)
        .then((r) => {
          if (token === reconstructionToken) reconstruction = r ?? null;
        })
        .catch(() => {
          if (token === reconstructionToken) reconstruction = null;
        });
    else reconstruction = null;
    comment = solve.comment;
    feedback = '';
    copiedKey = '';
    choice = penalty;
  }
  function stepSolve(delta: -1 | 1) {
    if (selectedIndex < 0) return;
    const next = solves[selectedIndex + delta];
    if (next) loadSolve(next);
  }
  function handleDetailKey(e: KeyboardEvent) {
    if (
      dirty ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      e.shiftKey ||
      (e.target instanceof Element &&
        e.target.closest('textarea,input,[contenteditable]'))
    )
      return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      stepSolve(-1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      stepSolve(1);
    }
  }
  export function enter() {
    choice = 'NONE';
    comment = '';
    time = '';
    attach = false;
    entry.showModal();
  }
  export function open(solve: Solve, edit = false, penalty = solve.penalty) {
    loadSolve(solve, penalty);
    dialog.showModal();
    if (edit)
      requestAnimationFrame(() => dialog.querySelector('textarea')?.focus());
  }
</script>

<aside
  bind:this={panelEl}
  id="solve-history-panel"
  class="history-panel panel"
  data-panel-slide="left"
  inert={collapsed}
  aria-labelledby="history-title"
>
  <div class="panel-heading">
    <div class="section-title">
      <h2 id="history-title">{full ? t('History') : store.current?.name}</h2>
      <span class="count-badge" data-testid="solve-count">{solves.length}</span>
    </div>
    <button
      class="manual manage"
      disabled={active}
      onclick={enter}
      aria-label={t('Manual entry')}
      title={t('Manual entry') + ' (M)'}
    >
      <Plus size={18} />{#if full}{t('Manual entry')}{/if}
    </button>
  </div>
  {#if full}<div class="filters" oninput={() => (page = 0)}>
      <div class="history-search">
        <Search size={14} class="history-search-icon" aria-hidden="true" />
        <input placeholder={t('Search notes or scramble')} bind:value={query} />
        {#if query}
          <button
            type="button"
            class="history-search-clear"
            aria-label={t('Clear search')}
            onclick={() => {
              query = '';
              page = 0;
            }}
          >
            <X size={13} />
          </button>
        {/if}
      </div>
      <div
        class={['history-range-group', { 'is-active': hasRangeFilter }]}
        role="group"
        aria-label={t('Filter by metric')}
      >
        <div
          class="history-range-metric"
          role="radiogroup"
          aria-label={t('Filter by metric')}
        >
          {#each [['time', t('Time')], ['ao5', 'Ao5'], ['ao12', 'Ao12']] as const as [val, text] (val)}
            <button
              type="button"
              role="radio"
              aria-checked={rangeMetric === val}
              class={{ selected: rangeMetric === val }}
              onclick={() => {
                rangeMetric = val;
                page = 0;
              }}
            >
              {text}
            </button>
          {/each}
        </div>
        <input
          type="text"
          inputmode="decimal"
          class="history-bound-input"
          aria-label={t('Min time')}
          aria-invalid={minInvalid || undefined}
          placeholder="0.00"
          bind:value={minText}
        />
        <span class="history-range-sep" aria-hidden="true">–</span>
        <input
          type="text"
          inputmode="decimal"
          class="history-bound-input"
          aria-label={t('Max time')}
          aria-invalid={maxInvalid || undefined}
          placeholder="15.00"
          bind:value={maxText}
        />
      </div>
      <div class={['history-filter-slot', { 'is-active': filter !== '' }]}>
        <FilterSelect
          label={t('Filter penalties')}
          bind:value={filter}
          onchange={() => (page = 0)}
          options={[
            { value: '', label: t('All penalties') },
            ...['NONE', 'PLUS2', 'DNF'].map((value) => ({
              value,
              label: value,
            })),
          ]}
        />
      </div>
      <div class={['history-filter-slot', { 'is-active': source !== '' }]}>
        <FilterSelect
          label={t('Source')}
          bind:value={source}
          onchange={() => (page = 0)}
          options={[
            { value: '', label: t('All sources') },
            ...[
              'KEYBOARD',
              'TOUCH',
              'MOUSE',
              'SMART_CUBE',
              'BLUETOOTH_TIMER',
              'MANUAL',
              'CSTIMER',
            ].map((value) => ({ value, label: value })),
          ]}
        />
      </div>
      <div class={['history-filter-slot', { 'is-active': sort !== 'new' }]}>
        <FilterSelect
          label={t('Sort')}
          bind:value={sort}
          onchange={() => (page = 0)}
          options={[
            { value: 'new', label: t('Newest') },
            { value: 'old', label: t('Oldest') },
            { value: 'fast', label: t('Fastest') },
            { value: 'slow', label: t('Slowest') },
          ]}
        />
      </div>
      <span class="history-count-pill">
        {filtered.length.toLocaleString(locale.language)}
        {t('results')}
      </span>
      {#if hasActiveFilters}
        <button type="button" class="history-clear-btn" onclick={clearFilters}>
          <RotateCcw size={13} />{t('Clear filters')}
        </button>
      {/if}
    </div>
    {#if filteredStats}
      <div
        class="history-summary-bar"
        role="status"
        aria-label={t('Filtered summary')}
      >
        <span>
          {t('Best')}:
          <strong class="is-gold">{display(filteredStats.best)}</strong>
        </span>
        <span aria-hidden="true">·</span>
        <span>
          {t('Mean')}: <strong>{display(filteredStats.mean)}</strong>
        </span>
        {#if filteredStats.dnf > 0}
          <span aria-hidden="true">·</span>
          <span>
            DNF: <strong class="is-danger">{filteredStats.dnf}</strong>
          </span>
        {/if}
      </div>
    {/if}{/if}
  {#if !full && filtered.length > 30}<div class="history-pager">
      <button disabled={!offset} onclick={() => (page = currentPage - 1)}>
        {t('Newer')}
      </button><button
        disabled={offset + activePageSize >= filtered.length}
        onclick={() => (page = currentPage + 1)}
      >
        {t('Older')}
      </button>
    </div>{/if}
  {#if !filtered.length && solves.length && full}<p>
      {t('No matching solves')}
    </p>{:else}
    <div class="history-table-wrap" onscroll={clearActionsNow}>
      <table
        {@attach spotlight}
        data-window={windowView ? (contiguous ? 'rail' : 'tint') : undefined}
      >
        <thead>
          <tr>
            <th>#</th><th>{t('Time')}</th><th>Ao5</th><th>
              Ao12
            </th>{#if full}<th>{t('Date and time')}</th><th>
                {t('Comment')}
              </th><th class="row-actions-head" aria-hidden="true"></th>{/if}
          </tr>
        </thead>
        <tbody>
          {#each filtered
            .slice(Math.max(0, filtered.length - offset - activePageSize), filtered.length - offset)
            .reverse()
            .map( (solve) => ({ solve, index: store.stats.index.get(solve.id) ?? 0 }) ) as { solve, index } (solve.id)}
            <tr
              data-testid="solve-row"
              class={{
                latest: index === solves.length - 1,
                'just-added': solve.id === store.freshSolveId,
                'pb-fresh':
                  index === solves.length - 1 &&
                  !active &&
                  store.pbWins.includes(1),
                'in-window': !!windowView?.marks.has(solve.id),
                'window-trim': windowView?.marks.get(solve.id) === true,
                'window-anchor': windowView?.anchor === solve.id,
                'window-first': windowView?.first === solve.id,
              }}
              onpointerenter={(e) => showRowActions(solve, e)}
              onpointerleave={scheduleHideActions}
            >
              <td><span class="row-index">{index + 1}</span></td>
              <td>
                <button
                  disabled={active}
                  onclick={() => open(solve)}
                  title={t('Solve details and penalty')}
                  class={[
                    'solve-time',
                    {
                      'best-time': bestCs !== null && scoreCs(solve) === bestCs,
                      dnf: solve.penalty === 'DNF',
                    },
                  ]}
                >
                  {single(solve)}
                </button>{#if solve.penalty === 'PLUS2'}<sup>+2</sup>{/if}
                {#if solve.interrupted}<span
                    aria-label={t('Interrupted solve')}
                  >
                    <TriangleAlert size={12} />
                  </span>{/if}
              </td>
              {#each columns.map( (n) => store.stats.metric(n) ) as series (series.n)}
                <td>
                  {#if series.values[index] === undefined}—{:else}<button
                      title={label(series.n)}
                      disabled={active}
                      onclick={() => show(series.at(store.stats.rows, index)!)}
                      onpointerenter={() => previewWindow(series.n, index)}
                      onpointerleave={clearWindow}
                      onfocus={() => previewWindow(series.n, index)}
                      onblur={clearWindow}
                    >
                      {display(series.values[index])}
                    </button>{/if}
                </td>
              {/each}
              {#if full}<td class="history-date">
                  {new Date(solve.solvedAt).toLocaleString(locale.language)}
                </td><td class="history-comment">
                  {solve.comment || '—'}
                </td>
                {#if solve.sessionId === store.current?.id}<td
                    class="row-actions-cell"
                  >
                    <div class="row-actions" role="group">
                      <button
                        type="button"
                        disabled={active}
                        aria-pressed={solve.penalty === 'PLUS2'}
                        title="+2"
                        onclick={() => quickPenalty(solve, 'PLUS2')}
                      >
                        +2
                      </button>
                      <button
                        type="button"
                        disabled={active}
                        aria-pressed={solve.penalty === 'DNF'}
                        title="DNF"
                        onclick={() => quickPenalty(solve, 'DNF')}
                      >
                        DNF
                      </button>
                      <button
                        type="button"
                        class="row-delete"
                        disabled={active}
                        title={t('Delete solve')}
                        aria-label={t('Delete solve')}
                        onclick={() =>
                          void store.save(solve, 'delete').then(focus)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>{:else}<td class="row-actions-cell"></td>{/if}{/if}
            </tr>{/each}
        </tbody>
      </table>
      {#if !solves.length}<div class="empty-history">
          <Timer size={32} strokeWidth={1.4} />
          <p>{t('No solves yet')}</p>
        </div>{/if}
    </div>
    {#if full && filtered.length > 0}
      <div class="history-footer">
        <span class="history-range-info">
          {rangeStart.toLocaleString(locale.language)}–{rangeEnd.toLocaleString(
            locale.language,
          )} / {filtered.length.toLocaleString(locale.language)}
        </span>
        <div class="history-pager history-footer-pager">
          <button
            type="button"
            disabled={currentPage === 0}
            aria-label={t('First page')}
            title={t('First page')}
            onclick={() => (page = 0)}
          >
            <ChevronsLeft size={14} />
          </button>
          <button
            type="button"
            disabled={currentPage === 0}
            onclick={() => (page = currentPage - 1)}
          >
            {t('Newer')}
          </button>
          <span class="history-page-indicator">
            <span>{t('Page')}</span>
            <input
              type="text"
              inputmode="numeric"
              class="history-page-input"
              aria-label={t('Page number')}
              disabled={totalPages <= 1}
              style:--page-digits={String(totalPages).length}
              bind:value={pageInput}
              onfocus={(e) => e.currentTarget.select()}
              onblur={commitPageInput}
              onkeydown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commitPageInput();
                  e.currentTarget.blur();
                } else if (e.key === 'Escape') {
                  pageInput = String(currentPage + 1);
                  e.currentTarget.blur();
                }
              }}
            />
            <span>/ {totalPages.toLocaleString(locale.language)}</span>
          </span>
          <button
            type="button"
            disabled={currentPage >= totalPages - 1}
            onclick={() => (page = currentPage + 1)}
          >
            {t('Older')}
          </button>
          <button
            type="button"
            disabled={currentPage >= totalPages - 1}
            aria-label={t('Last page')}
            title={t('Last page')}
            onclick={() => (page = totalPages - 1)}
          >
            <ChevronsRight size={14} />
          </button>
        </div>
        <div
          class="history-page-size"
          role="radiogroup"
          aria-label={t('Rows per page')}
        >
          {#each [30, 50, 100] as const as size (size)}
            <button
              type="button"
              role="radio"
              aria-checked={pageSize === size}
              class={{ selected: pageSize === size }}
              onclick={() => {
                pageSize = size;
                page = 0;
              }}
            >
              {size}
            </button>
          {/each}
        </div>
      </div>
    {/if}{/if}
</aside>
{#if !full && floating && floatingSolve}
  <div
    class="row-actions row-actions-float"
    role="group"
    style:top={floating.top + 'px'}
    style:left={floating.left + 'px'}
    onpointerenter={keepActions}
    onpointerleave={scheduleHideActions}
  >
    <button
      type="button"
      disabled={active}
      aria-pressed={floatingSolve.penalty === 'PLUS2'}
      title="+2"
      onclick={() => {
        const target = floatingSolve;
        if (target) quickPenalty(target, 'PLUS2');
      }}
    >
      +2
    </button>
    <button
      type="button"
      disabled={active}
      aria-pressed={floatingSolve.penalty === 'DNF'}
      title="DNF"
      onclick={() => {
        const target = floatingSolve;
        if (target) quickPenalty(target, 'DNF');
      }}
    >
      DNF
    </button>
    <button
      type="button"
      class="row-delete"
      disabled={active}
      title={t('Delete solve')}
      aria-label={t('Delete solve')}
      onclick={() => {
        const target = floatingSolve;
        clearActionsNow();
        clearWindow();
        if (target) void store.save(target, 'delete').then(focus);
      }}
    >
      <Trash2 size={13} />
    </button>
  </div>
{/if}
<dialog
  bind:this={dialog}
  class={[
    'panel',
    'solve-dialog',
    'solve-detail-dialog',
    {
      'has-replay':
        replayOpen &&
        !!reconstruction &&
        reconstruction.solveId === selected?.id,
    },
  ]}
  aria-label={t('Solve details')}
  onkeydown={handleDetailKey}
  onclick={(e) => {
    if (e.target === e.currentTarget) dialog.close();
  }}
  onclose={() => {
    clearCopyTimer();
    selected = undefined;
    reconstruction = null;
    replayOpen = false;
    reconstructionToken++;
  }}
>
  {#if selected && previewSolve}
    <div class="dialog-header">
      <div class="dialog-title-group">
        <h2>{t('Solve details')}</h2>
        {#if selectedIndex >= 0}
          <span class="detail-index-badge">#{selectedIndex + 1}</span>
        {/if}
        <span class="count-badge">
          {store.sessions.find((s) => s.id === selected?.sessionId)?.name}
        </span>
      </div>
      <div class="detail-header-actions">
        {#if selectedIndex >= 0 && solves.length > 1}
          <div class="detail-nav" role="group">
            <button
              type="button"
              class="dialog-close"
              aria-label={t('Previous solve')}
              title={t('Previous solve') + ' (←)'}
              disabled={selectedIndex <= 0}
              onclick={() => stepSolve(-1)}
            >
              <ChevronLeft size={17} />
            </button>
            <button
              type="button"
              class="dialog-close"
              aria-label={t('Next solve')}
              title={t('Next solve') + ' (→)'}
              disabled={selectedIndex >= solves.length - 1}
              onclick={() => stepSolve(1)}
            >
              <ChevronRight size={17} />
            </button>
          </div>
        {/if}
        <button
          type="button"
          class="dialog-close"
          aria-label={t('Close')}
          onclick={() => dialog.close()}
        >
          <X size={18} />
        </button>
      </div>
    </div>

    {#if !(replayOpen && reconstruction && reconstruction.solveId === selected.id)}
      <div class="detail-hero">
        <div class="detail-hero-main">
          <strong
            class={[
              'detail-hero-time',
              {
                'is-plus2': choice === 'PLUS2',
                'is-dnf': choice === 'DNF',
                'is-pb': isSessionPb && choice === selected.penalty,
              },
            ]}
          >
            {single(previewSolve)}
          </strong>
          <div class="detail-pills">
            <span class="detail-pill">3×3×3</span>
            {#if isSessionPb && choice === selected.penalty}
              <span class="detail-pill is-pb">
                <Award size={12} />{t('Session PB')}
              </span>
            {/if}
            {#if choice === 'PLUS2'}
              <span class="detail-pill is-warn">+2</span>
            {:else if choice === 'DNF'}
              <span class="detail-pill is-danger">DNF</span>
            {/if}
            {#if selected.interrupted}
              <span class="detail-pill is-warn">
                <TriangleAlert size={12} />{t('Interrupted')}
              </span>
            {/if}
          </div>
        </div>
        {#if contextAverages.length}
          <div class="detail-context-avgs">
            {#each contextAverages as item (item.n)}
              <button
                type="button"
                class="detail-avg-chip"
                disabled={!item.detail}
                onclick={() => {
                  if (item.detail) {
                    dialog.close();
                    show(item.detail);
                  }
                }}
              >
                <span>{label(item.n)}</span>
                <b>{display(item.value)}</b>
              </button>
            {/each}
          </div>
        {/if}
      </div>

      <div class="detail-meta">
        <div class="detail-meta-item">
          <span><Clock size={12} />{t('Raw')}</span>
          <b title={selected.durationMs + ' ms'}>
            {formatPrecise(selected.durationMs)}
            {#if choice === 'PLUS2'}
              <small>+ 2.00s</small>
            {/if}
          </b>
        </div>
        <div class="detail-meta-item">
          <span><Eye size={12} />Inspection</span>
          <b
            title={selected.inspectionMs === null
              ? undefined
              : selected.inspectionMs + ' ms'}
          >
            {selected.inspectionMs === null
              ? t('Off')
              : (selected.inspectionMs / 1000).toFixed(2) + 's'}
            {#if selected.penaltyReason === 'INSPECTION'}
              <small>· {selected.penalty === 'DNF' ? 'DNF' : '+2'}</small>
            {/if}
          </b>
        </div>
        <div class="detail-meta-item">
          <span>
            {#if selected.source === 'SMART_CUBE'}<Bluetooth
                size={12}
              />{:else if selected.source === 'BLUETOOTH_TIMER'}<Timer
                size={12}
              />{:else if selected.source === 'KEYBOARD'}<Keyboard
                size={12}
              />{:else if selected.source === 'TOUCH'}<Hand
                size={12}
              />{:else if selected.source === 'MOUSE'}<Mouse
                size={12}
              />{:else if selected.source === 'MANUAL'}<Pencil
                size={12}
              />{:else}<FileSpreadsheet size={12} />{/if}{t('Source')}
          </span>
          <b>{sourceText(selected.source)}</b>
        </div>
        <div class="detail-meta-item">
          <span><Calendar size={12} />{t('Date and time')}</span>
          <b>{new Date(selected.solvedAt).toLocaleString(locale.language)}</b>
        </div>
      </div>

      <div class="detail-scramble">
        <div
          class={['detail-scramble-body', { 'has-net': !!selected.scramble }]}
        >
          <p class="algorithm">{selected.scramble || t('No scramble')}</p>
          {#if selected.scramble}
            <div class="detail-cube-thumb">
              <CubePreview scramble={selected.scramble} />
            </div>
          {/if}
        </div>
        {#if selected.sessionId === store.current?.id}
          <div class="detail-copy-row">
            <button
              type="button"
              class={{ 'is-copied': copiedKey === 'scramble' }}
              disabled={!selected.scramble}
              onclick={() => selected && copy(selected.scramble, 'scramble')}
            >
              {#if copiedKey === 'scramble'}<Check size={13} />{:else}<Copy
                  size={13}
                />{/if}{t('Copy scramble')}
            </button>
            <button
              type="button"
              class={{ 'is-copied': copiedKey === 'result' }}
              onclick={() =>
                previewSolve && copy(single(previewSolve), 'result')}
            >
              {#if copiedKey === 'result'}<Check size={13} />{:else}<Copy
                  size={13}
                />{/if}{t('Copy result')}
            </button>
            <button
              type="button"
              class={{ 'is-copied': copiedKey === 'full' }}
              onclick={() => {
                if (!selected || !previewSolve) return;
                const parts = [single(previewSolve)];
                if (selected.scramble) parts.push(selected.scramble);
                if (comment.trim()) parts.push('// ' + comment.trim());
                void copy(parts.join('   '), 'full');
              }}
            >
              {#if copiedKey === 'full'}<Check size={13} />{:else}<Copy
                  size={13}
                />{/if}{t('Copy full')}
            </button>
            {#if feedback}<span class="detail-feedback" role="status">
                {feedback}
              </span>{/if}
          </div>
        {/if}
      </div>
    {/if}

    {#if reconstruction && reconstruction.solveId === selected.id}
      <section
        class="detail-reconstruction"
        data-testid="detail-reconstruction"
      >
        <div class="detail-reconstruction-head">
          <span><Film size={13} />{t('Solve reconstruction')}</span>
          <small>
            {reconstruction.moves.length}
            {t('moves')}{reconstruction.gyro ? ' · ' + t('with gyro') : ''}
          </small>
          <button
            type="button"
            aria-expanded={replayOpen}
            data-testid="reconstruction-toggle"
            onclick={() => (replayOpen = !replayOpen)}
          >
            {replayOpen ? t('Hide replay') : t('Watch replay')}
          </button>
        </div>
        {#if replayOpen}
          <ReconstructionPlayer
            record={reconstruction}
            scramble={selected.scramble}
            solvedAt={selected.solvedAt}
            displayTime={single(previewSolve)}
            penalty={choice}
            inspectionMs={selected.inspectionMs}
            reduced={store.options.reduced}
            onCopyScramble={selected.scramble
              ? () => selected && copy(selected.scramble, 'scramble')
              : undefined}
          />
        {/if}
      </section>
    {/if}

    {#if selected.sessionId !== store.current?.id}
      <p class="detail-readonly">
        {selected.penalty} · {selected.comment || '—'}
      </p>
      <div class="dialog-footer">
        <button type="button" onclick={() => dialog.close()}>
          {t('Close')}
        </button>
      </div>
    {:else}
      <div class="detail-field">
        <span class="detail-field-label" id="detail-penalty-label">
          {t('Penalty')}
        </span>
        <div
          class="detail-penalty-group"
          role="radiogroup"
          aria-labelledby="detail-penalty-label"
        >
          {#each [['NONE', 'OK'], ['PLUS2', '+2'], ['DNF', 'DNF']] as const as [val, text] (val)}
            <button
              type="button"
              role="radio"
              aria-checked={choice === val}
              data-penalty={val}
              class={['detail-penalty-btn', { 'is-active': choice === val }]}
              onclick={() => (choice = val)}
            >
              {text}
            </button>
          {/each}
        </div>
      </div>
      {#if selected.penaltyReason === 'INSPECTION'}<p class="detail-note">
          {t('Saving overrides the inspection penalty.')}
        </p>{/if}
      <div class="detail-field">
        <div class="detail-comment-head">
          <label for="detail-comment-input">{t('Comment')}</label>
          {#if comment.length > 0}
            <small class="detail-char-count">{comment.length}/2000</small>
          {/if}
        </div>
        <textarea
          id="detail-comment-input"
          rows="2"
          maxlength="2000"
          placeholder={t('Add a note (PLL skip, lockup, cross…)')}
          bind:value={comment}></textarea>
      </div>
      <div class="dialog-footer">
        <button
          type="button"
          class="btn-danger-ghost"
          onclick={() => {
            if (selected) {
              dialog.close();
              void store.save(selected, 'delete').then(focus);
            }
          }}
        >
          <Trash2 size={14} />{t('Delete solve')}
        </button>
        <div class="dialog-footer-right">
          <button type="button" onclick={() => dialog.close()}>
            {t('Close')}
          </button><button
            type="button"
            class="primary"
            disabled={!dirty}
            onclick={() => {
              if (selected) {
                dialog.close();
                void store
                  .save(
                    { ...selected, ...editPenalty(selected, choice), comment },
                    'edit',
                  )
                  .then(focus);
              }
            }}
          >
            {t('Save')}
          </button>
        </div>
      </div>
    {/if}
  {/if}
</dialog>
<dialog
  bind:this={entry}
  class="panel solve-dialog"
  aria-label={t('Manual entry')}
>
  <form
    onsubmit={(e) => {
      e.preventDefault();
      const ms = parseTime(time);
      if (ms === null || !store.current) return;
      entry.close();
      page = 0;
      void store
        .save(
          manual(
            ms,
            choice,
            attach && scramble ? scramble : '',
            comment,
            store.current.id,
          ),
          'create',
          attach ? advance : undefined,
        )
        .then(focus);
    }}
  >
    <h2>{t('Manual entry')}</h2>
    <label>
      {t('Time')}<input
        required
        placeholder={t('12.34 or 1:23.456')}
        bind:value={time}
      />
    </label>
    {#if time && parseTime(time) === null}<p role="alert">
        {t('Invalid time')}
      </p>{/if}
    <label>
      {t('Penalty')}<select bind:value={choice}>
        <option value="NONE">{t('No penalty')}</option><option value="PLUS2">
          +2
        </option><option value="DNF">DNF</option>
      </select>
    </label>
    <label>
      {t('Comment')}<textarea maxlength="2000" bind:value={comment}></textarea>
    </label>
    <label>
      <input type="checkbox" disabled={!scramble} bind:checked={attach} />
      {t('Attach current scramble')}
    </label>
    <div class="review-actions">
      <button type="button" onclick={() => entry.close()}>
        {t('Cancel')}
      </button><button disabled={parseTime(time) === null}>
        {t('Save solve')}
      </button>
    </div>
  </form>
</dialog>
