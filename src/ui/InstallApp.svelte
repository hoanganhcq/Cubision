<script lang="ts">
  import { offline, installApp } from './offline.svelte';
  import { t } from './i18n.svelte';
  const ios =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
</script>

<section aria-label={t('Add to Home Screen')}>
  <h3>{t('Add to Home Screen')}</h3>
  {#if offline.standalone || offline.installed}
    <p>{offline.standalone ? t('Standalone mode') : t('Installed')}</p>
  {:else if offline.install}
    <button type="button" onclick={installApp}>{t('Install Cubision')}</button>
  {:else if ios}
    <p>
      {t(
        'On iPhone or iPad, open this page in Safari, tap Share, then Add to Home Screen and Add.',
      )}
    </p>
  {:else}
    <p>
      {t(
        'If supported, choose Install or Add to Home Screen in your browser menu.',
      )}
    </p>
  {/if}
</section>
