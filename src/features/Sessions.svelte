<script lang="ts">
  import {
    Archive,
    ArchiveRestore,
    ArrowRight,
    Check,
    Layers,
    Pencil,
    Plus,
    Trash2,
    X,
  } from '@lucide/svelte';
  import { tick } from 'svelte';
  import { t } from '../ui/i18n.svelte';
  import type { Practice } from './practice.svelte';
  import type { Session } from '../data/database';
  let {
    store,
    active,
    focus,
  }: { store: Practice; active: boolean; focus: () => void } = $props();
  let dialog: HTMLDialogElement;
  let input = $state<HTMLInputElement>();
  const available = $derived(store.sessions.filter((s) => !s.archivedAt));
  const archived = $derived(store.sessions.filter((s) => s.archivedAt));
  function switchSession(activeSessionId: string) {
    if (active || activeSessionId === store.current?.id) return;
    if (dialog.open) dialog.close();
    void store
      .change((r) => r.settings.update({ activeSessionId }))
      .then(focus);
  }
  let name = $state('');
  let target = $state<Session>();
  let deleting = $state(false);
  function reset() {
    name = '';
    target = undefined;
    deleting = false;
  }
  function change(
    action: 'rename' | 'archive' | 'restore' | 'delete',
    s: Session,
  ) {
    const value = name;
    dialog.close();
    void store.change((r) => r.sessions.change(s, action, value)).then(focus);
  }
</script>

