<script lang="ts">
  import { onMount } from 'svelte';
  import {
    Swords,
    SlidersHorizontal,
    ArrowLeftRight,
    RotateCcw,
    ChevronDown,
    History,
    Shuffle,
    X,
  } from '@lucide/svelte';
  import Button from '../../ui/button/Button.svelte';
  import { t } from '../../ui/i18n.svelte';
  import { CubeSlot } from '../cube/cube-slot.svelte';
  import {
    isWebBluetoothSupported,
    preloadGanBluetooth,
  } from '../../adapters/bluetooth/gan-cube';
  import { ScrambleQueue, type ScrambleView } from '../cube/scramble';
  import BattlePlayer from './BattlePlayer.svelte';

  const reserved = new Set<string>();
  const formats = ['3', '5', '7', 'target', 'endless'] as const;
  type Format = (typeof formats)[number];
  const players = [1, 2].map((id) => ({ id, cube: new CubeSlot(reserved) }));
  let swapped = $state(false);
  let format = $state<Format>('3');
  let target = $state(3);
  let inspection = $state(false);
  let settings: HTMLDialogElement;
  const sides = $derived(swapped ? [...players].reverse() : players);
  const match = $state({
    round: 1,
    scores: [0, 0],
    history: [] as { round: number; times: [string, string] }[],
  });
  let view = $state.raw<ScrambleView>({
    current: null,
    status: 'loading',
    canBack: false,
  });
  const queue = new ScrambleQueue((next) => (view = next));
  function label(value: Format) {
    if (value === 'endless') return t('Endless');
    if (value === 'target') return t('First to') + ' ' + target;
    return t('Best of') + ' ' + value;
  }
  function reset() {
    match.round = 1;
    match.scores = [0, 0];
    match.history = [];
    for (const player of players) player.cube.clearHistory();
    void queue.next();
    settings.close();
  }
  function disconnectAll() {
    for (const player of players) void player.cube.disconnect();
  }
  onMount(() => {
    void queue.next();
    if (isWebBluetoothSupported()) void preloadGanBluetooth().catch(() => {});
    return () => {
      queue.destroy();
      disconnectAll();
    };
  });
</script>

