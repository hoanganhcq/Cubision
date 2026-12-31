<script lang="ts">
  import {
    Bluetooth,
    Battery,
    Pencil,
    Unplug,
    Compass,
    RefreshCw,
    Hand,
  } from '@lucide/svelte';
  import { tick, untrack } from 'svelte';
  import { t } from '../../ui/i18n.svelte';
  import Button from '../../ui/button/Button.svelte';
  import CubeOrbit from '../cube/CubeOrbit.svelte';
  import SmartScrambleTokens from '../cube/SmartScrambleTokens.svelte';
  import type { CubeSlot } from '../cube/cube-slot.svelte';
  import { normalizeMacAddress } from '../../adapters/bluetooth/gan-cube';
  import { dnf, type Lane } from '../../core/timer/battle';
  import { formatDuration } from '../../core/timer/format-duration';
  import { inspectionCue } from '../../core/timer/battle';
  import type { SmartScrambleSnapshot } from '../../core/cube/smart-cube';
  import {
    detectScrambleCue,
    scrambleProgress,
    type ScrambleCue,
  } from '../../core/cube/scramble-feedback';

  let {
    id,
    keyboard,
    keyLabel,
    locked,
    changeMode,
    onpointer,
    armed,
    confirmed,
    manualInspection,
    name = $bindable(''),
    winner,
    cube,
    loading,
    lane,
    inspecting,
    now,
    onScrambleCue,
  }: {
    lane: Lane | undefined;
    inspecting: boolean;
    now: number;
    id: number;
    keyboard: boolean;
    keyLabel: string;
    locked: boolean;
    changeMode: (value: boolean) => void;
    onpointer: (event: PointerEvent) => void;
    armed: boolean;
    confirmed: boolean;
    manualInspection: boolean;
    name: string;
    winner: boolean;
    cube: CubeSlot;
    loading: boolean;
    onScrambleCue?: (cue: ScrambleCue, ratio: number) => void;
  } = $props();
  const elapsed = $derived(
    lane && lane.startMs !== null
      ? Math.max(0, (lane.stopMs ?? now) - lane.startMs)
      : 0,
  );
  const progress = $derived(cube.progress);
  const online = $derived(!keyboard && cube.status === 'Connected');
  const connecting = $derived(
    !keyboard && cube.status !== 'Connected' && cube.status !== 'Disconnected',
  );
  const batteryTone = $derived(
    cube.battery === null
      ? ''
      : cube.battery > 50
        ? 'is-high'
        : cube.battery > 20
          ? 'is-mid'
          : 'is-low',
  );
  const tracking = $derived(online && !cube.syncing && !cube.error && !loading);

  let wrongSeq = $state(0);
  let readySeq = $state(0);
  let prevProgress: SmartScrambleSnapshot | null = null;
  const progressInfo = $derived(scrambleProgress(tracking ? progress : null));
  const hasWrong = $derived(
    tracking &&
      !!progress &&
      progress.correctionMoves.length > 0 &&
      progress.correctionMoves.length <= 12,
  );
  const overLimit = $derived(
    tracking &&
      !!progress &&
      (progress.phase === 'UNSOLVED' || progress.correctionMoves.length > 12),
  );
  const smartPhase = $derived(
    !tracking || !progress || !progress.moves.length
      ? undefined
      : overLimit || hasWrong
        ? 'wrong'
        : progress.phase === 'SCRAMBLING' && progress.halfTurnPending
          ? 'half'
          : progress.phase.toLowerCase(),
  );
  $effect(() => {
    if (!tracking || lane) {
      prevProgress = null;
      return;
    }
    const next = progress;
    const cue = detectScrambleCue(prevProgress, next);
    prevProgress = next;
    if (!cue) return;
    if (cue === 'wrong') wrongSeq += 1;
    if (cue === 'ready') readySeq += 1;
    untrack(() => {
      onScrambleCue?.(cue, scrambleProgress(next).ratio);
    });
  });

  let editing = $state(false);
  let gyroRevision = $state(0);
  let field = $state<HTMLInputElement>();
  let mac = $state('');
  let prompt: HTMLDialogElement;
  const displayName = $derived(name || t('Player') + ' ' + id);
  $effect(() => {
    if (cube.macPrompt) {
      mac = cube.macPrompt.savedMac ?? '';
      prompt.showModal();
    } else prompt.close();
  });
</script>

