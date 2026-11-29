// The site no longer uses a service worker. Earlier builds registered one (gatsby-plugin-offline)
// that served a cached copy of the old home page. Browsers that still have it fetch this file as
// its update; this version unregisters itself and reloads open tabs so they get the live site.
self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', event => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.map(key => caches.delete(key)));
      await self.registration.unregister();
      const tabs = await self.clients.matchAll({ type: 'window' });
      tabs.forEach(tab => tab.navigate(tab.url));
    })(),
  );
});
