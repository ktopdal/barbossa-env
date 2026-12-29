// Barbossa ERP service worker: çevrimdışı kabuk + web push
const SURUM = 'barbossa-erp-v14';
const KABUK = ['./', 'index.html', 'manifest.webmanifest', 'css/yazi.css', 'css/style.css', 'js/vendor/supabase.js',
  ...['app', 'config', 'excel', 'formlar', 'kurulum', 'malzeme', 'nakit', 'ortak', 'panel', 'pdf', 'pdf-yazi', 'satinalma', 'siparisdosya', 'talep', 'tekne', 'veri', 'yedek', 'yonetim'].map((m) => `js/${m}.js`),
  ...['400', '500', '600', '700'].flatMap((k) => [`fonts/barlow-latin-${k}-normal.woff2`, `fonts/barlow-latin-ext-${k}-normal.woff2`]),
  'fonts/barlow-semi-condensed-latin-600-normal.woff2', 'fonts/barlow-semi-condensed-latin-ext-600-normal.woff2',
  'icons/logo-beyaz.webp', 'icons/logo-siparis.jpg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SURUM).then((c) => c.addAll(KABUK.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((k) => Promise.all(k.filter((x) => x !== SURUM).map((x) => caches.delete(x))))
    .then(() => self.clients.claim()));
});

// Uygulama dosyaları: önce ağ, olmazsa önbellek. Supabase istekleri hiç önbelleğe alınmaz.
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' }) // tarayıcının eski kopyası yeni sürümle karışmasın
      .then((r) => {
        const kopya = r.clone();
        caches.open(SURUM).then((c) => c.put(e.request, kopya));
        return r;
      })
      .catch(() => caches.match(e.request).then((r) => r || caches.match('index.html')))
  );
});

self.addEventListener('push', (e) => {
  let v = {};
  try { v = e.data.json(); } catch { v = { baslik: 'Barbossa ERP', metin: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(v.baslik || 'Barbossa ERP', {
    body: v.metin || '',
    icon: 'icons/icon-192.png',
    badge: 'icons/icon-192.png',
    tag: v.etiket,
    data: { url: v.url || './' },
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const hedef = new URL(e.notification.data.url, self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((l) => {
    for (const c of l) { if ('focus' in c) { c.navigate(hedef); return c.focus(); } }
    return self.clients.openWindow(hedef);
  }));
});