<section
  class={['side', { orange: id === 2, active: !!lane, touchpad: keyboard }]}
  style:background={winner
    ? 'linear-gradient(180deg,color-mix(in srgb,var(--tone) 13%,transparent),transparent)'
    : undefined}
  aria-label={displayName}
  onpointerdown={onpointer}
  onpointerup={onpointer}
  onpointercancel={onpointer}
  oncontextmenu={(e) => {
    if (keyboard) e.preventDefault();
  }}
>
  <div class="identity">
    {#if editing}
      <input
        class="name"
        bind:this={field}
        aria-label={t('Edit name')}
        maxlength="28"
        value={name}
        placeholder={displayName}
        onkeydown={(e) => {
          if (e.isComposing) return;
          if (e.key === 'Escape') editing = false;
          else if (e.key === 'Enter') e.currentTarget.blur();
        }}
        onblur={(event) => {
          if (editing) name = event.currentTarget.value.trim();
          editing = false;
        }}
      />
    {:else}
      <button
        class="name"
        title={t('Edit name')}
        onclick={async () => {
          editing = true;
          await tick();
          field?.select();
        }}
      >
        <span>{winner ? '★ ' : ''}{displayName}</span><Pencil size={14} />
      </button>
    {/if}

    <select
      aria-label={displayName + ' · ' + t('Keyboard')}
      disabled={locked ||
        (!keyboard &&
          cube.status !== 'Connected' &&
          cube.status !== 'Disconnected')}
      value={keyboard ? 'key' : 'smart'}
      onchange={(e) => {
        changeMode(e.currentTarget.value === 'key');
        e.currentTarget.blur();
      }}
    >
      <option value="smart">{t('Smart Cube')}</option><option value="key">
        {t('Keyboard / Touch')}
      </option>
    </select>
    {#if keyboard}<kbd title={t('Hold key or touch this side')}>
        {keyLabel}<Hand size={12} class="touch-hint" />
      </kbd>{:else}
      <div
        class={[
          'connection',
          {
            'is-connected': online,
            'is-connecting': connecting,
            'is-disconnected': !online && !connecting,
            'is-error': !!cube.error,
          },
        ]}
        title={cube.name || t(cube.status)}
      >
        <span class="conn-dot" aria-hidden="true"></span>
        <Bluetooth size={14} class="conn-bt" />
        <span class="conn-name">
          {online ? cube.name : t(cube.status)}
        </span>
        <span class={['conn-battery', batteryTone]}>
          <Battery size={15} />{cube.battery === null
            ? '—'
            : cube.battery + '%'}
        </span>
        {#if online}<button
            class="conn-disconnect"
            aria-label={t('Disconnect')}
            title={t('Disconnect')}
            onclick={() => void cube.disconnect()}
          >
            <Unplug size={15} />
          </button>{/if}
      </div>
    {/if}
  </div>
  <div
    class={['shared', { 'is-tracking': tracking && !!progress?.moves.length }]}
    data-testid="battle-scramble"
    data-smart-phase={smartPhase}
    data-smart-shake={wrongSeq ? (wrongSeq % 2 ? 'a' : 'b') : undefined}
    data-smart-ready-flash={readySeq ? (readySeq % 2 ? 'a' : 'b') : undefined}
    onanimationend={(e) => {
      if (e.animationName.startsWith('scramble-shake')) wrongSeq = 0;
      if (e.animationName.startsWith('scramble-ready')) readySeq = 0;
    }}
  >
    <div>
      {#if loading}{t(
          'Generating scramble…',
        )}{:else if progress?.moves.length}<SmartScrambleTokens
          snapshot={progress}
          {tracking}
          variant="battle"
          dimmed={hasWrong}
        />{:else}—{/if}
    </div>
    {#if tracking && progress?.moves.length}
      <div class="battle-progress-bar" aria-hidden="true">
        <span
          class="battle-progress-fill"
          style:transform={`scaleX(${progressInfo.ratio})`}
        ></span>
      </div>
    {/if}
  </div>
  <p role="status" class={{ ready: cube.ready }}>
    {#if lane}
      {#if lane.dnf}{lane.early ? t('Early start') + ' · ' : ''}DNF
      {:else}{lane.stopMs !== null
          ? t('Finished')
          : lane.startMs !== null
            ? t('Solving')
            : inspecting && lane.readyMs !== null
              ? inspectionCue(Math.max(0, now - lane.readyMs))
              : t('Ready')}
        {lane.plus ? '+2' : ''}
        <button
          class="manual"
          onclick={() => lane && dnf(lane, performance.now())}
          hidden={lane.stopMs !== null}
        >
          DNF
        </button>{/if}
    {:else if keyboard}{confirmed || armed
        ? t('Ready')
        : manualInspection
          ? t('Press for inspection')
          : t('Hold 300 ms')}{:else if cube.syncing}{t(
        'Waiting for cube state…',
      )}
    {:else if tracking && progress}
      {#if cube.ready}{t('Ready')}
      {:else if progress.phase === 'UNSOLVED' || progress.correctionMoves.length > 12}
        {t('Solve cube again to continue')}
      {:else if progress.correctionMoves.length}
        <strong class="battle-undo-row">
          <span>{t('Wrong turn · Undo')}</span>
          {#each progress.correctionMoves as move, i (i)}{i > 0 ? ' ' : ''}<span
              class={['undo-chip', { 'is-first': i === 0 }]}
            >
              {move}
            </span>{/each}
        </strong>
      {:else if progress.moves.length}
        <span class="battle-step-count">
          {scrambleProgress(progress).completed} / {progress.moves.length}
        </span>
        {#if progress.halfTurnPending || progress.aheadMoves.some((m) => m.half)}
          <span class="battle-half-pill">· {t('Half turn')} ½</span>{/if}
      {/if}
    {/if}
  </p>
  <div class="model">
    <div class={['orbit-host', { dim: !online && !keyboard }]}>
      <CubeOrbit
        stage
        live={online}
        gyroResetRevision={gyroRevision}
        scramble={keyboard ? (progress?.scramble ?? '') : ''}
        subscribeLiveCube={cube.subscribeLiveCube}
        subscribeGyro={cube.subscribeGyro}
        onResetGyro={cube.resetGyro}
      />
    </div>
    {#if keyboard}{:else if !online}
      <Button
        class="connect"
        disabled={cube.status !== 'Disconnected'}
        onclick={() => void cube.connect()}
      >
        <Bluetooth />{cube.status === 'Disconnected'
          ? t('Connect')
          : t('Connecting…')}
      </Button>
    {:else}
      <div class="controls">
        <Button
          variant="ghost"
          size="icon"
          aria-label={t('Reset gyro')}
          title={t('Reset gyro')}
          onclick={() => {
            gyroRevision++;
            cube.resetGyro();
          }}
        >
          <Compass />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t('Resync Cube State')}
          title={t('Resync Cube State')}
          disabled={!!lane}
          onclick={() => cube.resync()}
        >
          <RefreshCw />
        </Button>
      </div>
    {/if}
  </div>
  {#if !keyboard && cube.error}<p role="alert">{t(cube.error)}</p>{/if}
  <div
    class="clock"
    style:color={armed || confirmed ? 'var(--green)' : undefined}
  >
    {lane?.dnf
      ? 'DNF'
      : formatDuration(
          elapsed + (lane?.plus && lane.stopMs !== null ? 2000 : 0),
        )}
  </div>
  {#if keyboard}
    {#if lane && lane.stopMs === null}<small>
        {lane.startMs !== null
          ? t('Press to stop')
          : inspecting
            ? t('Hold 300 ms')
            : t('Ready')}
      </small>{/if}
  {:else}<div class="metrics">
      <span>{t('Moves')} <b>{lane?.moves ?? 0}</b></span><span>
        TPS <b>
          {lane && elapsed ? ((lane.moves * 1000) / elapsed).toFixed(2) : '—'}
        </b>
      </span>
    </div>
  {/if}
</section>
<dialog
  bind:this={prompt}
  oncancel={() => cube.answerMac(null)}
  aria-label={t('Enter cube MAC address')}
>
  <form
    onsubmit={(e) => {
      e.preventDefault();
      if (normalizeMacAddress(mac)) cube.answerMac(mac);
    }}
  >
    <h2>{displayName} · {cube.macPrompt?.name}</h2>
    <label>
      {t('Enter cube MAC address')}<input
        class="mt-3 block w-full rounded-lg border border-border bg-muted p-3"
        placeholder="AA:BB:CC:DD:EE:FF"
        bind:value={mac}
      />
    </label>
    <div class="mt-4 flex justify-end gap-2">
      <Button variant="ghost" onclick={() => cube.answerMac(null)}>
        {t('Cancel')}
      </Button><Button type="submit" disabled={!normalizeMacAddress(mac)}>
        {t('Connect')}
      </Button>
    </div>
  </form>
</dialog>

<style>
  select,
  kbd {
    font-size: 12px;
    background: var(--surface);
    border: 1px solid var(--border);
    padding: 4px 7px;
    border-radius: 7px;
    max-width: 100%;
  }
  kbd {
    color: var(--tone);
    font-weight: 700;
  }

  /* Keyboard/touch mode: the whole half is a hold-to-start pad. */
  .touchpad {
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    -webkit-tap-highlight-color: transparent;
  }
  .touchpad .orbit-host {
    pointer-events: none;
  }
  kbd {
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }
  kbd :global(.touch-hint) {
    display: none;
  }
  @media (pointer: coarse) {
    kbd :global(.touch-hint) {
      display: block;
    }
  }
  .active .shared {
    display: none;
  }
  .active .clock {
    color: var(--tone);
    font-size: clamp(32px, min(9vw, 14vh), 150px);
    overflow-wrap: anywhere;
    max-width: 100%;
  }
  .manual {
    color: var(--red);
    margin-left: 8px;
    padding: 3px 8px;
    border: 1px solid var(--border);
    border-radius: 6px;
  }

  .side {
    --tone: var(--blue);
    display: flex;
    flex-direction: column;
    align-items: center;
    min-width: 0;
    text-align: center;
    padding: clamp(6px, 1.8vh, 20px) clamp(16px, 3vw, 58px);
    gap: clamp(6px, 1.5vh, 16px);
  }
  .orange {
    --tone: var(--orange);
  }
  .identity,
  .name,
  .connection,
  .metrics,
  .metrics span,
  .connection button {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-width: 0;
  }
  .identity {
    flex-wrap: wrap;
    gap: 2px 18px;
    width: 100%;
  }
  .name {
    font-size: clamp(16px, 1.65vw, 24px);
    font-weight: 650;
    color: var(--tone);
    max-width: 100%;
    height: 38px;
  }
  .name span,
  .connection span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .name :global(svg) {
    opacity: 0.7;
    flex: none;
  }
  input.name {
    width: 12em;
    text-align: center;
    background: var(--muted);
    border-radius: 8px;
  }
  .connection {
    color: var(--muted-foreground);
    font-size: 12.5px;
    gap: 6px;
    max-width: 100%;
    height: 32px;
    padding: 0 10px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--surface) 78%, transparent);
    backdrop-filter: blur(6px);
    border: 1px solid color-mix(in srgb, var(--border) 85%, transparent);
    transition:
      border-color var(--fast),
      background-color var(--fast),
      color var(--fast);
  }
  .connection.is-connected {
    border-color: color-mix(in srgb, var(--green) 42%, var(--border));
    color: var(--foreground);
  }
  .connection.is-connecting {
    border-color: color-mix(in srgb, var(--gold) 48%, var(--border));
    color: var(--gold);
  }
  .connection.is-disconnected {
    border-color: color-mix(in srgb, var(--red) 32%, var(--border));
  }
  .connection.is-error {
    border-color: color-mix(in srgb, var(--red) 55%, var(--border));
    color: var(--red);
  }
  .conn-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    flex: none;
    background: var(--red);
    opacity: 0.75;
  }
  .connection.is-connected .conn-dot {
    background: var(--green);
    opacity: 1;
    box-shadow: 0 0 8px color-mix(in srgb, var(--green) 75%, transparent);
  }
  .connection.is-connecting .conn-dot {
    background: var(--gold);
    opacity: 1;
    box-shadow: 0 0 8px color-mix(in srgb, var(--gold) 70%, transparent);
  }
  .connection :global(.conn-bt) {
    color: var(--muted-foreground);
  }
  .connection.is-connected :global(.conn-bt) {
    color: var(--green);
  }
  .connection.is-connecting :global(.conn-bt) {
    color: var(--gold);
  }
  .connection.is-disconnected :global(.conn-bt) {
    color: var(--red);
    opacity: 0.8;
  }
  .connection :global(svg) {
    flex: none;
  }
  .conn-name {
    max-width: 14ch;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: 550;
  }
  .conn-battery {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    font: 600 12px/1 var(--mono);
    color: var(--muted-foreground);
    padding-left: 4px;
    border-left: 1px solid color-mix(in srgb, var(--border) 75%, transparent);
  }
  .conn-battery.is-high {
    color: var(--green);
  }
  .conn-battery.is-mid {
    color: var(--gold);
  }
  .conn-battery.is-low {
    color: var(--red);
  }
  .connection .conn-disconnect {
    width: 26px;
    height: 26px;
    margin-right: -4px;
    color: var(--muted-foreground);
  }
  .connection .conn-disconnect:hover {
    color: var(--red);
    background: color-mix(in srgb, var(--red) 14%, transparent);
  }
  .shared {
    font: 500 clamp(16px, 1.65vw, 30px)/1.55 var(--mono);
    color: var(--scramble-color, var(--foreground));
    text-wrap: balance;
    min-height: 3.1em;
    max-width: 100%;
    display: grid;
    align-items: center;
    position: relative;
    border-radius: 12px;
    transition:
      background-color var(--fast),
      box-shadow var(--fast);
  }
  .shared.is-tracking {
    padding: 6px 12px 12px;
  }
  .shared[data-smart-phase='ready'] {
    background: color-mix(in srgb, var(--green) 7%, transparent);
    box-shadow:
      inset 0 0 0 1px color-mix(in srgb, var(--green) 44%, transparent),
      0 0 22px color-mix(in srgb, var(--green) 14%, transparent);
  }
  .shared[data-smart-phase='wrong'] {
    background: color-mix(in srgb, var(--red) 8%, transparent);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--red) 52%, transparent);
  }
  .shared[data-smart-shake='a'] {
    animation: scramble-shake-a 230ms ease-out;
  }
  .shared[data-smart-shake='b'] {
    animation: scramble-shake-b 230ms ease-out;
  }
  .shared[data-smart-ready-flash='a'] {
    animation: scramble-ready-a 650ms cubic-bezier(0.16, 1, 0.3, 1);
  }
  .shared[data-smart-ready-flash='b'] {
    animation: scramble-ready-b 650ms cubic-bezier(0.16, 1, 0.3, 1);
  }
  .battle-progress-bar {
    position: absolute;
    left: 10px;
    right: 10px;
    bottom: 4px;
    height: 3px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--foreground) 12%, transparent);
    overflow: hidden;
    pointer-events: none;
  }
  .battle-progress-fill {
    display: block;
    width: 100%;
    height: 100%;
    border-radius: inherit;
    transform-origin: left center;
    background: var(--tone);
    box-shadow: 0 0 10px color-mix(in srgb, var(--tone) 45%, transparent);
    transition:
      transform 170ms cubic-bezier(0.22, 1, 0.36, 1),
      background-color 140ms ease;
  }
  .shared[data-smart-phase='half'] .battle-progress-fill {
    background: var(--gold);
    box-shadow: 0 0 10px color-mix(in srgb, var(--gold) 50%, transparent);
  }
  .shared[data-smart-phase='wrong'] .battle-progress-fill {
    background: var(--red);
    box-shadow: 0 0 10px color-mix(in srgb, var(--red) 45%, transparent);
  }
  .shared[data-smart-phase='ready'] .battle-progress-fill {
    background: var(--green);
    box-shadow: 0 0 12px color-mix(in srgb, var(--green) 55%, transparent);
  }
  .ready {
    color: var(--green);
    text-transform: uppercase;
    font-weight: 700;
    letter-spacing: 0.08em;
  }
  .battle-undo-row {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 5px;
  }
  .battle-step-count {
    font-family: var(--mono);
    font-variant-numeric: tabular-nums;
  }
  .battle-half-pill {
    color: var(--gold);
    font-weight: 650;
  }
  p[role='status'] {
    min-height: 1.5em;
  }
  p strong {
    color: var(--red);
  }
  .model {
    overflow: clip;
    position: relative;
    display: grid;
    place-items: center;
    width: 100%;
    flex: 1;
    min-height: 175px;
    background: radial-gradient(
      closest-side,
      color-mix(in srgb, var(--tone) 10%, transparent),
      transparent
    );
  }
  .orbit-host {
    position: absolute;
    display: flex;
    inset: 0;
    max-width: 520px;
    max-height: 450px;
    margin: auto;
    filter: drop-shadow(0 14px 20px #0003);
    transition: opacity 0.3s;
  }
  .dim {
    opacity: 0.36;
    transform: scale(1.35);
    pointer-events: none;
  }
  .model :global(.connect) {
    position: relative;
    color: var(--tone);
    background: var(--surface);
    border: 1px solid color-mix(in srgb, var(--tone) 45%, transparent);
    border-radius: 40px;
    box-shadow: 0 6px 24px #0005;
    padding-inline: 22px;
  }
  .model :global(.connect:hover) {
    background: var(--muted);
  }
  .controls {
    position: absolute;
    right: 0;
    bottom: 0;
    display: flex;
    flex-direction: column;
  }
  .clock {
    font: 550 clamp(56px, min(7.6vw, 11vh), 132px)/1.05 var(--mono);
    color: var(--timer-color, var(--foreground));
    letter-spacing: -0.065em;
  }
  .metrics {
    gap: 0;
    color: var(--muted-foreground);
    font-size: 15px;
  }
  .metrics span {
    padding: 0 clamp(14px, 2vw, 35px);
  }
  .metrics span + span {
    border-left: 1px solid var(--border);
  }
  .metrics b {
    color: var(--tone);
    font: 600 1.2em var(--mono);
  }
  p {
    font-size: 13px;
    color: var(--muted-foreground);
  }
  p[role='alert'] {
    color: var(--red);
  }
  @media (max-width: 760px) {
    .side {
      padding: 6px 9px;
      gap: 8px;
    }
    .identity {
      flex-direction: column;
    }
    .connection {
      font-size: 11px;
      gap: 3px;
    }
    .connection span {
      max-width: 10ch;
      margin-right: 1px;
    }
    .shared {
      font-size: clamp(12px, 3.45vw, 18px);
      min-height: 6.2em;
    }
    .model {
      min-height: 146px;
    }
    .model :global(.connect) {
      padding-inline: 12px;
      font-size: 13px;
    }
    .clock {
      font-size: clamp(38px, 10.5vw, 64px);
    }
    .metrics {
      font-size: 12px;
    }
    .metrics span {
      padding: 0 7px;
      gap: 4px;
    }
    .controls {
      flex-direction: row;
      right: auto;
      bottom: 0;
    }
  }
  /* Phone landscape: each half becomes cube column + info column.
     Battle.svelte mirrors the right-hand side through --cols/--model-col/--info-col. */
  @media (orientation: landscape) and (max-height: 520px) {
    .side {
      display: grid;
      grid-template-columns: var(--cols, minmax(0, 1fr) minmax(0, 1.15fr));
      grid-template-rows: 1fr repeat(6, auto) 1fr;
      align-items: center;
      justify-items: center;
      column-gap: 8px;
      gap: 0 8px;
      padding: 2px 8px;
      min-height: 0;
    }
    .identity,
    .shared,
    p,
    .clock,
    .metrics,
    small {
      grid-column: var(--info-col, 2);
      max-width: 100%;
    }
    .identity {
      grid-row: 2;
      flex-direction: row;
      gap: 0 10px;
    }
    .shared {
      grid-row: 3;
      min-height: 0;
      font-size: 12.5px;
      line-height: 1.45;
      margin-block: 4px;
    }
    .shared.is-tracking {
      padding: 3px 8px 8px;
    }
    p[role='status'] {
      grid-row: 4;
      padding: 2px 0;
    }
    p[role='alert'] {
      grid-row: 5;
      padding: 2px 0;
    }
    .clock {
      grid-row: 6;
      font-size: clamp(30px, 11vh, 52px);
    }
    .active .clock {
      font-size: clamp(38px, 17vh, 76px);
    }
    .metrics,
    small {
      grid-row: 7;
      font-size: 12px;
    }
    .metrics span {
      padding: 0 8px;
      gap: 4px;
    }
    .name {
      height: 28px;
      font-size: 15px;
    }
    .connection {
      height: 26px;
      font-size: 11px;
      gap: 3px;
    }
    .connection span {
      max-width: 12ch;
    }
    select,
    kbd {
      font-size: 11px;
      padding: 3px 6px;
    }
    .model {
      grid-column: var(--model-col, 1);
      grid-row: 1 / -1;
      align-self: stretch;
      justify-self: stretch;
      min-height: 0;
    }
    .orbit-host :global(.orbit) {
      min-height: 0;
    }
    .model :global(.connect) {
      padding-inline: 14px;
      font-size: 13px;
    }
    .controls {
      flex-direction: column;
      right: 0;
      bottom: 0;
    }
  }
  @media (orientation: landscape) and (max-height: 360px) {
    .shared {
      font-size: 11.5px;
      margin-block: 2px;
    }
    .name {
      height: 26px;
      font-size: 14px;
    }
    .clock {
      font-size: clamp(28px, 10vh, 40px);
    }
    p[role='status'] {
      font-size: 12px;
      min-height: 1.3em;
    }
  }
</style>
