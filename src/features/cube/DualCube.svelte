<script lang="ts">
  import { onMount } from 'svelte';
  import { MediaQuery } from 'svelte/reactivity';
  const prefersDark = new MediaQuery('(prefers-color-scheme: dark)');
  import { Database, initial } from '../../data/database';
  import { locale } from '../../ui/i18n.svelte';
  import Brand from '../../ui/Brand.svelte';
  import CustomCursor from '../../ui/CustomCursor.svelte';
  import { BackgroundLibrary } from '../background/library.svelte';
  import BackgroundMedia from '../background/BackgroundMedia.svelte';
  import {
    preloadGanBluetooth,
    isWebBluetoothSupported,
  } from '../../adapters/bluetooth/gan-cube';
  import { CubeSlot } from './cube-slot.svelte';
  import PlayerPanel from './PlayerPanel.svelte';

  const backgrounds = new BackgroundLibrary();
  let options = $state.raw(initial);
  const reserved = new Set<string>();
  const slots = [new CubeSlot(reserved), new CubeSlot(reserved)];
  const disconnectAll = () => {
    for (const slot of slots) void slot.disconnect();
  };
  onMount(() => {
    const cleanup = backgrounds.connect();
    const db = new Database();
    void db.settings
      .get('global')
      .then((saved) => {
        options = { ...initial, ...saved };
        locale.language = options.language;
        document.documentElement.lang = options.language;
      })
      .catch(() => {})
      .finally(() => db.close());
    if (isWebBluetoothSupported()) void preloadGanBluetooth().catch(() => {});
    return () => {
      cleanup();
      disconnectAll();
    };
  });
</script>

<svelte:head><title>Dual Cube · Cubision</title></svelte:head>
<svelte:window onpagehide={disconnectAll} />
<div
  class={['app-shell', { reduce: options.reduced }]}
  data-theme={options.theme === 'system'
    ? prefersDark.current
      ? 'dark'
      : 'light'
    : options.theme}
  data-accent={options.accent}
  data-custom-background={backgrounds.active ? '' : undefined}
>
  <CustomCursor solving={false} reduced={options.reduced} />
  <div class="ambient-bg" aria-hidden="true">
    {#if backgrounds.active}
      <BackgroundMedia
        entry={backgrounds.active}
        appearance={backgrounds.appearance}
        playing={!options.reduced}
        videoEnabled
        dimmed={false}
      />
    {:else}<div class="ambient-aurora"></div>
      <div class="ambient-grid"></div>{/if}
  </div>
  <div class="mx-auto max-w-6xl">
    <div class="flex items-center justify-between py-6">
      <a href="/" aria-label="Cubision"><Brand /></a>
      <h1 class="text-xl font-semibold">Dual Cube</h1>
    </div>
    <div class="grid gap-5 md:grid-cols-2">
      {#each slots as cube, i (cube)}
        <PlayerPanel {cube} number={i + 1} />
      {/each}
    </div>
  </div>
</div>
