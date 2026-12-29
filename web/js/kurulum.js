// Barbossa ERP - telefona kurulum rehberi ve bildirimler
import { sb, D, $, $$, icerik, bildir, baslik, bekci, yonetici } from './ortak.js';
import { V, yukle, ayar, ayarYaz } from './veri.js';
import { VAPID_PUBLIC_KEY } from './config.js';

let kurulumOlayi = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); kurulumOlayi = e; });

const IOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const kurulu = () => window.matchMedia('(display-mode: standalone)').matches || !!navigator.standalone;
const destek = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
// Bu cihazda bilerek kapatıldıysa program kendiliğinden yeniden açmaz
const KAPALI = 'barbossa-bildirim-kapali';
const kapaliMi = () => { try { return localStorage.getItem(KAPALI) === '1'; } catch { return false; } };
const kapaliYaz = (d) => { try { if (d) localStorage.setItem(KAPALI, '1'); else localStorage.removeItem(KAPALI); } catch { /* depolama kapalı */ } };
// Telefonda bildirim açılmadıysa ana panel hatırlatır (bilgisayarda söylemez)
export const bildirimYok = () => navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches && !kapaliMi() && !('Notification' in window && Notification.permission === 'granted');

const VAKIT = [['bildirim_sabah', 'Sabah', '09:00'], ['bildirim_ogle', 'Gün ortası', '12:30']]; // sunucudaki program da aynı saatleri varsayar
const SAATLER = Array.from({ length: 29 }, (_, i) => `${String(7 + Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);

export async function gorKurulum() {
  const gecerli = bekci(), yon = yonetici();
  baslik(D.ben ? 'Telefon ve bildirimler' : 'Telefona kurulum', !!D.ben);
  if (yon) await yukle().catch(() => {});
  const izin = 'Notification' in window ? Notification.permission : 'yok', ab = destek() && izin === 'granted' ? await abonelik() : null, acik = !!ab && !kapaliMi();
  if (!gecerli()) return;
  const durum = !D.ben ? '<p class="soluk">Bildirimleri açmak için önce giriş yap.</p>'
    : !destek() ? `<p>${IOS && !kurulu() ? '<b>Önce programı ana ekrana ekle</b>, aşağıda anlatıyor. Sonra oradan açıp yeniden bu sayfaya gel.' : 'Bu tarayıcı bildirimi desteklemiyor. Telefonda Chrome ile aç.'}</p>`
    : izin === 'denied' ? '<p><b>Bu cihazda bildirim engellenmiş.</b> Telefonun ayarlarında Bildirimler bölümünden Barbossa ERP\'ye izin ver, sonra buraya dön.</p>'
    : acik ? '<p style="margin-bottom:8px"><b class="arti">Bu cihazda açık.</b></p><div class="dugmeler" style="margin-top:0"><button type="button" class="btn ikincil" id="push-dene">Deneme bildirimi gönder</button><button type="button" class="btn ikincil" id="push-kapat">Bu cihazda kapat</button></div>'
    : '<button type="button" class="btn tam" id="push-btn">Bildirimleri aç</button><p class="soluk" style="margin:7px 0 0">Telefon bir kez izin sorar, sonra bir daha sormaz. Açılınca hemen bir deneme bildirimi gelir.</p>';
  icerik.innerHTML = `
    <section class="kart"><h2>Bildirimler</h2>
      ${yon ? '<p style="margin:0 0 8px">Sabah günü yaklaşan ödemeler, alacaklar ve kur; gün ortasında yeniden kur gelir. Kur, ING\'nin euro ve dolar alışı ile Merkez Bankası\'nın satışıdır.</p>' : '<p class="soluk">Usta talepleri ve teslim bildirimleri için aç.</p>'}
      ${durum}
      ${yon ? `<div class="ikili-alan" style="margin-top:10px">${VAKIT.map(([k, a, v]) => `<div><label for="bs-${k}" style="margin-top:4px">${a}</label><select id="bs-${k}" data-vakit="${k}">${SAATLER.map((s) => `<option value="${s}" ${(ayar(k) || v) === s ? 'selected' : ''}>${s.replace(':', '.')}</option>`).join('')}<option value="yok" ${ayar(k) === 'yok' ? 'selected' : ''}>Gönderme</option></select></div>`).join('')}</div>` : ''}</section>
    ${kurulu() ? '' : `<section class="kart"><h2>iPhone'a kurma (Safari)</h2>
      <ol class="adim-liste">
        <li>Bu sayfayı <b>Safari</b> ile aç.</li>
        <li><b>Paylaş</b> düğmesine dokun (yukarı ok olan kare).</li>
        <li>Listeyi kaydırıp <b>Ana Ekrana Ekle</b>'yi seç, sonra <b>Ekle</b>'ye dokun.</li>
        <li>Ana ekrandaki <b>Barbossa ERP</b> simgesinden aç ve giriş yap.</li>
        <li>Menüden <b>Ayarlar ve yedek</b>, sonra <b>Telefon ve bildirimler</b>'e gir, <b>Bildirimleri aç</b>'a bas.</li>
      </ol></section>
    <section class="kart"><h2>Android'e kurma (Chrome)</h2>
      ${kurulumOlayi ? '<button type="button" class="btn tam" id="kur-btn">Uygulamayı yükle</button>' : `<ol class="adim-liste">
        <li>Sayfayı <b>Chrome</b> ile aç.</li>
        <li>Sağ üstteki <b>⋮</b> menüsünden <b>Uygulamayı yükle</b> ya da <b>Ana ekrana ekle</b>'yi seç.</li>
        <li>Ana ekrandaki simgeden açıp giriş yap, sonra bildirimleri aç.</li></ol>`}</section>`}
    ${!D.ben ? '<a class="btn tam" href="#/giris">Giriş sayfasına dön</a>' : ''}`;
  $('#kur-btn')?.addEventListener('click', async () => { kurulumOlayi.prompt(); await kurulumOlayi.userChoice; kurulumOlayi = null; gorKurulum(); });
  $('#push-btn')?.addEventListener('click', async (e) => { const b = e.currentTarget; b.disabled = true; try { kapaliYaz(false); if (await pushAc(true)) await dene(); } finally { b.disabled = false; if (gecerli()) gorKurulum(); } });
  $('#push-dene')?.addEventListener('click', async (e) => { const b = e.currentTarget; b.disabled = true; try { if (await pushAc(true)) await dene(); } finally { b.disabled = false; } });
  $('#push-kapat')?.addEventListener('click', async () => { kapaliYaz(true); const a = await abonelik(); if (a) { await sb.from('push_abonelikleri').delete().eq('endpoint', a.endpoint); await a.unsubscribe().catch(() => {}); } bildir('Bu cihaza bildirim gelmeyecek'); if (gecerli()) gorKurulum(); });
  $$('[data-vakit]').forEach((x) => (x.onchange = async () => { await ayarYaz(x.dataset.vakit, x.value); bildir(x.value === 'yok' ? 'Bu bildirim gönderilmeyecek' : `Her gün ${x.value.replace(':', '.')}`); }));
}

function b64(s) {
  const p = '='.repeat((4 - (s.length % 4)) % 4);
  const r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from([...r].map((c) => c.charCodeAt(0)));
}
const abonelik = async () => { try { const r = await navigator.serviceWorker.getRegistration(); return (await r?.pushManager.getSubscription()) || null; } catch { return null; } };

// Bu cihazı kaydeder; izin penceresi yalnız düğmeye basınca, telefonun kendisinden çıkar
async function pushAc(gorunur = false) {
  try {
    const izin = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    if (izin !== 'granted') { if (gorunur) bildir('Bildirim izni verilmedi', true); return false; }
    const reg = await navigator.serviceWorker.ready;
    const ab = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(VAPID_PUBLIC_KEY) }));
    const j = ab.toJSON();
    await sb.from('push_abonelikleri').delete().eq('endpoint', j.endpoint);
    const { error } = await sb.from('push_abonelikleri').insert({ kullanici_id: D.ben.id, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth });
    if (error && !/duplicate/i.test(error.message)) throw error;
    return true;
  } catch (e) {
    console.error(e);
    if (gorunur) bildir('Bildirim açılamadı: ' + e.message, true);
    return false;
  }
}
// Sunucudan bu telefona gerçek bir bildirim: çalıştığı hemen görülsün
async function dene() {
  if (!yonetici()) { bildir('Bildirimler açık'); return; }
  const a = await abonelik(), { error } = await sb.functions.invoke('gunluk', { body: { is: 'deneme', endpoint: a?.endpoint } });
  if (!error) { bildir('Bildirimler açık, deneme bildirimi yolda'); return; }
  let m = error.message; try { m = (await error.context.json()).hata || m; } catch { /* gövdesi yok */ }
  bildir('Deneme gönderilemedi: ' + m, true);
}
// İzin zaten verildiyse aboneliği sessizce bu kullanıcıya bağla
export function pushSessizYenile() {
  if (destek() && Notification.permission === 'granted' && !kapaliMi()) pushAc(false);
}
