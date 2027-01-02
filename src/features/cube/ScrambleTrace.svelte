<script lang="ts">
  /**
   * Light running around the scramble box: fills with scramble progress, drains
   * during inspection. Colours come from the owner's `data-smart-phase`.
   */
  let {
    width,
    height,
    ratio,
    inspecting = false,
    radius = 16,
  }: {
    width: number;
    height: number;
    ratio: number;
    inspecting?: boolean;
    radius?: number;
  } = $props();

  const path = $derived.by(() => {
    if (width < 20 || height < 20) return '';
    const p = 1.25;
    const x1 = width - p;
    const y1 = height - p;
    const r = Math.min(radius, (width - 2 * p) / 2, (height - 2 * p) / 2);
    return `M${width / 2} ${p} H${x1 - r} A${r} ${r} 0 0 1 ${x1} ${p + r} V${y1 - r} A${r} ${r} 0 0 1 ${x1 - r} ${y1} H${p + r} A${r} ${r} 0 0 1 ${p} ${y1 - r} V${p + r} A${r} ${r} 0 0 1 ${p + r} ${p} Z`;
  });
</script>

<svg
  class={['scramble-progress-bar', { 'is-inspecting': inspecting }]}
  data-testid="scramble-progress-bar"
  aria-hidden="true"
  viewBox="0 0 {Math.max(1, width)} {Math.max(1, height)}"
>
  {#if path}
    <path class="scramble-trace-track" d={path} pathLength="100" />
    <path
      class={['scramble-trace-glow', { 'is-empty': ratio <= 0 }]}
      d={path}
      pathLength="100"
      style:stroke-dashoffset={100 - ratio * 100}
    />
    <path
      class={['scramble-trace-fill', { 'is-empty': ratio <= 0 }]}
      d={path}
      pathLength="100"
      style:stroke-dashoffset={100 - ratio * 100}
    />
    {#if ratio > 0 && ratio < 1}
      <path
        class="scramble-trace-tip"
        d={path}
        pathLength="100"
        style:stroke-dashoffset={2.4 - ratio * 100}
      />
    {/if}
  {/if}
</svg>
