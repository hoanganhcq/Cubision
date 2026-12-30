<script lang="ts">
  import { t, locale } from '../../ui/i18n.svelte';
  import FilterSelect from '../../ui/FilterSelect.svelte';
  import { spotlight } from '../../ui/spotlight';
  import { Copy, Plus, Timer, Trash2, TriangleAlert, X } from '@lucide/svelte';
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
    feedback = $state('');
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
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      feedback = t('Copied');
    } catch {
      feedback = t('Copy failed');
    }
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
    return () => clearTimeout(hideTimer);
  });
  let choice = $state<Penalty>('NONE');
  export function enter() {
    choice = 'NONE';
    comment = '';
    time = '';
    attach = false;
    entry.showModal();
  }
  export function open(solve: Solve, edit = false, penalty = solve.penalty) {
    selected = solve;
    comment = solve.comment;
    feedback = '';
    choice = penalty;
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
>
  {#if selected}
    <div class="dialog-header">
      <div class="dialog-title-group">
        <h2>{t('Solve details')}</h2>
        <span class="count-badge">
          {store.sessions.find((s) => s.id === selected?.sessionId)?.name}
        </span>
      </div>
      <button
        type="button"
        class="dialog-close"
        aria-label={t('Close')}
        onclick={() => dialog.close()}
      >
        <X size={18} />
      </button>
    </div>

    <div class="detail-hero">
      <strong
        class={[
          'detail-hero-time',
          {
            'is-plus2': selected.penalty === 'PLUS2',
            'is-dnf': selected.penalty === 'DNF',
          },
        ]}
      >
        {single(selected)}
      </strong>
      <div class="detail-pills">
        <span class="detail-pill">3×3×3</span>
        {#if selected.penalty === 'PLUS2'}<span class="detail-pill is-warn">
            +2
          </span>{:else if selected.penalty === 'DNF'}<span
            class="detail-pill is-danger"
          >
            DNF
          </span>{/if}
        {#if selected.interrupted}<span class="detail-pill is-warn">
            <TriangleAlert size={12} />{t('Interrupted')}
          </span>{/if}
      </div>
    </div>

    <div class="detail-meta">
      <div class="detail-meta-item">
        <span>{t('Raw')}</span>
        <b title={selected.durationMs + ' ms'}>
          {formatDuration(selected.durationMs)}
          <small>({Number(selected.durationMs.toFixed(1))} ms)</small>
        </b>
      </div>
      <div class="detail-meta-item">
        <span>Inspection</span>
        <b>
          {selected.inspectionMs === null
            ? t('Off')
            : selected.inspectionMs + ' ms'}
        </b>
      </div>
      <div class="detail-meta-item">
        <span>{t('Source')}</span>
        <b>{selected.source}</b>
      </div>
      <div class="detail-meta-item">
        <span>{t('Date and time')}</span>
        <b>{new Date(selected.solvedAt).toLocaleString(locale.language)}</b>
      </div>
    </div>

    <div class="detail-scramble">
      <p class="algorithm">{selected.scramble || t('No scramble')}</p>
      {#if selected.sessionId === store.current?.id}
        <div class="detail-copy-row">
          <button
            type="button"
            disabled={!selected.scramble}
            onclick={() => selected && copy(selected.scramble)}
          >
            <Copy size={13} />{t('Copy scramble')}
          </button>
          <button
            type="button"
            onclick={() => selected && copy(single(selected))}
          >
            <Copy size={13} />{t('Copy result')}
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
      <label class="detail-field">
        {t('Penalty')}
        <select bind:value={choice}>
          <option value="NONE">{t('No penalty')}</option><option value="PLUS2">
            +2
          </option><option value="DNF">DNF</option>
        </select>
      </label>
      {#if selected.penaltyReason === 'INSPECTION'}<p class="detail-note">
          {t('Saving overrides the inspection penalty.')}
        </p>{/if}
      <label class="detail-field">
        {t('Comment')}<textarea rows="2" maxlength="2000" bind:value={comment}
        ></textarea>
      </label>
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
            {t('Save penalty and comment')}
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
