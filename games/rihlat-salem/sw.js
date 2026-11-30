/* يخزّن اللعبة ومحرك الرسوم بعد أول فتح لتعمل دون إنترنت (شبكات المدارس المتقطعة). */
const CACHE = 'rihlat-salem-v2';
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'js/content-1.js', 'js/content-2.js', 'js/content-3.js', 'js/audio.js', 'js/ui.js', 'js/game.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = e.request.url; if (e.request.method !== 'GET') return;
  const lib = u.includes('three.js/0.185.0') || u.includes('three@0.185.0');
  if (lib) { e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => { const cp = res.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); return res; }))); return; }
  if (new URL(u).origin === location.origin) e.respondWith(fetch(e.request).then(res => { const cp = res.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); return res; }).catch(() => caches.match(e.request)));
});
