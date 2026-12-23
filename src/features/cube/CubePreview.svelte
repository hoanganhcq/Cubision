<script lang="ts">
  import { t } from '../../ui/i18n.svelte';
  let { scramble }: { scramble: string } = $props();
  let net = $state.raw<Element>();
  let status = $state<'loading' | 'error' | 'ready'>('loading');
  let retry = $state(0);
  async function render(alg: string) {
    const { cube3x3x3 } = await import('cubing/puzzles');
    const [puzzle, template] = await Promise.all([
      cube3x3x3.kpuzzle(),
      cube3x3x3.svg(),
    ]);
    const pattern = puzzle.defaultPattern().applyAlg(alg);
    // Only the bundled cubing SVG is parsed. Piece locations/orientations come from KPuzzle.
    const svg = new DOMParser().parseFromString(template, 'image/svg+xml');
    svg.querySelectorAll('[data-copy-id]').forEach((hint) => hint.remove());
    const solved = svg.cloneNode(true) as Document;
    for (const orbit of puzzle.definition.orbits) {
      const data = pattern.patternData[orbit.orbitName];
      if (!data) throw Error('Missing orbit');
      const n = orbit.orbitName === 'CENTERS' ? 1 : orbit.numOrientations;
      data.pieces.forEach((piece, loc) => {
        for (let o = 0; o < orbit.numOrientations; o++) {
          const target = svg.getElementById(
            orbit.orbitName + '-l' + loc + '-o' + o,
          );
          if (o >= n) {
            target?.remove();
            continue;
          }
          const orientation = data.orientation[loc];
          if (orientation === undefined) throw Error('Missing orientation');
          const from = (o - orientation + n) % n;
          const style = solved
            .getElementById(orbit.orbitName + '-l' + piece + '-o' + from)
            ?.getAttribute('style');
          if (!style || !target) throw Error('Invalid facelet');
          target.setAttribute('style', style);
        }
      });
    }
    const sticker = svg.querySelector('#sticker rect');
    sticker?.setAttribute('rx', '0.1');
    sticker?.setAttribute('stroke-width', '0.085');
    return svg.documentElement;
  }
  $effect(() => {
    void retry;
    let live = true;
    status = 'loading';
    net = undefined;
    render(scramble)
      .then((svg) => {
        if (live) {
          net = svg;
          status = 'ready';
        }
      })
      .catch(() => {
        if (live) status = 'error';
      });
    return () => {
      live = false;
    };
  });
</script>

<div
  class="cube-net"
  {@attach (node) => {
    if (net) {
      const svg = net;
      node.append(svg);
      return () => svg.remove();
    }
  }}
  role="img"
  aria-label={t('Scrambled cube, all six faces')}
></div>
{#if status === 'loading'}<p role="status">
    {t('Rendering cube…')}
  </p>{:else if status === 'error'}<button onclick={() => retry++}>
    {t('Preview failed · Retry')}
  </button>{/if}