<div class="select-wrap session-select">
  <select
    aria-label="Session"
    disabled={active}
    value={store.current?.id}
    title={t('Switch session')}
    onchange={(event) => switchSession(event.currentTarget.value)}
  >
    {#each available as s (s.id)}<option value={s.id}>
        {s.name} ({s.count})
      </option>{/each}
  </select>
</div>
<button
  class="manage"
  aria-haspopup="dialog"
  title={t('Manage sessions')}
  disabled={active}
  onclick={() => {
    reset();
    dialog.showModal();
  }}
>
  <Layers size={16} class="manage-icon" aria-hidden="true" />
  <span class="manage-label">{t('Manage sessions')}</span>
</button>

{#snippet sessionRow(s: Session & { count: number }, current: boolean)}
  <li class={['session-row', { current }]}>
    <button
      type="button"
      class="pick"
      disabled={current || !!s.archivedAt || active}
      aria-current={current ? 'true' : undefined}
      aria-label={(current
        ? t('Current session')
        : s.archivedAt
          ? t('Archived')
          : t('Switch session')) +
        ': ' +
        s.name}
      onclick={() => switchSession(s.id)}
    >
      <span class="identity">
        <strong>{s.name}</strong>
        <small>{s.count} {t('solves')}</small>
      </span>
      {#if current}<span class="status">
          <Check size={15} />{t('Current session')}
        </span>
      {:else if !s.archivedAt}<span class="status">
          {t('Switch session')}<ArrowRight size={15} />
        </span>{/if}
    </button>
    <div class="actions">
      <button
        title={t('Rename')}
        aria-label={t('Rename') + ': ' + s.name}
        onclick={async () => {
          target = s;
          name = s.name;
          await tick();
          input?.select();
        }}
      >
        <Pencil size={16} />
      </button>
      <button
        title={s.archivedAt ? t('Restore') : t('Archive')}
        aria-label={(s.archivedAt ? t('Restore') : t('Archive')) +
          ': ' +
          s.name}
        onclick={() => change(s.archivedAt ? 'restore' : 'archive', s)}
      >
        {#if s.archivedAt}<ArchiveRestore size={16} />{:else}<Archive
            size={16}
          />{/if}
      </button>
      <button
        class="danger"
        title={t('Delete')}
        aria-label={t('Delete') + ': ' + s.name}
        onclick={() => {
          target = s;
          deleting = true;
        }}
      >
        <Trash2 size={16} />
      </button>
    </div>
  </li>
{/snippet}
<dialog class="sessions" bind:this={dialog} aria-labelledby="sessions-title">
  <header>
    <h2 id="sessions-title">{t('Manage sessions')}</h2>
    <button aria-label={t('Close')} onclick={() => dialog.close()}>
      <X size={19} />
    </button>
  </header>
  {#if deleting && target}
    <p>
      {t('Delete permanently')} “{target.name}” {t('and')}
      {store.sessions.find((s) => s.id === target?.id)?.count}
      {t('solves including all deleted entries? This cannot be undone.')}
    </p>
    <div class="confirm-actions">
      <button onclick={reset}>{t('Cancel')}</button>
      <button
        class="danger"
        onclick={() => {
          if (target) change('delete', target);
        }}
      >
        {t('Delete permanently')}
      </button>
    </div>
  {:else}
    <div class="session-list">
      <ul>
        {#each available as s (s.id)}{@render sessionRow(
            s,
            s.id === store.current?.id,
          )}{/each}
      </ul>
      {#if archived.length}
        <h3>{t('Archived')}</h3>
        <ul>
          {#each archived as s (s.id)}{@render sessionRow(s, false)}{/each}
        </ul>
      {/if}
    </div>
    <form
      onsubmit={(event) => {
        event.preventDefault();
        const value = name.trim();
        if (!value) return;
        if (target) change('rename', target);
        else {
          dialog.close();
          void store.change((r) => r.sessions.createActive(value)).then(focus);
        }
      }}
    >
      <label for="session-name">
        {target ? t('Rename') + ' · ' + target.name : t('New session name')}
      </label>
      <input
        id="session-name"
        bind:this={input}
        maxlength="80"
        required
        bind:value={name}
      />
      {#if target}<button
          type="button"
          aria-label={t('Cancel')}
          title={t('Cancel')}
          onclick={reset}
        >
          <X size={17} />
        </button>{/if}
      <button class="primary" disabled={!name.trim()}>
        {#if target}<Check size={16} />{t('Save name')}{:else}<Plus
            size={16}
          />{t('Create session')}{/if}
      </button>
    </form>
  {/if}
</dialog>

<style>
  .sessions {
    width: min(550px, 94vw);
    padding: 0;
    overflow-wrap: anywhere;
  }
  .sessions[open] {
    display: flex;
    flex-direction: column;
  }
  header,
  .session-row,
  .pick,
  .actions,
  .status,
  dialog button,
  .confirm-actions {
    display: flex;
    align-items: center;
  }
  header,
  .pick {
    justify-content: space-between;
  }
  header {
    padding: 14px 18px 14px 22px;
    border-bottom: 1px solid var(--border);
  }
  dialog button {
    justify-content: center;
    gap: 6px;
    min-height: 38px;
    min-width: 38px;
    color: var(--muted-foreground);
    font-weight: 550;
    font-size: 14px;
  }
  dialog button:enabled:hover {
    background: var(--muted);
  }
  .session-list {
    overflow: auto;
    padding: 14px;
  }
  .session-row {
    padding: 4px;
    border-radius: 12px;
    gap: 8px;
  }
  .session-row + .session-row {
    margin-top: 4px;
  }
  .current {
    background: var(--wash);
  }
  .pick {
    flex: 1;
    min-width: 0;
    text-align: left;
    padding: 9px 10px;
    gap: 12px;
    color: var(--foreground);
  }
  .pick:enabled:hover {
    background: var(--wash);
  }
  .identity {
    min-width: 0;
    display: grid;
    gap: 2px;
  }
  strong {
    font-size: 15px;
    font-weight: 600;
  }
  small,
  h3,
  label {
    color: var(--muted-foreground);
    font-size: 13px;
  }
  .status {
    color: var(--accent);
    gap: 5px;
    white-space: nowrap;
    font-size: 13px;
  }
  h3 {
    margin: 14px 12px 4px;
  }
  form {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    padding: 16px 22px 22px;
    border-top: 1px solid var(--border);
  }
  label {
    width: 100%;
    font-weight: 550;
  }
  input {
    flex: 1;
    height: 42px;
  }
  .primary {
    background: var(--accent);
    color: var(--background);
    padding: 0 14px;
    height: 42px;
  }
  .primary:enabled:hover {
    background: var(--hover);
    color: var(--background);
  }
  .primary:disabled {
    opacity: 0.55;
  }
  .danger:enabled:hover,
  .confirm-actions .danger {
    color: var(--red);
  }
  p {
    padding: 22px;
  }
  .confirm-actions {
    justify-content: flex-end;
    padding: 0 16px 16px;
    gap: 10px;
  }
  .confirm-actions button {
    padding: 0 12px;
    background: var(--muted);
  }
  @media (max-width: 520px) {
    header,
    form {
      padding: 14px;
    }
    .session-list {
      padding: 8px;
    }
    .session-row {
      gap: 0;
    }
    .pick {
      flex-direction: column;
      align-items: flex-start;
      gap: 4px;
    }
    .actions button {
      width: 40px;
      height: 44px;
    }
    .primary {
      padding: 0 10px;
    }
  }
</style>
