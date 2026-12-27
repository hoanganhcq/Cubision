<script lang="ts">
  import { Bluetooth, Battery, RefreshCw, Trash2 } from '@lucide/svelte';
  import Button from '../../ui/button/Button.svelte';
  import { t } from '../../ui/i18n.svelte';
  import { normalizeMacAddress } from '../../adapters/bluetooth/gan-cube';
  import CubeOrbit from './CubeOrbit.svelte';
  import type { CubeSlot } from './cube-slot.svelte';
  let { cube, number }: { cube: CubeSlot; number: number } = $props();
  let mac = $state('');
  const connected = $derived(cube.status === 'Connected');
  const recent = $derived(cube.history.slice(Math.max(0, cube.count - 60)));
</script>

<section
  class={['panel', { second: number === 2 }]}
  aria-label={'Player ' + number}
>
  <div class="flex items-center justify-between gap-2">
    <div>
      <h2>Player {number}</h2>
      <div
        class="flex items-center gap-1 text-sm text-muted-foreground"
        role="status"
      >
        <Bluetooth size={15} />{t(cube.status)}
      </div>
    </div>
    <Button
      variant={connected ? 'outline' : 'default'}
      disabled={!connected && cube.status !== 'Disconnected'}
      onclick={() => {
        mac = '';
        if (connected) void cube.disconnect();
        else void cube.connect();
      }}
    >
      {connected ? t('Disconnect') : t('Connect')}
    </Button>
  </div>
  <div class="mt-4 flex items-center justify-between gap-2 text-sm">
    <span class="truncate">
      {cube.name || cube.macPrompt?.name || 'GAN Smart Cube'} · {cube.deviceId
        ? '…' + cube.deviceId.slice(-8)
        : '—'}
    </span>
    <span class="flex items-center gap-2">
      <Battery size={18} />{cube.battery === null ? '—' : cube.battery + '%'}
    </span>
  </div>
  {#if cube.error}<p class="mt-3 text-[var(--red)]" role="alert">
      {t(cube.error)}
    </p>{/if}
  {#if cube.macPrompt}
    <form
      class="mt-3 flex flex-wrap gap-2"
      onsubmit={(event) => {
        event.preventDefault();
        if (normalizeMacAddress(mac)) cube.answerMac(mac);
      }}
    >
      <label class="w-full text-sm">
        {t('Enter cube MAC address')} · chrome://bluetooth-internals/#devices
        <input
          class="mt-2 block w-full rounded-lg border border-border bg-surface p-3"
          placeholder="AA:BB:CC:DD:EE:FF"
          bind:value={mac}
        />
      </label>
      <Button type="submit" disabled={!normalizeMacAddress(mac)}>
        {t('Connect')}
      </Button>
      <Button variant="ghost" onclick={() => cube.answerMac(null)}>
        {t('Cancel')}
      </Button>
    </form>
  {/if}
  <div class={['stage', { offline: !connected }]}>
    <CubeOrbit
      live
      scramble=""
      subscribeLiveCube={cube.subscribeLiveCube}
      subscribeGyro={cube.subscribeGyro}
      onResetGyro={cube.resetGyro}
    />
  </div>
  {#if cube.syncing}<p role="status">{t('Waiting for cube state…')}</p>{/if}
  <dl class="grid grid-cols-[1fr_1fr_auto] gap-2 border-y border-border py-4">
    <div>
      <dt>{t('Last move')}</dt>
      <dd>{recent.at(-1)?.move ?? '—'}</dd>
    </div>
    <div>
      <dt>{t('Total moves')}</dt>
      <dd>{cube.count}</dd>
    </div>
    <div>
      <dt>{t('Last event')} · ms</dt>
      <dd>{cube.lastEventMs?.toFixed(1) ?? '—'}</dd>
    </div>
  </dl>
  <h3 class="mt-4 text-sm font-medium">
    {t('Move history')}{cube.count > 60 ? ' · ' + t('Latest 60') : ''}
  </h3>
  <div class="mt-2 min-h-20 rounded-lg bg-muted p-3 font-mono text-sm">
    {#each recent as event, index (cube.count - recent.length + index)}
      <span class="mr-2 inline-block" title={event.receivedAtMs + ' ms'}>
        {event.move}
      </span>
    {:else}<span class="text-muted-foreground">
        {t('Waiting for moves…')}
      </span>{/each}
  </div>
  <div class="mt-4 flex flex-wrap justify-between gap-1">
    <Button
      variant="outline"
      disabled={!connected}
      onclick={() => cube.resync()}
    >
      <RefreshCw />{t('Resync Cube State')}
    </Button>
    <Button
      variant="ghost"
      disabled={!cube.count}
      onclick={() => cube.clearHistory()}
    >
      <Trash2 />{t('Clear Move History')}
    </Button>
  </div>
</section>

<style>
  section {
    --player: light-dark(#175cca, #80baff);
    --primary: var(--player);
    border-top: 3px solid var(--player);
  }
  section.second {
    --player: var(--orange);
  }
  h2 {
    font-size: 1.4rem;
    font-weight: 650;
    color: var(--player);
  }
  .stage {
    display: flex;
    height: clamp(230px, 36vh, 390px);
    margin: 1rem 0;
    background: radial-gradient(
      ellipse,
      color-mix(in srgb, var(--player) 10%, transparent),
      transparent 70%
    );
  }
  .offline {
    opacity: 0.55;
  }
  dt {
    font-size: 0.82rem;
    color: var(--muted-foreground);
  }
  dd {
    font-family: var(--mono);
    font-size: clamp(0.95rem, 1.4vw, 1.28rem);
    font-weight: 600;
  }
</style>