<svelte:window onpagehide={disconnectAll} />
<div class="battle">
  <div class="match-bar">
    <h1><Swords size={21} />{t('Local Battle')} <small>1v1</small></h1>
    <div
      class="scoreboard"
      title={t('Match timer and scoring are not active yet.')}
    >
      <strong style:color={swapped ? 'var(--orange)' : 'var(--blue)'}>
        {match.scores[sides[0]!.id - 1]}
      </strong>
      <div>
        <b>{t('Round')} {match.round}</b><span>
          {label(format)}{inspection ? ' · 15s' : ''}
        </span>
      </div>
      <strong style:color={swapped ? 'var(--blue)' : 'var(--orange)'}>
        {match.scores[sides[1]!.id - 1]}
      </strong>
    </div>
    <div class="tools">
      <Button
        variant="ghost"
        size="icon"
        aria-label={t('New scramble')}
        title={t('New scramble')}
        disabled={view.status === 'loading'}
        onclick={() => void queue.next()}
      >
        <Shuffle />
      </Button>
      <Button
        variant="outline"
        aria-label={t('Match settings')}
        title={t('Match settings')}
        onclick={() => settings.showModal()}
      >
        <SlidersHorizontal /><span>{t('Match settings')}</span>
      </Button>
    </div>
  </div>
  {#if view.status === 'error'}<div role="alert">
      {t('Unable to generate scramble.')}
      <button onclick={() => void queue.next()}>{t('Retry')}</button>
    </div>{/if}
  <div class="arena">
    {#each sides as player (player.id)}
      <BattlePlayer
        {...player}
        scramble={view.current ??
          (view.status === 'loading' ? t('Generating scramble…') : '—')}
      />
    {/each}
  </div>
  <details>
    <summary>
      <History size={17} />{t('Match history')}
      <small>{match.history.length}</small><ChevronDown size={18} />
    </summary>
    {#each match.history as row (row.round)}
      <p>{row.round} · {row.times.join(' / ')}</p>
    {:else}<p>
        {t('No rounds yet')} · {t(
          'Match timer and scoring are not active yet.',
        )}
      </p>{/each}
  </details>
</div>
<dialog bind:this={settings} aria-label={t('Match settings')}>
  <div class="dialog-header">
    <h2>{t('Match settings')}</h2>
    <button
      class="dialog-close"
      aria-label={t('Close')}
      onclick={() => settings.close()}
    >
      <X size={18} />
    </button>
  </div>
  <label>
    {t('Match format')}<select bind:value={format}>
      {#each formats as value (value)}<option {value}>
          {label(value)}
        </option>{/each}
    </select>
  </label>
  {#if format === 'target'}
    <label>
      {t('Target wins')}<input
        type="number"
        min="1"
        step="1"
        value={target}
        onchange={(e) => {
          const n = e.currentTarget.valueAsNumber;
          if (Number.isSafeInteger(n) && n > 0) target = n;
          e.currentTarget.value = String(target);
        }}
      />
    </label>
  {/if}
  <label>
    Inspection 15s<input type="checkbox" bind:checked={inspection} />
  </label>
  <p>{t('Match timer and scoring are not active yet.')}</p>
  <div class="actions">
    <Button
      variant="outline"
      onclick={() => {
        swapped = !swapped;
        settings.close();
      }}
    >
      <ArrowLeftRight />{t('Swap players')}
    </Button>
    <Button variant="ghost" onclick={reset}>
      <RotateCcw />{t('Reset match')}
    </Button>
  </div>
</dialog>

<style>
  .battle {
    --blue: light-dark(#205ec3, #77b6ff);
    max-width: 1800px;
    margin: auto;
    display: flex;
    flex-direction: column;
    min-height: calc(100dvh - 94px);
  }
  .match-bar {
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    padding: clamp(12px, 2.5vh, 32px) 0;
  }
  h1,
  .tools,
  .scoreboard,
  summary,
  .actions,
  label {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  h1 {
    font-weight: 600;
    font-size: 1.1rem;
  }
  h1 :global(svg) {
    color: var(--accent);
  }
  small {
    background: var(--muted);
    color: var(--muted-foreground);
    padding: 2px 8px;
    border-radius: 8px;
    font: 500 12px var(--mono);
  }
  .tools {
    justify-self: end;
    gap: 4px;
  }
  .scoreboard {
    justify-content: center;
    gap: clamp(18px, 2.6vw, 44px);
    text-align: center;
  }
  .scoreboard strong {
    font: 650 clamp(34px, 5.2vh, 58px)/1 var(--mono);
  }
  .scoreboard b,
  .scoreboard span {
    display: block;
  }
  .scoreboard b {
    font-size: 14px;
    letter-spacing: 0.05em;
    text-transform: uppercase;
  }
  .scoreboard span,
  p {
    font-size: 13px;
    color: var(--muted-foreground);
  }
  .arena {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    position: relative;
    flex: 1;
    background: linear-gradient(var(--border), var(--border)) center/1px 100%
      no-repeat;
  }
  details {
    border-top: 1px solid var(--border);
    margin-top: 16px;
  }
  summary {
    cursor: pointer;
    min-height: 48px;
    font-weight: 550;
    font-size: 14px;
  }
  summary :global(svg:last-child) {
    margin-left: auto;
    transition: transform var(--fast);
  }
  details[open] summary :global(svg:last-child) {
    transform: rotate(180deg);
  }
  p {
    text-align: center;
    padding: 12px 0;
  }
  label {
    justify-content: space-between;
    margin-top: 18px;
  }
  select,
  input[type='number'] {
    background: var(--muted);
    border: 1px solid var(--border);
    border-radius: 9px;
    padding: 9px;
    max-width: 55%;
  }
  .actions {
    justify-content: space-between;
    flex-wrap: wrap;
    margin-top: 8px;
  }
  @media (max-width: 1000px) {
    .battle {
      min-height: calc(100dvh - 154px - env(safe-area-inset-bottom));
    }
  }
  @media (max-width: 760px) {
    .tools span,
    h1 small {
      display: none;
    }
    .tools :global(button) {
      padding: 0;
      width: 38px;
    }
    h1 {
      font-size: 0;
      gap: 0;
    }
    .scoreboard {
      gap: 12px;
    }
    .scoreboard span {
      font-size: 11px;
    }
    .scoreboard b {
      font-size: 12px;
    }
    .match-bar {
      padding: 12px 0;
    }
    .tools {
      gap: 0;
    }
    .arena {
      margin-inline: -10px;
    }
  }
  @media (max-width: 480px) {
    h1 {
      display: none;
    }
    .scoreboard {
      grid-column: 2;
    }
    .match-bar {
      position: relative;
    }
    .tools :global(button:first-child) {
      position: absolute;
      left: 0;
    }
  }
  @media (max-height: 680px) {
    .match-bar {
      padding-block: 5px;
    }
    details {
      margin-top: 5px;
    }
    summary {
      min-height: 40px;
    }
  }
  @media (orientation: landscape) and (max-height: 520px) {
    .battle {
      min-height: calc(100dvh - 54px);
    }
    .match-bar {
      padding: 0;
    }
    details {
      margin-top: 0;
    }
  }
</style>
