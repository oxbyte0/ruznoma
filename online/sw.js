/* Keeps the pages of this version, so the web version opens without a network. It never sees what a person writes. */
const NAME = 'ruznoma-__STAMP__', LIST = __LIST__;
self.addEventListener('install', (e) => e.waitUntil(caches.open(NAME).then((c) => c.addAll(LIST.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((l) => Promise.all(l.filter((k) => k.startsWith('ruznoma-') && k !== NAME).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => { const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return; e.respondWith(caches.open(NAME).then((c) => c.match(u.pathname.endsWith('/') ? 'index.html' : u.pathname, { ignoreSearch: true })).then((r) => r || fetch(e.request))); });
self.addEventListener('notificationclick', (e) => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then((l) => (l[0] ? l[0].focus() : self.clients.openWindow('./')))); });
