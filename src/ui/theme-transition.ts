import { tick } from 'svelte';

let current: ViewTransition | undefined;

export function stopThemeTransition() {
  current?.skipTransition();
}

export function revealTheme(
  button: HTMLElement,
  reduced: boolean,
  save: () => Promise<void>,
) {
  stopThemeTransition();
  if (
    reduced ||
    matchMedia('(prefers-reduced-motion: reduce)').matches ||
    !document.startViewTransition
  ) {
    return save();
  }

  const { left, top, width, height } = button.getBoundingClientRect();
  const x = left + width / 2;
  const y = top + height / 2;
  const radius = Math.ceil(
    Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)),
  );
  const root = document.documentElement;
  root.style.setProperty('--reveal-origin', `${x}px ${y}px`);
  root.style.setProperty('--reveal-radius', `${radius}px`);
  root.classList.add('theme-reveal');
  const transition = document.startViewTransition(async () => {
    await save();
    await tick();
  });
  current = transition;
  // A skipped transition still executes the update callback.
  void transition.ready.catch(() => {});
  function cleanup() {
    if (current !== transition) return;
    current = undefined;
    root.classList.remove('theme-reveal');
    root.style.removeProperty('--reveal-origin');
    root.style.removeProperty('--reveal-radius');
  }
  void transition.finished.then(cleanup, cleanup);
  return transition.updateCallbackDone;
}
