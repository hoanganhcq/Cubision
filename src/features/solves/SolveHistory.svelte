<script lang="ts">
  import { t, locale } from '../../ui/i18n.svelte';
  import { spotlight } from '../../ui/spotlight';
  import { Plus, Timer, Trash2, TriangleAlert } from '@lucide/svelte';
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
  import { score, label, type Detail, type Size } from '../../core/statistics';
  import { display } from '../stats/display';
  let query = $state(''),
    filter = $state(''),
    source = $state(''),
    sort = $state('new');
  let {
    full = false,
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

  function quickPenalty(solve: Solve, p: 'PLUS2' | 'DNF') {
    if (active) return;
    const next = solve.penalty === p ? 'NONE' : p;
    if (solve.penaltyReason === 'INSPECTION') {
      open(solve, false, next);
      return;
    }
    void store.save({ ...solve, ...editPenalty(solve, next) }, 'edit');
  }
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

<aside class="history-panel panel" aria-labelledby="history-title">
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
      <select aria-label={t('Filter penalties')} bind:value={filter}>
        <option value="">
          {t('All penalties')}
        </option>{#each ['NONE', 'PLUS2', 'DNF'] as v (v)}<option>
            {v}
          </option>{/each}
      </select>
      <select aria-label={t('Source')} bind:value={source}>
        <option value="">
          {t('All sources')}
        </option>{#each ['KEYBOARD', 'TOUCH', 'MOUSE', 'MANUAL', 'CSTIMER'] as v (v)}<option>
            {v}
          </option>{/each}
      </select>
      <select aria-label={t('Sort')} bind:value={sort}>
        <option value="new">{t('Newest')}</option><option value="old">
          {t('Oldest')}
        </option><option value="fast">{t('Fastest')}</option><option
          value="slow"
        >
          {t('Slowest')}
        </option>
      </select>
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
    <div class="history-table-wrap">
      <table {@attach spotlight}>
        <thead>
          <tr>
            <th>#</th><th>{t('Time')}</th><th>Ao5</th><th>
              Ao12
            </th>{#if full}<th>{t('Date and time')}</th><th>
                {t('Comment')}
              </th>{/if}<th class="row-actions-head" aria-hidden="true"></th>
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
              }}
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
                    >
                      {display(series.values[index])}
                    </button>{/if}
                </td>
              {/each}
              {#if full}<td>
                  {new Date(solve.solvedAt).toLocaleString(locale.language)}
                </td><td>{solve.comment}</td>{/if}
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
                </td>{/if}
            </tr>{/each}
        </tbody>
      </table>
      {#if !solves.length}<div class="empty-history">
          <Timer size={32} strokeWidth={1.4} />
          <p>{t('No solves yet')}</p>
        </div>{/if}
    </div>{/if}
</aside>
<dialog
  bind:this={dialog}
  class="panel solve-dialog"
  aria-label={t('Solve details')}
>
  {#if selected}
    <h2>
      {t('Solve details')} · {store.sessions.find(
        (s) => s.id === selected?.sessionId,
      )?.name}
    </h2>
    <strong>{single(selected)} · 3×3×3</strong>
    <p>
      {t('Raw')}: {formatDuration(selected.durationMs)} ({selected.durationMs} ms)
    </p>
    <p>
      Inspection: {selected.inspectionMs === null
        ? t('Off')
        : selected.inspectionMs + ' ms'} · {selected.source}
    </p>
    <p>
      {new Date(selected.solvedAt).toLocaleString(locale.language)}
      {selected.interrupted ? '· ' + t('Interrupted') : ''}
    </p>
    <p class="algorithm">{selected.scramble || t('No scramble')}</p>
    {#if selected.sessionId !== store.current?.id}<p>
        {selected.penalty} · {selected.comment}
      </p>
      <button onclick={() => dialog.close()}>{t('Close')}</button>{:else}
      <button
        disabled={!selected.scramble}
        onclick={() => selected && copy(selected.scramble)}
      >
        {t('Copy scramble')}
      </button>
      <button onclick={() => selected && copy(single(selected))}>
        {t('Copy result')}
      </button>
      <p role="status">{feedback}</p>
      <label>
        {t('Comment')}<textarea maxlength="2000" bind:value={comment}
        ></textarea>
      </label>
      <button
        onclick={() => {
          if (selected) {
            dialog.close();
            void store.save(selected, 'delete').then(focus);
          }
        }}
      >
        {t('Delete solve')}
      </button>
      <label>
        {t('Penalty')}
        <select bind:value={choice}>
          <option value="NONE">{t('No penalty')}</option><option value="PLUS2">
            +2
          </option><option value="DNF">DNF</option>
        </select>
      </label>
      {#if selected.penaltyReason === 'INSPECTION'}<p>
          {t('Saving overrides the inspection penalty.')}
        </p>{/if}
      <div class="review-actions">
        <button onclick={() => dialog.close()}>{t('Close')}</button><button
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
      </div>{/if}{/if}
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
