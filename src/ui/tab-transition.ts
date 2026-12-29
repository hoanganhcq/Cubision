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
  const main = document.querySelector('#main');
  const nav = document.querySelector('.main-nav');
  if (main && nav) {
    root.style.setProperty(
      '--tab-content-visible-height',
      `${Math.max(0, nav.getBoundingClientRect().top - main.getBoundingClientRect().top)}px`,
    );
  }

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
    root.style.removeProperty('--tab-content-visible-height');
  }
  void transition.finished.then(cleanup, cleanup);
}
