// Virtues: keeps a copy of the app on the device so it opens without a connection, and writes the reminders.
importScripts('core.js');

const CACHE = 'virtues-v7';
const SHELL = ['./', 'index.html', 'core.js', 'lore.js', 'tree.js', 'garden.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'sky-base.jpg', 'sky-front.webp', 'sky-rays-a.webp', 'sky-rays-b.webp', 'sky-far.webp', 'sky-near.webp'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const font = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (url.origin !== location.origin && !font) return;
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(req);
    const net = fetch(req).then(r => { if (r && (r.ok || r.type === 'opaque')) c.put(req, r.clone()); return r; }).catch(() => hit);
    if (font) return hit || net;                      // fonts never change: the saved copy first
    if (!hit) return net;
    // the app itself: the newest version when the network answers within 3 s, otherwise the saved copy
    return Promise.race([net, new Promise(res => setTimeout(() => res(hit), 3000))]);
  }));
});

// The page keeps a copy of its data in IndexedDB; nothing about the virtues ever leaves the device.
function readState() {
  return new Promise(res => {
    try {
      const r = indexedDB.open('virtues', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onerror = () => res(null);
      r.onsuccess = () => {
        const g = r.result.transaction('kv', 'readonly').objectStore('kv').get('state');
        g.onerror = () => { r.result.close(); res(null); };
        g.onsuccess = () => { let s = null; try { s = JSON.parse(g.result); } catch (err) {} r.result.close(); res(s); };
      };
    } catch (err) { res(null); }
  });
}

// A push carries no text. It only says "now": the reminders are written here, from the counters on this device.
self.addEventListener('push', e => {
  e.waitUntil((async () => {
    const list = self.V.composeReminders(self.V.cleanState(await readState()), new Date());
    if (!list.length) list.push({ tag: 'virtues', title: 'Virtues', body: 'Выберите первую добродетель.' });
    for (const n of list) await self.registration.showNotification(n.title, { body: n.body, tag: n.tag, icon: 'icon-192.png' });
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => (cs.length ? cs[0].focus() : self.clients.openWindow('./'))));
});
