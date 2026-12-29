// Barbossa ERP - telefona kurulum rehberi ve bildirimler
import { sb, D, $, icerik, bildir, baslik } from './ortak.js';
import { VAPID_PUBLIC_KEY } from './config.js';

// ------------------------------------------------------------------
// Kurulum rehberi ve bildirimler
// ------------------------------------------------------------------
let kurulumOlayi = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); kurulumOlayi = e; });

export async function gorKurulum() {
  baslik('Telefona kurulum', !!D.ben);
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const kurulu = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const pushDestek = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const izin = 'Notification' in window ? Notification.permission : 'yok';
  icerik.innerHTML = `
    ${kurulu ? '<div class="kart ipucu">Uygulama ana ekrana kurulu.</div>' : ''}
    <div class="kart"><h2>iPhone (Safari)</h2>
      <ol class="adim-liste">
        <li>Bu sayfayı <b>Safari</b> ile açın (Chrome'da bildirim çalışmaz).</li>
        <li>Alttaki <b>Paylaş</b> düğmesine dokunun (yukarı ok olan kare).</li>
        <li>Listeyi kaydırıp <b>Ana Ekrana Ekle</b>'yi seçin, sonra sağ üstten <b>Ekle</b>'ye dokunun.</li>
        <li>Ana ekrandaki <b>Barbossa ERP</b> simgesinden uygulamayı açın ve giriş yapın.</li>
        <li>Aşağıdaki <b>Bildirimleri aç</b> düğmesine basıp <b>İzin Ver</b>'i seçin.</li>
      </ol>
      <p class="soluk">Bildirimler için iOS 16.4 veya üstü gerekir ve uygulama ana ekrandan açılmış olmalıdır.</p></div>
    <div class="kart"><h2>Android (Chrome)</h2>
      ${kurulumOlayi ? '<button class="btn tam" id="kur-btn">Uygulamayı yükle</button>' : `<ol class="adim-liste">
        <li>Sayfayı <b>Chrome</b> ile açın.</li>
        <li>Sağ üstteki <b>⋮</b> menüsünden <b>Uygulamayı yükle</b> ya da <b>Ana ekrana ekle</b>'yi seçin.</li>
        <li>Ana ekrandaki simgeden açıp giriş yapın, sonra bildirimleri açın.</li></ol>`}</div>
    <div class="kart"><h2>Bildirimler</h2>
      <p class="soluk">${!pushDestek ? (ios && !kurulu ? 'Önce uygulamayı ana ekrana ekleyin ve oradan açın.' : 'Bu tarayıcı bildirimleri desteklemiyor.')
        : izin === 'granted' ? 'Bildirim izni verilmiş.' : izin === 'denied' ? 'Bildirimler engellenmiş. Telefon ayarlarından Barbossa ERP için bildirimlere izin verin.' : 'Usta talepleri ve teslim bildirimleri için açın.'}</p>
      ${pushDestek && D.ben ? '<button class="btn tam" id="push-btn">Bildirimleri aç</button><div class="ara"></div><button class="btn ikincil tam" id="push-test">Bu cihazın kaydını yenile</button>' : ''}
      ${!D.ben ? '<p class="soluk">Bildirimleri açmak için önce giriş yapın.</p>' : ''}</div>
    ${!D.ben ? '<a class="btn tam" href="#/giris">Giriş sayfasına dön</a>' : ''}`;
  $('#kur-btn')?.addEventListener('click', async () => { kurulumOlayi.prompt(); await kurulumOlayi.userChoice; kurulumOlayi = null; gorKurulum(); });
  $('#push-btn')?.addEventListener('click', () => pushAc(true));
  $('#push-test')?.addEventListener('click', () => pushAc(true));
}

function b64(s) {
  const p = '='.repeat((4 - (s.length % 4)) % 4);
  const r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from([...r].map((c) => c.charCodeAt(0)));
}

async function pushAc(gorunur = false) {
  try {
    const izin = await Notification.requestPermission();
    if (izin !== 'granted') { if (gorunur) bildir('Bildirim izni verilmedi', true); return; }
    const reg = await navigator.serviceWorker.ready;
    let ab = await reg.pushManager.getSubscription();
    if (!ab) ab = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(VAPID_PUBLIC_KEY) });
    const j = ab.toJSON();
    await sb.from('push_abonelikleri').delete().eq('endpoint', j.endpoint);
    const { error } = await sb.from('push_abonelikleri').insert({ kullanici_id: D.ben.id, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth });
    if (error && !/duplicate/i.test(error.message)) throw error;
    if (gorunur) bildir('Bildirimler açık');
  } catch (e) {
    console.error(e);
    if (gorunur) bildir('Bildirim açılamadı: ' + e.message, true);
  }
}
// İzin zaten verildiyse aboneliği sessizce bu kullanıcıya bağla
export function pushSessizYenile() {
  if ('Notification' in window && Notification.permission === 'granted' && 'serviceWorker' in navigator) pushAc(false);
}
