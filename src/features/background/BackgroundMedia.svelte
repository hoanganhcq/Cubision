<script lang="ts">
  import type { Appearance, Background } from './types';

  let {
    entry,
    appearance,
    playing,
    videoEnabled = true,
    dimmed = false,
  }: {
    entry: Background;
    appearance: Appearance;
    playing: boolean;
    dimmed?: boolean;
    videoEnabled?: boolean;
  } = $props();
  let still = $state('');
  let motion = $state('');
  let video = $state<HTMLVideoElement>();
  let failed = $state(false);
  let visible = $state(!document.hidden);
  let reduced = $state(matchMedia('(prefers-reduced-motion: reduce)').matches);

  $effect(() => {
    const query = matchMedia('(prefers-reduced-motion: reduce)');
    const visibility = () => {
      visible = !document.hidden;
    };
    const preference = () => {
      reduced = query.matches;
    };
    document.addEventListener('visibilitychange', visibility);
    query.addEventListener('change', preference);
    return () => {
      document.removeEventListener('visibilitychange', visibility);
      query.removeEventListener('change', preference);
    };
  });
  $effect(() => {
    const url = URL.createObjectURL(
      entry.kind === 'image' ? entry.blob : entry.thumbnail,
    );
    still = url;
    return () => URL.revokeObjectURL(url);
  });
  $effect(() => {
    if (entry.kind !== 'video') return;
    const url = URL.createObjectURL(entry.blob);
    motion = url;
    failed = false;
    return () => URL.revokeObjectURL(url);
  });
  $effect(() => {
    const element = video;
    if (!element) return;
    element.playbackRate = appearance.speed;
  });
  $effect(() => {
    const element = video;
    if (!element || !motion) return;
    let valid = true;
    if (playing && visible && !reduced && !failed) {
      element.muted = true;
      void element.play().catch(() => {
        if (valid) failed = true;
      });
    } else element.pause();
    return () => {
      valid = false;
      element.pause();
    };
  });
</script>

<div
  class="background-media"
  aria-hidden="true"
  style:--fit={appearance.fit}
  style:--position={`${appearance.x}% ${appearance.y}%`}
  style:--filter={`brightness(${appearance.brightness}%) blur(${appearance.blur}px) saturate(${appearance.saturation}%)`}
  style:--overlay={Math.max(appearance.overlay / 100, dimmed ? 0.55 : 0)}
>
  {#if still}<img src={still} alt="" />{/if}
  {#if entry.kind === 'video' && motion && !reduced && !failed && videoEnabled}
    <video
      bind:this={video}
      src={motion}
      poster={still}
      autoplay={playing && visible}
      muted
      loop
      playsinline
      onerror={() => (failed = true)}
    ></video>
  {/if}
</div>

<style>
  .background-media {
    position: absolute;
    inset: 0;
    overflow: hidden;
    pointer-events: none;
    background: var(--background);
  }
  img,
  video {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: var(--fit);
    object-position: var(--position);
    filter: var(--filter);
  }
  .background-media::after {
    content: '';
    position: absolute;
    inset: 0;
    background: black;
    opacity: var(--overlay);
  }
</style>
