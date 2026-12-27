<script lang="ts">
  import {
    Bluetooth,
    Battery,
    Pencil,
    Unplug,
    Compass,
    RefreshCw,
  } from '@lucide/svelte';
  import { tick } from 'svelte';
  import { t } from '../../ui/i18n.svelte';
  import Button from '../../ui/button/Button.svelte';
  import CubeOrbit from '../cube/CubeOrbit.svelte';
  import type { CubeSlot } from '../cube/cube-slot.svelte';
  import { normalizeMacAddress } from '../../adapters/bluetooth/gan-cube';
  let { id, cube, scramble }: { id: number; cube: CubeSlot; scramble: string } =
    $props();
  const online = $derived(cube.status === 'Connected');
  let name = $state('');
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

<section class={['side', { orange: id === 2 }]} aria-label={displayName}>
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
        <span>{displayName}</span><Pencil size={14} />
      </button>
    {/if}
    <div class="connection" title={cube.name || t(cube.status)}>
      <Bluetooth size={15} /><span>{online ? cube.name : t(cube.status)}</span>
      <Battery size={17} />{cube.battery === null ? '—' : cube.battery + '%'}
      {#if online}<button
          aria-label={t('Disconnect')}
          title={t('Disconnect')}
          onclick={() => void cube.disconnect()}
        >
          <Unplug size={16} />
        </button>{/if}
    </div>
  </div>
  <div class="shared" data-testid="battle-scramble">{scramble}</div>
  <div class="model">
    <div class={['orbit-host', { dim: !online }]}>
      <CubeOrbit
        stage
        live={online}
        gyroResetRevision={gyroRevision}
        scramble=""
        subscribeLiveCube={cube.subscribeLiveCube}
        subscribeGyro={cube.subscribeGyro}
        onResetGyro={cube.resetGyro}
      />
    </div>
    {#if !online}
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
          onclick={() => cube.resync()}
        >
          <RefreshCw />
        </Button>
      </div>
    {/if}
  </div>
  {#if cube.error}<p role="alert">{t(cube.error)}</p>{:else if cube.syncing}<p
      role="status"
    >
      {t('Waiting for cube state…')}
    </p>{/if}
  <div class="clock" title={t('Match timer and scoring are not active yet.')}>
    0.00
  </div>
  <div class="metrics">
    <span>{t('Moves')} <b>{cube.count}</b></span><span>TPS <b>—</b></span>
  </div>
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
    font-size: 13px;
    gap: 5px;
    max-width: 100%;
    height: 32px;
  }
  .connection :global(svg) {
    flex: none;
  }
  .connection button {
    width: 30px;
    height: 32px;
  }
  .connection span {
    margin-right: 6px;
    max-width: 14ch;
  }
  .shared {
    font: 500 clamp(16px, 1.65vw, 30px)/1.55 var(--mono);
    text-wrap: balance;
    min-height: 3.1em;
    max-width: 100%;
    display: grid;
    align-items: center;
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
  @media (orientation: landscape) and (max-height: 520px) {
    .side {
      gap: 2px;
      padding-block: 0;
    }
    .identity {
      flex-direction: row;
    }
    .name,
    .connection {
      height: 30px;
    }
    .model {
      min-height: 110px;
    }
    .shared {
      min-height: 3em;
      font-size: 13px;
    }
    .clock {
      font-size: 36px;
    }
    .orbit-host :global(.orbit) {
      min-height: 0;
    }
  }
  @media (orientation: landscape) and (max-height: 360px) {
    .side {
      display: grid;
      grid-template-columns: auto auto;
      justify-items: center;
      padding: 0 6px;
    }
    .identity,
    .shared,
    .model,
    p {
      grid-column: 1 / -1;
    }
    .model {
      min-height: 82px;
      height: 100%;
    }
    .clock {
      font-size: 28px;
    }
    .connection {
      max-width: 48%;
    }
    .identity {
      column-gap: 6px;
    }
    .name {
      max-width: 47%;
      font-size: 14px;
    }
    .controls {
      right: 0;
      flex-direction: column;
    }
  }
</style>
