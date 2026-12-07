// KitPilot service worker: the app opens offline; online, the page always loads fresh.
const V = 'kitpilot-v2';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || r.cache === 'no-store') return;
  const u = new URL(r.url);
  // The page itself: network first so updates arrive at once, cached copy when offline.
  if (r.mode === 'navigate') {
    // no-cache: always ask the server, so a reload never shows a stale copy.
    e.respondWith(fetch(r.url, {cache: 'no-cache', credentials: 'same-origin'}).then(res => res.redirected ? fetch(r) : res).then(res => {
      const cp = res.clone(); caches.open(V).then(c => c.put('./index.html', cp)); return res;
    }).catch(() => caches.match('./index.html')));
    return;
  }
  // Icons, manifest and fonts: serve the cached copy, refresh it in the background.
  if (u.origin === location.origin || /(^|\.)fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) {
    e.respondWith(caches.match(r).then(hit => {
      const net = fetch(r).then(res => {
        if (res.ok || res.type === 'opaque') { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); }
        return res;
      }).catch(() => hit);
      return hit || net;
    }));
  }
});
