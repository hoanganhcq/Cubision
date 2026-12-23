<script lang="ts">
  import { onMount } from 'svelte';
  import {
    Download,
    Upload,
    HardDrive,
    FileJson,
    FileSpreadsheet,
  } from '@lucide/svelte';
  import { t, locale, type Message } from './i18n.svelte';
  import {
    offline,
    installApp,
    lastExport,
    markExport,
  } from './offline.svelte';
  import type { Practice } from '../features/practice.svelte';
  import type { Preferences } from '../data/database';
  import type { Job, Reply } from '../data/backup/jobs';
  import type { Choice } from '../data/backup/cstimer';
  import type { Mode } from '../data/backup/import';

  let {
    store,
    working = $bindable(),
    days = $bindable(),
    syncDraft,
    startExport,
  }: {
    store: Practice;
    working: boolean;
    days: Preferences['reminderDays'];
    syncDraft: () => void;
    startExport: boolean;
  } = $props();
  const tabs = ['Overview', 'Export', 'Import'] as const;
  let tab = $state<(typeof tabs)[number]>('Overview');
  let format = $state<'json' | 'csv'>('json'),
    scope = $state('all'),
    archived = $state(true),
    settings = $state(true),
    ids = $state<string[]>([]);
  let mode = $state<Mode>('merge'),
    applySettings = $state(false),
    replace = $state(false);
  let report = $state.raw<Extract<Reply, { kind: 'preview' }>>();
  let choices = $state<(Choice & { selected: boolean; confirmed: boolean })[]>(
    [],
  );
  let success = $state.raw<Extract<Reply, { kind: 'done' }>>();
  let error = $state(''),
    message = $state(''),
    estimate = $state(''),
    persisted = $state<boolean>();
  let latest = $state([lastExport('json'), lastExport('csv')].sort().at(-1));
  let worker: Worker | undefined;
  let container: HTMLDivElement;
  const total = $derived(store.sessions.reduce((n, s) => n + s.count, 0));
  const selected = $derived(choices.filter((s) => s.selected));
  const available = $derived(
    store.sessions.filter((s) => archived || !s.archivedAt),
  );
  const date = (v: string) => new Date(v).toLocaleString(locale.language);
  const errors: Record<string, Message> = {
    json: 'Invalid JSON or unsafe key',
    format: 'Unsupported format',
    version: 'Unsupported backup version',
    schema: 'Invalid field',
    records: 'Invalid field',
    timestamp: 'Invalid or missing timestamp',
    counts: 'Counts do not match',
    size: 'Limit: 128 MiB, 1,000 sessions, 100,000 solves',
    selection: 'Choose an active session or omit settings',
    stale: 'Data changed. Preview again.',
    quota: 'Device storage is full.',
  };
  function explain(reason: string) {
    const [code, path, count, valid] = reason.split(':');
    return [
      t(errors[code ?? ''] ?? 'Operation failed. No import committed.'),
      errors[code ?? ''] ? path : '',
      count ? t('Invalid') + ': ' + count : '',
      valid ? t('Valid') + ': ' + valid : '',
    ]
      .filter(Boolean)
      .join(' · ');
  }
  onMount(() => {
    if (startExport) tab = 'Export';
    const storage = navigator.storage;
    if (storage?.estimate)
      void storage
        .estimate()
        .then(({ usage, quota }) => {
          if (usage != null && quota)
            estimate =
              (usage / 1048576).toFixed(1) +
              ' / ' +
              Math.round(quota / 1048576) +
              ' MiB';
        })
        .catch(() => {});
    if (storage?.persisted)
      void storage
        .persisted()
        .then((v) => (persisted = v))
        .catch(() => {});
    function protect(e: BeforeUnloadEvent) {
      if (working) e.preventDefault();
    }
    window.addEventListener('beforeunload', protect);
    return () => {
      worker?.terminate();
      window.removeEventListener('beforeunload', protect);
    };
  });
  function clear() {
    error = message = '';
    report = undefined;
    success = undefined;
    choices = [];
    mode = 'merge';
    applySettings = replace = false;
    worker?.terminate();
    worker = undefined;
  }
  async function receive(result: Reply) {
    try {
      switch (result.kind) {
        case 'file': {
          const url = URL.createObjectURL(result.blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = result.filename;
          link.click();
          setTimeout(() => URL.revokeObjectURL(url), 60000);
          markExport(result.format, result.date);
          if (result.full) markExport('full', result.date);
          latest = result.date;
          message = t('File created. Check your downloads.');
          break;
        }
        case 'catalog':
          choices = result.choices.map((c) => ({
            ...c,
            selected: c.support === 'yes',
            confirmed: false,
          }));
          break;
        case 'preview':
          report = result;
          break;
        case 'done': {
          success = result;
          report = undefined;
          choices = [];
          await store.run(() => store.load());
          if (store.error) error = t('Reload to see imported data');
          else if (mode === 'replace' || applySettings) syncDraft();
          break;
        }
        case 'error':
          error = explain(result.reason);
          break;
      }
    } catch {
      error = t('Could not read or save data.');
    } finally {
      working = false;
      container.parentElement?.scrollTo(0, 0);
    }
  }
  function send(job: Job) {
    if (working) return;
    error = message = '';
    working = true;
    try {
      worker ??= new Worker(
        new URL('../data/backup/backup.worker.ts', import.meta.url),
        { type: 'module' },
      );
      worker.onmessage = (e: MessageEvent<Reply>) => void receive(e.data);
      worker.onerror = () => {
        clear();
        working = false;
        error = t('Could not read or save data.');
      };
      worker.postMessage({ name: store.databaseName, job });
    } catch {
      working = false;
      error = t('Could not read or save data.');
    }
  }
  function download(all = false) {
    const selection = all
      ? { archived: true, settings: true }
      : {
          archived: scope === 'current' || archived,
          settings: format === 'json' && settings,
          ...(scope === 'all'
            ? {}
            : {
                ids:
                  scope === 'current'
                    ? [store.current!.id]
                    : available
                        .filter((s) => ids.includes(s.id))
                        .map((s) => s.id),
              }),
        };
    send({ action: 'export', format: all ? 'json' : format, selection });
  }
</script>

<div class="data-panel" bind:this={container}>
  <div class="sections">
    {#each tabs as name (name)}
      <button
        disabled={working}
        aria-pressed={tab === name}
        onclick={() => {
          clear();
          tab = name;
        }}
      >
        {#if name === 'Overview'}<HardDrive
            size={15}
          />{:else if name === 'Export'}<Download size={15} />{:else}<Upload
            size={15}
          />{/if}
        {t(name)}
      </button>
    {/each}
  </div>
  {#if working}<p role="status">{t('Working…')}</p>
    <progress></progress>{/if}
  {#if error}<p role="alert">{error}</p>{/if}
  {#if message}<p role="status">{message}</p>{/if}
  <fieldset disabled={working}>
    {#if tab === 'Overview'}
      <div class="totals">
        <span>{t('Sessions')}<b>{store.sessions.length}</b></span>
        <span>{t('Solves')}<b>{total}</b></span>
        <span>
          {t('Archived')}<b>
            {store.sessions.filter((s) => s.archivedAt).length}
          </b>
        </span>
      </div>
      <label>
        {t('Backup reminder')}<select bind:value={days}>
          <option value={0}>{t('Off')}</option>{#each [7, 30] as n (n)}<option
              value={n}
            >
              {n}
              {t('days')}
            </option>{/each}
        </select>
      </label>
      <p>{t('Last export created')}: {latest ? date(latest) : t('Never')}</p>
      <h3>{t('Storage')}</h3>
      {#if estimate}<p>{t('Estimated usage / quota')}: {estimate}</p>{/if}
      {#if persisted !== undefined}<p>
          {t('Persistent storage')}: {t(persisted ? 'Granted' : 'Not granted')}
        </p>{/if}
      {#if !persisted && typeof navigator.storage?.persist === 'function'}<button
          onclick={async () => {
            persisted = await navigator.storage.persist().catch(() => false);
          }}
        >
          {t('Request persistence')}
        </button>{/if}
      <p>{t('Storage may still be cleared. Keep a backup file.')}</p>
      <h3>Cubision · {offline.online ? t('Online') : t('Offline')}</h3>
      {#if offline.enabled}<p>
          {offline.ready
            ? t('Offline ready')
            : offline.failed
              ? t('Offline cache unavailable')
              : t('Preparing offline access')}
        </p>{/if}
      {#if offline.updateError}<p role="alert">{t('Update failed')}</p>{/if}
      {#if offline.waiting}<button
          onclick={() => {
            offline.later = false;
            container.closest('dialog')?.close();
          }}
        >
          {t('Update available')}
        </button>{/if}
      {#if offline.standalone || offline.installed}<p>
          {offline.standalone ? t('Standalone mode') : t('Installed')}
        </p>
      {:else if offline.install}<button onclick={installApp}>
          {t('Install Cubision')}
        </button>
      {:else}<p>
          {t(
            'If supported, choose Install or Add to Home Screen in your browser menu.',
          )}
        </p>{/if}
    {:else if tab === 'Export'}
      <div class="sections">
        <button
          aria-pressed={format === 'json'}
          onclick={() => (format = 'json')}
        >
          <FileJson size={17} /> Cubision JSON
        </button>
        <button
          aria-pressed={format === 'csv'}
          onclick={() => (format = 'csv')}
        >
          <FileSpreadsheet size={17} /> CSV
        </button>
      </div>
      <label>
        {t('Scope')}<select bind:value={scope}>
          <option value="all">{t('All sessions')}</option><option
            value="current"
          >
            {t('Current session')}
          </option><option value="selected">{t('Selected sessions')}</option>
        </select>
      </label>
      {#if scope !== 'current'}<label>
          {t('Include archived sessions')}<input
            type="checkbox"
            bind:checked={archived}
          />
        </label>{/if}
      {#if scope === 'selected'}<div class="list">
          {#each available as s (s.id)}<label>
              {s.name} · {s.count}
              {s.archivedAt ? t('Archived') : ''}<input
                type="checkbox"
                value={s.id}
                bind:group={ids}
              />
            </label>{/each}
        </div>{/if}
      {#if format === 'json'}<label>
          {t('Include settings')}<input
            type="checkbox"
            bind:checked={settings}
          />
        </label>{/if}
      <p>
        {t('JSON includes deleted records. CSV only includes visible solves.')}
      </p>
      <button
        class="primary"
        disabled={scope === 'selected' &&
          !available.some((s) => ids.includes(s.id))}
        onclick={() => download()}
      >
        <Download size={15} />{t('Create file')}
      </button>
    {:else if success}
      <h3 role="status">{t('Import complete')}</h3>
      <p>
        {t('Sessions')}: {success.sessions} · {t('Solves')}: {success.solves} · {t(
          'Skipped',
        )}: {success.skipped}
      </p>
      <button onclick={clear}>{t('Choose another file')}</button>
    {:else if report}
      <h3>
        {t('Preview')} · {report.cs
          ? 'csTimer'
          : 'Cubision v' + report.summary.version + ' · ' + report.summary.app}
      </h3>
      <p>
        {t('Exported')}: {report.cs
          ? t('Not provided')
          : date(report.summary.date)}
      </p>
      <div class="totals">
        <span>{t('Sessions')}<b>{report.summary.sessions}</b></span><span>
          {t('Solves')}<b>{report.summary.solves}</b>
        </span><span>{t('Archived')}<b>{report.summary.archived}</b></span>
        <span>
          {t('Valid')}<b>{report.summary.sessions + report.summary.solves}</b>
        </span><span>
          {t('Duplicates')}<b>{report.summary.duplicates}</b>
        </span><span>{t('Conflicts')}<b>{report.summary.conflicts}</b></span>
      </div>
      <p>{t('Invalid')}: 0</p>
      {#if report.summary.conflicts}<details>
          <summary>
            {t('Conflicts')} · {report.summary.conflicts}
          </summary>{#each report.summary.examples as row, i (i)}<p>
              {row}
            </p>{/each}
        </details>{/if}
      <label>
        {t('Method')}<select
          bind:value={mode}
          onchange={() => {
            replace = false;
            applySettings = false;
          }}
        >
          <option value="merge">{t('Merge · keep local')}</option><option
            value="clone"
          >
            {t('Copy as new sessions')}
          </option>{#if report.summary.replaceable}<option value="replace">
              {t('Replace all')}
            </option>{/if}
        </select>
      </label>
      {#if mode === 'merge'}
        <p>
          {t('New')}: {report.summary.addedSessions}
          {t('Sessions')} · {report.summary.addedSolves}
          {t('solves')}. {t(
            'Local versions win. New solves join existing sessions with matching IDs.',
          )}
        </p>
        {#if report.summary.hasSettings}<label>
            {t('Import settings')}<input
              type="checkbox"
              bind:checked={applySettings}
            />
          </label>{/if}
      {:else if mode === 'clone'}<p class="warning">
          {t('New IDs will be assigned. Repeating this creates extra copies.')}
        </p>
      {:else}
        <p class="warning">
          {t('All local data and settings will be replaced.')}
          {t('Sessions')}: {report.summary.oldSessions} · {t('Solves')}: {report
            .summary.oldSolves}
        </p>
        <button onclick={() => download(true)}>
          {t('Download current backup')}
        </button>
        <label>
          {t('I agree to replace all local data')}<input
            type="checkbox"
            bind:checked={replace}
          />
        </label>
      {/if}
      <div class="actions">
        <button onclick={clear}>{t('Cancel')}</button>
        <button
          class="primary"
          disabled={mode === 'replace' && !replace}
          onclick={() =>
            send({
              action: 'commit',
              decision: {
                mode,
                applySettings,
                confirmed: mode !== 'replace' || replace,
              },
            })}
        >
          {t('Confirm import')}
        </button>
      </div>
    {:else if choices.length}
      <h3>csTimer</h3>
      <p>{t('Check event and names. Only 3×3 is supported.')}</p>
      {#each choices as c (c.key)}
        <div class="mapping">
          <label>
            {c.key} · {c.event || t('Unknown event')} · {c.count}
            {t('solves')}<input
              type="checkbox"
              disabled={c.support === 'no'}
              bind:checked={c.selected}
            />
          </label>
          <input
            aria-label={t('Session name') + ' ' + c.key}
            disabled={!c.selected}
            maxlength="80"
            bind:value={c.name}
          />
          {#if c.support === 'no'}<p>
              {t('Unsupported puzzle')}
            </p>{:else if c.support === 'unknown' && c.selected}<label>
              {t('Confirm 3×3')}<input
                type="checkbox"
                bind:checked={c.confirmed}
              />
            </label>{/if}
        </div>
      {/each}
      <div class="actions">
        <button onclick={clear}>{t('Cancel')}</button>
        <button
          class="primary"
          disabled={!selected.length ||
            selected.some(
              (c) =>
                !c.name.trim() || (c.support === 'unknown' && !c.confirmed),
            )}
          onclick={() =>
            send({
              action: 'map',
              selection: selected.map(({ key, name, confirmed }) => ({
                key,
                name,
                confirmed,
              })),
            })}
        >
          {t('Preview')}
        </button>
      </div>
    {:else}
      <p>{t('Cubision backup or csTimer JSON · up to 128 MiB')}</p>
      <label class="picker">
        <Upload size={24} />{t('Choose file')}<input
          type="file"
          accept=".json,.txt,application/json,text/plain"
          onchange={(e) => {
            const f = e.currentTarget.files?.[0];
            e.currentTarget.value = '';
            if (f) send({ action: 'open', file: f });
          }}
        />
      </label>
    {/if}
  </fieldset>
</div>

<style>
  .data-panel {
    font-size: 14px;
    overflow-wrap: anywhere;
  }
  fieldset {
    min-width: 0;
  }
  .sections,
  .actions,
  button,
  label {
    display: flex;
    align-items: center;
    gap: 7px;
  }
  .sections,
  .actions {
    flex-wrap: wrap;
    margin: 4px 0 14px;
  }
  .actions {
    margin-top: 16px;
    justify-content: flex-end;
  }
  .sections button {
    flex: 1;
    justify-content: center;
    white-space: nowrap;
  }
  .data-panel button {
    padding: 9px 11px;
    min-height: 38px;
  }
  button[aria-pressed='true'] {
    color: var(--accent);
    background: var(--wash);
  }
  label {
    justify-content: space-between;
    min-height: 46px;
    margin: 5px 0;
  }
  select {
    max-width: 68%;
  }
  button:disabled {
    opacity: 0.5;
  }
  .totals {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 10px;
    background: var(--muted);
    padding: 13px;
    border-radius: 12px;
    font-size: 13px;
    color: var(--muted-foreground);
  }
  b {
    display: block;
    color: var(--foreground);
    font-size: 19px;
  }
  p {
    color: var(--muted-foreground);
    margin: 10px 0;
    line-height: 1.55;
  }
  p[role='alert'],
  .warning {
    color: var(--red);
  }
  h3 {
    margin: 16px 0 8px;
  }
  .picker {
    position: relative;
    display: grid;
    justify-items: center;
    justify-content: center;
    padding: 22px 12px;
    border: 1px dashed var(--accent);
    border-radius: 12px;
    color: var(--accent);
    cursor: pointer;
  }
  .picker:focus-within {
    outline: 2px solid var(--accent);
  }
  .picker input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
    cursor: pointer;
  }

  .mapping input:not([type='checkbox']) {
    width: 100%;
  }
  .mapping {
    padding-bottom: 8px;
    border-bottom: 1px solid var(--border);
  }
  summary {
    color: var(--accent);
    cursor: pointer;
  }
  progress {
    width: 100%;
    accent-color: var(--accent);
  }
  @media (max-width: 520px) {
    .sections button {
      font-size: 13px;
      padding: 8px 6px;
    }
    .sections :global(svg) {
      display: none;
    }
    .totals {
      padding: 10px;
      gap: 6px;
    }
  }
</style>
