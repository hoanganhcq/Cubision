<script lang="ts">
  import { t, type Message } from '../../ui/i18n.svelte';
  import type { CatPetPreferences } from './cat-pet.svelte';
  import type { CatCursorStyle, CatPetSettings } from './settings';
  import {
    CAT_PET_SOURCE_URL,
    CAT_PET_UPSTREAM_LICENSE_URL,
  } from './attribution';

  let { prefs }: { prefs: CatPetPreferences } = $props();
  const settings = $derived(prefs.settings);
  type Flag = {
    [K in keyof CatPetSettings]: CatPetSettings[K] extends boolean ? K : never;
  }[keyof CatPetSettings];
  const styles: [CatCursorStyle, Message][] = [
    ['laser', 'Red Laser'],
    ['cubision', 'Cubision cursor'],
    ['system', 'System Cursor'],
    ['hidden', 'Hidden'],
  ];
  const isStyle = (value: string): value is CatCursorStyle =>
    styles.some(([style]) => style === value);
</script>

{#snippet toggle(key: Flag, text: Message, disabled = false)}
  <label class="setting">
    {t(text)}<input
      type="checkbox"
      {disabled}
      checked={settings[key]}
      onchange={(event) => prefs.save({ [key]: event.currentTarget.checked })}
    />
  </label>
{/snippet}

{#snippet range(
  key: 'size' | 'speed' | 'laserSize' | 'laserGlow',
  text: Message,
  min: number,
  max: number,
  step: number,
  value: string,
)}
  <label class="setting">
    {t(text)} · {value}<input
      type="range"
      {min}
      {max}
      {step}
      value={settings[key]}
      disabled={!settings.enabled}
      oninput={(event) =>
        prefs.save({ [key]: event.currentTarget.valueAsNumber })}
    />
  </label>
{/snippet}

<h3>{t('Cat Pet')}</h3>
{@render toggle('enabled', 'Enable Cat Pet')}
{#if !prefs.finePointer}<p class="cat-note">
    {t('Cat Pet needs a mouse, trackpad or pen.')}
  </p>{/if}
{@render toggle('follow', 'Cursor Follow', !settings.enabled)}
{@render range('size', 'Cat Size', 38, 140, 1, `${settings.size} px`)}
{@render range(
  'speed',
  'Follow Speed',
  0.5,
  1.75,
  0.05,
  `${settings.speed.toFixed(2)}×`,
)}
<label class="setting">
  {t('Cursor Style')}<select
    value={settings.cursorStyle}
    disabled={!settings.enabled}
    onchange={(event) => {
      const value = event.currentTarget.value;
      if (isStyle(value)) prefs.save({ cursorStyle: value });
    }}
  >
    {#each styles as [style, text] (style)}<option value={style}>
        {t(text)}
      </option>{/each}
  </select>
</label>
{#if settings.cursorStyle === 'laser'}
  {@render range(
    'laserSize',
    'Laser Size',
    3,
    12,
    1,
    `${settings.laserSize} px`,
  )}
  {@render range(
    'laserGlow',
    'Glow Intensity',
    0,
    100,
    1,
    `${settings.laserGlow}%`,
  )}
  <label class="setting">
    {t('Laser Color')}<input
      type="color"
      value={settings.laserColor.toLowerCase()}
      disabled={!settings.enabled}
      oninput={(event) => prefs.save({ laserColor: event.currentTarget.value })}
    />
  </label>
{/if}
{@render toggle('hideDuringSolve', 'Hide During Solve', !settings.enabled)}
{@render toggle(
  'hideDuringInspection',
  'Hide During Inspection',
  !settings.enabled,
)}
<div class="setting">
  {t('Reset Position')}<button
    type="button"
    disabled={!prefs.active}
    onclick={() => prefs.resetPosition()}
  >
    {t('Reset')}
  </button>
</div>
{#if prefs.error}<p class="cat-note" role="alert">{t(prefs.error)}</p>{/if}
<p class="cat-note">
  {t('The cat runs only in this tab and never blocks clicks or keys.')}
</p>
<p class="cat-note cat-credit">
  {t('Based on')}
  <a href={CAT_PET_SOURCE_URL} target="_blank" rel="noopener noreferrer">
    Cat Desktop Pet
  </a>
  ·
  <a
    href={CAT_PET_UPSTREAM_LICENSE_URL}
    target="_blank"
    rel="noopener noreferrer"
  >
    {t('MIT License')}
  </a>
</p>

<style>
  .cat-note {
    margin: 0;
    font-size: 0.8rem;
    color: var(--muted-foreground);
  }
  .cat-credit {
    margin-top: 0.5rem;
  }
  .cat-credit a {
    color: inherit;
    text-decoration: underline;
  }
</style>
