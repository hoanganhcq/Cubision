<script lang="ts">
  import type { CatAppearance } from './appearance';
  let { coat }: { coat: CatAppearance } = $props();
  let canvas: HTMLCanvasElement;
  $effect(() => {
    const selected = coat;
    let cancelled = false;
    Promise.all([import('./renderer'), import('./vendor/controller.js')]).then(
      ([{ drawCat }, { default: controller }]) => {
        if (cancelled) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const cat = controller.create({
          x: 100,
          y: 90,
          scale: 0.7,
          reducedMotion: true,
        });
        const frame = cat.update(1 / 60, 0);
        ctx.clearRect(0, 0, 200, 160);
        drawCat(ctx, frame.pose, {
          x: 100,
          y: 90,
          scale: 0.7,
          coat: selected,
          debug: false,
          view: [0, 0, 200, 160],
        });
      },
    );
    return () => {
      cancelled = true;
    };
  });
</script>

<canvas
  bind:this={canvas}
  width="200"
  height="160"
  aria-hidden="true"
  style="max-width:100%;align-self:center;pointer-events:none"
></canvas>
