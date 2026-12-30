<script lang="ts">
  import { t, locale, type Message } from '../../ui/i18n.svelte';
  import FilterSelect from '../../ui/FilterSelect.svelte';
  import CubePreview from '../cube/CubePreview.svelte';
  import { spotlight } from '../../ui/spotlight';
  import {
    Award,
    Bluetooth,
    Calendar,
    Check,
    ChevronLeft,
    ChevronRight,
    Clock,
    Copy,
    Eye,
    FileSpreadsheet,
    Hand,
    Keyboard,
    Mouse,
    Pencil,
    Plus,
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
    sort = $state('new');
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
  let comment = $state(''),
    time = $state(''),
    attach = $state(false),
    feedback = $state(''),
    copiedKey = $state<'scramble' | 'result' | 'full' | ''>('');
  let copyTimer: ReturnType<typeof setTimeout> | undefined;
  let entry: HTMLDialogElement;
  let page = $state(0);
  const filtered = $derived.by(() => {
    if (!full) return solves;
    const q = query.trim().toLowerCase();
    const items = solves.filter(
      (s) =>
        (!filter || s.penalty === filter) &&
        (!source || s.source === source) &&
        (!q || (s.comment + ' ' + s.scramble).toLowerCase().includes(q)),
    );
    if (sort === 'old') items.reverse();
    if (sort === 'fast' || sort === 'slow')
      items.sort(
        (a, b) =>
          ((score(b) ?? Infinity) - (score(a) ?? Infinity)) *
          (sort === 'fast' ? 1 : -1),
      );
    return items;
  });
  const columns: Size[] = [5, 12];
  const offset = $derived(
    Math.min(page, Math.max(0, Math.floor((filtered.length - 1) / 30))) * 30,
  );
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
    !full || (sort === 'new' && !query.trim() && !filter && !source),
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
      <input placeholder={t('Search notes or scramble')} bind:value={query} />
      <FilterSelect
        label={t('Filter penalties')}
        bind:value={filter}
        onchange={() => (page = 0)}
        options={[
          { value: '', label: t('All penalties') },
          ...['NONE', 'PLUS2', 'DNF'].map((value) => ({ value, label: value })),
        ]}
      />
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
      <span>{filtered.length} {t('results')}</span>
    </div>{/if}
  {#if filtered.length > 30}<div class="history-pager">
      <button disabled={!offset} onclick={() => (page = offset / 30 - 1)}>
        {t('Newer')}
      </button><button
        disabled={offset + 30 >= filtered.length}
        onclick={() => (page = offset / 30 + 1)}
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
            .slice(Math.max(0, filtered.length - offset - 30), filtered.length - offset)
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
              {#if full}<td>
                  {new Date(solve.solvedAt).toLocaleString(locale.language)}
                </td><td>{solve.comment}</td>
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
    </div>{/if}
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
  class="panel solve-dialog solve-detail-dialog"
  aria-label={t('Solve details')}
  onkeydown={handleDetailKey}
  onclick={(e) => {
    if (e.target === e.currentTarget) dialog.close();
  }}
  onclose={() => {
    clearCopyTimer();
    selected = undefined;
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
      <div class={['detail-scramble-body', { 'has-net': !!selected.scramble }]}>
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
            onclick={() => previewSolve && copy(single(previewSolve), 'result')}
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
