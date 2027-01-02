// Barbossa ERP service worker: çevrimdışı kabuk + web push
const SURUM = 'barbossa-erp-v47';
const KABUK = ['./', 'index.html', 'manifest.webmanifest', 'css/style.css', 'css/mesaj.css', 'js/vendor/supabase.js',
  ...['app', 'arama', 'belge', 'belgelerim', 'bildirim-plan', 'bilgi', 'cikti', 'config', 'deneme', 'duzenli', 'excel', 'fis', 'formlar', 'gecmis', 'gorsel', 'gunluk', 'hatirlatma', 'ikon', 'kanal', 'kaydir', 'kisisel', 'kur', 'kurulum', 'maliyet', 'malzeme', 'mesaj', 'mesaj-bagla', 'mesaj-gercek', 'mesaj-kart', 'mesaj-ornek', 'mesaj-ortak', 'mesaj-paket', 'mesaj-veri', 'musteri', 'nakit', 'opsiyon', 'ortak', 'ozet', 'ozetbelge', 'panel', 'pdf', 'pdf-baslik', 'pdf-yazi', 'personel', 'satinalma', 'secenek', 'secim', 'siparisdosya', 'talep', 'tedarikci', 'tekne', 'tekneciz', 'tuval', 'veri', 'webpush', 'yazi', 'yedek', 'yonetim'].map((m) => `js/${m}.js`),
  'img/kapak-sky.jpg', 'img/kapak-alya.jpg', 'icons/logo-beyaz.webp', 'icons/logo-siparis.jpg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/bildirim-96.png'];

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
  e.waitUntil((async () => {
    // Aynı konudaki eski bildirim kalkar, yenisi sesiyle gelir
    if (v.grup) try { (await self.registration.getNotifications()).forEach((n) => { if (n.data?.grup === v.grup) n.close(); }); } catch { /* desteklemiyorsa ikisi de durur */ }
    await self.registration.showNotification(v.baslik || 'Barbossa ERP', {
      body: v.metin || '',
      icon: 'icons/icon-192.png',
      badge: 'icons/bildirim-96.png', // Android'de üst çubuktaki tek renkli simge
      tag: v.grup ? `${v.grup}-${Date.now()}` : v.etiket,
      data: { url: v.url || './', grup: v.grup },
    });
    if (v.sayi && self.navigator.setAppBadge) await self.navigator.setAppBadge(v.sayi).catch(() => {});
  })());
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const hedef = new URL(e.notification.data.url, self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((l) => {
    for (const c of l) if ('focus' in c) return c.focus().then((w) => w.navigate(hedef)).catch(() => self.clients.openWindow(hedef));
    return self.clients.openWindow(hedef);
  }));
});
