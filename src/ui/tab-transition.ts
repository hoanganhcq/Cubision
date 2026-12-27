import { tick } from 'svelte';

const TAB_ORDER = ['timer', 'history', 'stats', 'battle'] as const;

let current: ViewTransition | undefined;

export function stopTabTransition() {
  current?.skipTransition();
}

export function transitionTab(
  from: string,
  to: string,
  reduced: boolean,
  update: () => void,
) {
  stopTabTransition();
  if (
    from === to ||
    reduced ||
    matchMedia('(prefers-reduced-motion: reduce)').matches ||
    !document.startViewTransition
  ) {
    update();
    return;
  }

  const fromIndex = TAB_ORDER.indexOf(from as (typeof TAB_ORDER)[number]);
  const toIndex = TAB_ORDER.indexOf(to as (typeof TAB_ORDER)[number]);
  const direction = toIndex >= fromIndex ? 'forward' : 'backward';
  const root = document.documentElement;
  root.dataset.tabTransition = direction;

  const transition = document.startViewTransition(async () => {
    update();
    await tick();
  });
  current = transition;
  void transition.ready.catch(() => {});

  function cleanup() {
    if (current !== transition) return;
    current = undefined;
    delete root.dataset.tabTransition;
  }
  void transition.finished.then(cleanup, cleanup);
}
