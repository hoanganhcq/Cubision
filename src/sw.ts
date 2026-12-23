/// <reference lib="webworker" />
import { cacheNames, clientsClaim, setCacheNameDetails } from 'workbox-core';
import { precacheAndRoute, getCacheKeyForURL } from 'workbox-precaching';

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: { url: string; revision: string | null }[];
};
setCacheNameDetails({ prefix: 'cubision', suffix: self.registration.scope });
const files = self.__WB_MANIFEST;
precacheAndRoute(files);
clientsClaim();

async function complete() {
  const cache = await caches.open(cacheNames.precache);
  const keys = new Set((await cache.keys()).map((k) => k.url));
  return (
    files.length > 0 &&
    files.every((f) =>
      keys.has(getCacheKeyForURL(typeof f === 'string' ? f : f.url) ?? ''),
    )
  );
}
async function handle(event: ExtendableMessageEvent) {
  const port = event.ports[0];
  if (!port) return;
  if (event.data === 'CHECK') port.postMessage(await complete());
  else if (event.data === 'APPLY') {
    if (!(await complete())) {
      port.postMessage(false);
      return;
    }
    // Only the requesting, locked tab may remain; never force another client to reload.
    const tabs = await self.clients.matchAll({
      type: 'window',
      includeUncontrolled: true,
    });
    if (
      tabs.length !== 1 ||
      tabs[0]?.id !==
        (event.source && 'id' in event.source ? event.source.id : null)
    ) {
      port.postMessage('other-tabs');
      return;
    }
    await self.skipWaiting();
    port.postMessage(true);
  }
}
self.addEventListener('message', (event) =>
  event.waitUntil(
    handle(event).catch(() => event.ports[0]?.postMessage(false)),
  ),
);
