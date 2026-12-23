export function supportsWakeLock(): boolean {
  return typeof navigator !== 'undefined' && 'wakeLock' in navigator;
}

export function keepScreenAwake(): () => void {
  if (!supportsWakeLock()) return () => {};
  let active = true;
  let sentinel: WakeLockSentinel | null = null;
  let pending = false;

  const acquire = async () => {
    if (
      !active ||
      pending ||
      sentinel ||
      document.visibilityState !== 'visible'
    )
      return;
    pending = true;
    try {
      const next = await navigator.wakeLock.request('screen');
      if (!active) {
        void next.release().catch(() => {});
        return;
      }
      sentinel = next;
      next.addEventListener('release', () => {
        if (sentinel === next) sentinel = null;
      });
    } catch {
      // Browser may deny wake lock (battery saver, policy, or headless mode).
    } finally {
      pending = false;
    }
  };

  const onVisibilityChange = () => {
    if (document.visibilityState === 'visible') void acquire();
  };

  document.addEventListener('visibilitychange', onVisibilityChange);
  void acquire();

  return () => {
    active = false;
    document.removeEventListener('visibilitychange', onVisibilityChange);
    const current = sentinel;
    sentinel = null;
    if (current) void current.release().catch(() => {});
  };
}
