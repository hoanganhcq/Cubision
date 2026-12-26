<script lang="ts">
  import { Trash2 } from '@lucide/svelte';
  import { t, type Message } from '../../ui/i18n.svelte';
  import type { BackgroundLibrary } from './library.svelte';
  import {
    defaults,
    MAX_BACKGROUNDS,
    MAX_BYTES,
    MB,
    type Appearance,
  } from './types';
  import { MediaError, prepareBackground } from './media';
  import BackgroundMedia from './BackgroundMedia.svelte';

  let {
    library,
    playing,
    dimmed,
  }: { library: BackgroundLibrary; playing: boolean; dimmed: boolean } =
    $props();
  let picker: HTMLInputElement;
  let drag = $state(false);
  let uploadError = $state<Message | null>(null);
  const sliders = [
    ['brightness', 'Brightness', 0, 100, 1, '%'],
    ['blur', 'Blur', 0, 30, 1, 'px'],
    ['overlay', 'Dark Overlay', 0, 90, 1, '%'],
    ['saturation', 'Saturation', 0, 200, 1, '%'],
    ['speed', 'Playback Speed', 0.25, 2, 0.05, 'x'],
    ['x', 'Horizontal position', 0, 100, 1, '%'],
    ['y', 'Vertical position', 0, 100, 1, '%'],
  ] as const;
  const fits = [
    ['cover', 'Cover'],
    ['contain', 'Contain'],
    ['fill', 'Fill'],
  ] as const;

  function change<K extends keyof Appearance>(key: K, value: Appearance[K]) {
    library.save(library.id, { ...library.appearance, [key]: value });
  }

  function thumbnail(blob: Blob) {
    return (element: HTMLImageElement) => {
      const url = URL.createObjectURL(blob);
      element.src = url;
      return () => URL.revokeObjectURL(url);
    };
  }

  async function upload(files: FileList | null) {
    if (!files?.length || library.busy) return;
    uploadError = null;
    if (files.length !== 1) {
      uploadError = 'Choose one background at a time.';
      return;
    }
    library.busy = true;
    try {
      const entry = await prepareBackground(files[0]!);
      await library.add(entry);
    } catch (error) {
      if (error instanceof MediaError) uploadError = error.label;
      else if (
        error instanceof Error &&
        error.message === 'Background library is full (10 files or 200 MB).'
      )
        uploadError = error.message;
      else if (
        error instanceof Error &&
        ['QuotaExceededError', 'UnknownError'].includes(error.name)
      )
        uploadError = 'Not enough storage to save this background.';
      else if (
        error instanceof DOMException &&
        error.name === 'InvalidStateError'
      )
        uploadError = 'This background could not be decoded.';
      else uploadError = 'This background could not be decoded or saved.';
    } finally {
      library.busy = false;
    }
  }
</script>

