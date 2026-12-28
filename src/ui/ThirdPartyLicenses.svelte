<script lang="ts">
  import { onMount } from 'svelte';
  import {
    CAT_PET_BUNDLED_LICENSE_URL,
    CAT_PET_SOURCE_URL,
    CAT_PET_UPSTREAM_LICENSE_URL,
  } from '../features/cat-pet/attribution';
  import { t } from './i18n.svelte';

  let license = $state<string>();
  let loadFailed = $state(false);

  onMount(() => {
    const request = new AbortController();
    void fetch(CAT_PET_BUNDLED_LICENSE_URL, { signal: request.signal })
      .then((response) => {
        if (
          !response.ok ||
          response.headers.get('content-type')?.includes('text/html')
        ) {
          throw new Error('Missing bundled license');
        }
        return response.text();
      })
      .then((text) => (license = text))
      .catch(() => {
        if (!request.signal.aborted) loadFailed = true;
      });
    return () => request.abort();
  });
</script>

<section aria-labelledby="third-party-licenses-title">
  <h3 id="third-party-licenses-title">{t('Third-party Licenses')}</h3>
  <h4>Cat Cursor Pet</h4>
  <p>
    {t('Based on Cat Desktop Pet by thanhphu3495-hub.')}
    {t('Adapted for Cubision.')}
  </p>
  <p>Copyright (c) 2026 thanhphu3495-hub.</p>
  <p>{t('Distributed by the upstream repository under the MIT License.')}</p>
  <p class="provenance">
    {t(
      'Rights to code, artwork, and animations that may originate from Bitan have not been verified.',
    )}
  </p>
  <p class="links">
    <a href={CAT_PET_SOURCE_URL} target="_blank" rel="noopener noreferrer">
      {t('Source Code')}
    </a>
    <a
      href={CAT_PET_UPSTREAM_LICENSE_URL}
      target="_blank"
      rel="noopener noreferrer"
    >
      {t('MIT License')}
    </a>
  </p>
  <details>
    <summary>{t('View full license (offline)')}</summary>
    {#if license !== undefined}
      <pre lang="en">{license}</pre>
    {:else}
      <p role="status">
        {t(
          loadFailed
            ? 'Could not load the bundled license.'
            : 'Loading license…',
        )}
      </p>
    {/if}
  </details>
</section>

<style>
  section {
    display: grid;
    gap: 0.65rem;
    font-size: 0.875rem;
  }
  section :is(h3, h4, p) {
    margin: 0;
  }
  h4 {
    font-weight: 600;
  }
  .provenance {
    color: var(--muted-foreground);
  }
  .links {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem 1rem;
  }
  a {
    text-decoration: underline;
  }
  summary {
    cursor: pointer;
  }
  pre {
    margin: 0.65rem 0 0;
    padding: 0.75rem;
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    font-size: 0.8rem;
  }
</style>
