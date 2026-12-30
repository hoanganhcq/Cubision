<script lang="ts">
  import { onMount, tick } from 'svelte';
  import type { SmartScrambleSnapshot } from '../../core/cube/smart-cube';
  import { tokenTier } from '../../core/cube/scramble-feedback';

  let {
    snapshot,
    tracking,
    variant = 'timer',
    dimmed = false,
  }: {
    snapshot: SmartScrambleSnapshot;
    tracking: boolean;
    variant?: 'timer' | 'battle';
    dimmed?: boolean;
  } = $props();

  let trackEl = $state<HTMLSpanElement>();
  let spot = $state({ visible: false, x: 0, y: 0, w: 0, h: 0 });
  let animated = $state(false);
  let lastScramble = '';
  let wasVisible = false;

  const activeIndex = $derived(
    tracking &&
      !dimmed &&
      snapshot.phase === 'SCRAMBLING' &&
      snapshot.correctionMoves.length === 0 &&
      snapshot.completedMoves < snapshot.moves.length
      ? snapshot.completedMoves
      : -1,
  );
  const isHalf = $derived(activeIndex >= 0 && snapshot.halfTurnPending);
  const tiers = $derived(
    snapshot.moves.map((_, idx) => tokenTier(idx, snapshot, tracking)),
  );

  function measure(allowGlide: boolean): void {
    if (!trackEl || activeIndex < 0) {
      spot = { ...spot, visible: false };
      wasVisible = false;
      animated = false;
      return;
    }
    const el = trackEl.querySelector<HTMLElement>(
      `[data-move-idx="${activeIndex}"]`,
    );
    if (!el) {
      spot = { ...spot, visible: false };
      wasVisible = false;
      animated = false;
      return;
    }
    const sameScramble = lastScramble === snapshot.scramble;
    const shouldAnimate = allowGlide && sameScramble && wasVisible;
    lastScramble = snapshot.scramble;
    wasVisible = true;
    animated = shouldAnimate;
    spot = {
      visible: true,
      x: el.offsetLeft,
      y: el.offsetTop,
      w: el.offsetWidth,
      h: el.offsetHeight,
    };
  }

  $effect(() => {
    void snapshot.scramble;
    void snapshot.moves;
    void activeIndex;
    void isHalf;
    let cancelled = false;
    void tick().then(() => {
      if (!cancelled) measure(true);
    });
    return () => {
      cancelled = true;
    };
  });

  onMount(() => {
    if (!trackEl) return;
    const ro = new ResizeObserver(() => measure(false));
    ro.observe(trackEl);
    void document.fonts?.ready.then(() => measure(false));
    return () => ro.disconnect();
  });
</script>

<span
  class={[
    'alg-track',
    `is-${variant}`,
    { 'is-tracking': tracking, 'is-dimmed': dimmed },
  ]}
  bind:this={trackEl}
>
  <span
    class={[
      'alg-spotlight',
      {
        'is-visible': spot.visible,
        'is-animated': animated,
        'is-half': isHalf,
      },
    ]}
    style:--spot-x={spot.x + 'px'}
    style:--spot-y={spot.y + 'px'}
    style:--spot-w={spot.w + 'px'}
    style:--spot-h={spot.h + 'px'}
    aria-hidden="true"
  ></span>{#each snapshot.moves as move, idx (idx)}{idx > 0 ? ' ' : ''}<span
      data-move-idx={idx}
      class={[
        'alg-move',
        {
          'is-done': tiers[idx] === 'done',
          done: variant === 'battle' && tiers[idx] === 'done',
          'is-next': tiers[idx] === 'next',
          'is-half': tiers[idx] === 'half',
          current:
            variant === 'battle' &&
            (tiers[idx] === 'next' || tiers[idx] === 'half'),
          'is-upcoming': tiers[idx] === 'upcoming',
          'is-far': tiers[idx] === 'far',
        },
      ]}
    >
      {move.notation}
    </span>{/each}
</span>
