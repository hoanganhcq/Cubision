type InstallEvent = Event & { prompt: () => Promise<unknown> };
export const offline = $state({
  online: navigator.onLine,
  ready: false,
  fullExport: lastExport('full'),
  failed: false,
  waiting: false,
  later: false,
  applying: false,
  blocked: false,
  updateError: false,
  standalone:
    matchMedia('(display-mode: standalone)').matches ||
    ('standalone' in navigator && navigator.standalone === true),
  installed: false,
  install: undefined as InstallEvent | undefined,
  enabled: import.meta.env.PROD && 'serviceWorker' in navigator,
});
let registration: ServiceWorkerRegistration | undefined;
function ask(worker: ServiceWorker, message: string) {
  return new Promise<unknown>((resolve, reject) => {
    const channel = new MessageChannel();
    const timer = setTimeout(() => {
      channel.port1.close();
      reject(Error('Timeout'));
    }, 12000);
    channel.port1.onmessage = (e) => {
      clearTimeout(timer);
      channel.port1.close();
      resolve(e.data);
    };
    worker.postMessage(message, [channel.port2]);
  });
}
export async function applyUpdate() {
  if (
    !registration?.waiting ||
    offline.applying ||
    document.querySelector('dialog[open]')
  )
    return;
  offline.applying = true;
  offline.blocked = false;
  offline.updateError = false;
  try {
    const result = await ask(registration.waiting, 'APPLY');
    if (result === 'other-tabs') offline.blocked = true;
    else if (!result) offline.updateError = true;
    else {
      // Only this explicit request can reload. Wait for the new controller.
      for (let n = 0; n < 100; n++) {
        if (
          registration.active?.state === 'activated' &&
          !registration.waiting &&
          navigator.serviceWorker.controller === registration.active
        ) {
          location.reload();
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      offline.updateError = true;
    }
  } catch {
    offline.updateError = true;
  }
  offline.applying = false;
}
export function connectOffline() {
  const lifetime = new AbortController();
  const options = { signal: lifetime.signal };
  const sync = () => {
    offline.online = navigator.onLine;
    if (offline.online)
      void registration?.update().catch(() => (offline.updateError = true));
  };
  window.addEventListener('online', sync, options);
  window.addEventListener('offline', sync, options);
  window.addEventListener(
    'storage',
    (e) => {
      if (e.key === 'cubision.export.full' || e.key === null)
        offline.fullExport = lastExport('full');
    },
    options,
  );
  window.addEventListener(
    'beforeinstallprompt',
    (e) => {
      if ('prompt' in e && typeof e.prompt === 'function') {
        e.preventDefault();
        offline.install = e as InstallEvent;
      }
    },
    options,
  );
  window.addEventListener(
    'appinstalled',
    () => {
      offline.installed = true;
      offline.install = undefined;
    },
    options,
  );
  async function register() {
    const reg = await navigator.serviceWorker.register('/sw.js', {
      updateViaCache: 'none',
    });
    if (lifetime.signal.aborted) return;
    registration = reg;
    const check = () => {
      offline.waiting = !!reg.waiting && !!reg.active;
      const worker = reg.installing;
      if (worker)
        worker.addEventListener(
          'statechange',
          () => {
            if (worker.state === 'installed' && reg.active) {
              offline.waiting = true;
              offline.updateError = false;
              offline.later = false;
            }
            if (worker.state === 'redundant') {
              offline.waiting = !!reg.waiting;
              if (reg.active) offline.updateError = true;
              else offline.failed = true;
            }
          },
          options,
        );
    };
    reg.addEventListener('updatefound', check, options);
    check();
    const active = (await navigator.serviceWorker.ready).active;
    offline.ready = !!active && (await ask(active, 'CHECK')) === true;
    offline.failed = !offline.ready;
  }
  if (offline.enabled) void register().catch(() => (offline.failed = true));
  return () => lifetime.abort();
}
export async function installApp() {
  const event = offline.install;
  if (!event) return;
  offline.install = undefined;
  await event.prompt().catch(() => {
    offline.installed = false;
  });
}
export function lastExport(kind: 'json' | 'csv' | 'full') {
  try {
    return localStorage.getItem('cubision.export.' + kind) ?? '';
  } catch {
    return '';
  }
}
export function markExport(kind: 'json' | 'csv' | 'full', date: string) {
  try {
    if (kind === 'full') offline.fullExport = date;
    localStorage.setItem('cubision.export.' + kind, date);
  } catch {
    /* optional browser metadata */
  }
}