<section aria-label={t('Background')}>
  <h3>{t('Background')}</h3>
  <input
    type="file"
    hidden
    bind:this={picker}
    accept=".jpg,.jpeg,.png,.webp,.avif,.mp4,.webm"
    onchange={(event) => {
      void upload(event.currentTarget.files);
      event.currentTarget.value = '';
    }}
  />
  <button
    type="button"
    class={['drop', { drag }]}
    disabled={library.busy}
    onclick={() => picker.click()}
    ondragover={(event) => {
      event.preventDefault();
      drag = true;
    }}
    ondragleave={() => (drag = false)}
    ondrop={(event) => {
      event.preventDefault();
      drag = false;
      void upload(event.dataTransfer?.files ?? null);
    }}
  >
    {t(
      library.busy
        ? 'Checking background…'
        : 'Drop an image or video here, or choose a file',
    )}
  </button>
  {#if uploadError || library.error || library.missing}
    <p role="alert">
      {t(
        uploadError ??
          library.error ??
          'Selected background is missing. Showing the default.',
      )}
    </p>
  {/if}

  <div class="library-header">
    <h4>{t('My Backgrounds')}</h4>
    <small>
      {library.entries.length}/{MAX_BACKGROUNDS} · {(
        library.bytes / MB
      ).toFixed(1)}/{MAX_BYTES / MB} MB
    </small>
  </div>
  <ul>
    {#each library.entries as entry (entry.id)}
      <li>
        <button
          type="button"
          class="entry"
          aria-pressed={library.id === entry.id}
          onclick={() => library.save(entry.id)}
        >
          <img {@attach thumbnail(entry.thumbnail)} alt="" />
          <span>
            <strong>{entry.name}</strong><small>
              {(entry.blob.size / MB).toFixed(2)} MB
            </small>
          </span>
        </button>
        <button
          type="button"
          class="delete-background"
          title={t('Delete background')}
          aria-label={`${t('Delete background')}: ${entry.name}`}
          onclick={() => void library.remove(entry.id)}
        >
          <Trash2 size={16} aria-hidden="true" />
        </button>
      </li>
    {/each}
  </ul>
  <button type="button" onclick={() => library.save(null, defaults)}>
    {t('Reset to Default')}
  </button>
  {#if library.active}
    <h4>{t('Background preview')}</h4>
    <div class="preview">
      <BackgroundMedia
        entry={library.active}
        appearance={library.appearance}
        playing={playing && !library.busy}
        {dimmed}
      />
    </div>
    {#each sliders as [key, label, min, max, step, unit] (key)}
      {#if key !== 'speed' || library.active.kind === 'video'}
        <label class="setting">
          <span>{t(label)} · {library.appearance[key]}{unit}</span>
          <input
            type="range"
            {min}
            {max}
            {step}
            value={library.appearance[key]}
            oninput={(event) => change(key, event.currentTarget.valueAsNumber)}
          />
        </label>
      {/if}
    {/each}
    <label class="setting">
      {t('Background Fit')}
      <select
        value={library.appearance.fit}
        onchange={(event) => {
          const fit = fits.find(
            ([value]) => value === event.currentTarget.value,
          )?.[0];
          if (fit) change('fit', fit);
        }}
      >
        {#each fits as [value, label] (value)}<option {value}>
            {t(label)}
          </option>{/each}
      </select>
    </label>
    {#if library.active.kind === 'video'}
      <label class="setting">
        {t('Pause while solving')}
        <input
          type="checkbox"
          checked={library.appearance.pause}
          onchange={(event) => change('pause', event.currentTarget.checked)}
        />
      </label>
    {/if}
    <label class="setting">
      {t('Dim while solving')}
      <input
        type="checkbox"
        checked={library.appearance.dim}
        onchange={(event) => change('dim', event.currentTarget.checked)}
      />
    </label>
  {/if}
</section>

<style>
  section {
    min-width: 0;
  }
  .drop {
    width: 100%;
    padding: 1rem;
    border-style: dashed;
    white-space: normal;
  }
  .drag,
  .entry[aria-pressed='true'] {
    border-color: var(--accent);
  }
  .library-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }
  ul {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 0.35rem;
    padding: 0;
    list-style: none;
  }
  li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: stretch;
    gap: 0.35rem;
  }
  .entry {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    min-width: 0;
    text-align: start;
  }
  .entry img {
    flex: none;
    width: 3rem;
    height: 2rem;
    object-fit: cover;
    border-radius: 0.25rem;
  }
  .entry span {
    min-width: 0;
  }
  .delete-background {
    display: grid;
    place-items: center;
    min-width: 2.5rem;
    padding: 0;
    color: var(--muted-foreground);
  }
  .delete-background:hover,
  .delete-background:focus-visible {
    color: var(--red);
  }
  .entry strong,
  .entry small {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .preview {
    position: relative;
    aspect-ratio: 16 / 9;
    overflow: hidden;
    border-radius: 0.5rem;
  }
  .setting {
    flex-wrap: wrap;
  }
</style>
