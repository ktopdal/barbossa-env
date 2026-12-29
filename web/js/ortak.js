// Barbossa ERP - ortak yardımcılar: bağlantı, biçimler, bildirim, pencere, sayfa başlığı
import { SUPABASE_URL, SUPABASE_ANON_KEY, PARA_BIRIMI } from './config.js';

// no: sayfa değişince artar; geç gelen bir sayfa yeni sayfanın üstüne yazmasın diye denetlenir. yazma: veritabanına kaç kez yazıldı
export const gezinti = { no: 0, yazma: 0 };

// Kütüphane kendi sitemizden yüklenir (js/vendor/supabase.js)
export const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'barbossa-env-oturum' },
  // Her yazma işaretlenir; ekranlar bundan sonra veriyi yeniden okur (veri.js, yukle)
  global: { fetch: (adres, s) => { if (s?.method && !['GET', 'HEAD'].includes(s.method.toUpperCase())) gezinti.yazma++; return fetch(adres, s); } },
});

export const D = { ben: null, gruplar: [], sayfalar: [], kanal: null };
export const bekci = () => { const n = gezinti.no; return () => n === gezinti.no; };
export const $ = (s, k = document) => k.querySelector(s);
export const $$ = (s, k = document) => [...k.querySelectorAll(s)];
export const icerik = $('#icerik');

export const DURUMLAR = {
  talep: 'Talep',
  siparis: 'Sipariş verildi',
  alindi: 'Alındı',
  takildi: 'Takıldı',
  gerek_yok: 'Gerek yok',
};
export const ROL_ADI = { yonetici: 'Yönetici', satinalma: 'Satınalma', usta: 'Usta' };

export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sayiFmt = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const para = (n, birim = PARA_BIRIMI) => (n == null || n === '' ? '–' : sayiFmt.format(Number(n)) + (birim ? ' ' + birim : ''));
export const adetFmt = (n) => (n == null ? '' : new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 3 }).format(Number(n)));
export const tarih = (t) => new Date(t).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
export const rozet = (d) => `<span class="rozet d-${d}">${esc(DURUMLAR[d] || d)}</span>`;
export const yetkili = () => D.ben && ['yonetici', 'satinalma'].includes(D.ben.rol);
export const yonetici = () => D.ben?.rol === 'yonetici';
export const trKucuk = (s) => String(s ?? '').toLocaleLowerCase('tr-TR');
// AHMET -> Ahmet
export const trBaslik = (s) => trKucuk(s).replace(/(^|[\s-])(\S)/g, (_, a, b) => a + b.toLocaleUpperCase('tr-TR'));
// Türkçe ekler: Ayşe'nin, Ocak'ta, 7 parçanın 2'si
const sonUnlu = (s) => [...trKucuk(s)].reverse().find((c) => 'aeıioöuü'.includes(c)) || 'e';
export const ekIn = (ad) => `${ad}'${/[aeıioöuü]$/.test(trKucuk(ad)) ? 'n' : ''}${{ a: 'ı', ı: 'ı', e: 'i', i: 'i', o: 'u', u: 'u', ö: 'ü', ü: 'ü' }[sonUnlu(ad)]}n`;
export const ekDe = (ad) => `${ad}'${/[fstkçşhp]$/.test(trKucuk(ad)) ? 't' : 'd'}${'aıou'.includes(sonUnlu(ad)) ? 'a' : 'e'}`;
export const ekSi = (n) => {
  const b = n % 10;
  return `${n}'${b ? { 1: 'i', 2: 'si', 3: 'ü', 4: 'ü', 5: 'i', 6: 'sı', 7: 'si', 8: 'i', 9: 'u' }[b] : { 0: n ? 'ü' : 'ı', 10: 'u', 20: 'si', 30: 'u', 40: 'ı', 50: 'si', 60: 'ı', 70: 'i', 80: 'i', 90: 'ı' }[n % 100]}`;
};
export const veBagla = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' ve ' + l[l.length - 1]);
// Giriş sistemi en az 6 karakter ister; daha kısa yazılan şifre girişte ve kayıtta aynı ekle tamamlanır
export const sifreTamamla = (s) => (s && s.length < 6 ? s + '#barbossa' : s);
// "1.234,56" ve "1234.56" yazımlarını okur
export const sayiOku = (s) => {
  s = String(s ?? '').trim().replace(/\s/g, '');
  if (!s) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); // 15.000 = on beş bin
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};
// Girdi kutusunda gösterim (düzenlenebilir, binlik ayraçsız)
export const sayiYaz = (n) => (n == null || n === '' ? '' : String(Math.round(Number(n) * 1e6) / 1e6).replace('.', ','));

let bildirimZaman;
export function bildir(metin, hata = false) {
  const b = $('#bildirim');
  b.textContent = metin;
  b.className = hata ? 'hata' : '';
  b.hidden = false;
  clearTimeout(bildirimZaman);
  bildirimZaman = setTimeout(() => (b.hidden = true), hata ? 6000 : 2500);
}
export function hataVarsa(error) {
  if (error) {
    console.error(error);
    bildir(/fetch|network|load failed/i.test(error.message || '') ? 'Bağlantı yok, kaydedilmedi. İnterneti kontrol edip tekrar dene.' : error.message || String(error), true);
    throw error;
  }
}

// Sayfa başlığı. geri: geri düğmesi; alt: başlığın altındaki satır (HTML), null ise aynı sayfada olduğu gibi kalır; eylem: sağdaki düğmeler (HTML)
export function baslik(m, secenek = true) {
  const { geri = true, alt = '', eylem = '' } = typeof secenek === 'object' ? secenek : { geri: secenek };
  const ayni = !$('#ust').hidden && $('#baslik').textContent === m;
  $('#ust').hidden = false;
  $('#baslik').textContent = m;
  if (alt != null || !ayni) $('#altbaslik').innerHTML = alt ?? '';
  $('#eylem').innerHTML = eylem;
  $('#geri').hidden = !geri;
  document.title = `${m} · Barbossa ERP`;
}

export function modal(html, hazir) {
  const onceki = document.activeElement;
  const arka = document.createElement('div');
  arka.className = 'modal-arka';
  arka.innerHTML = `<div class="modal" role="dialog" aria-modal="true" tabindex="-1">${html}</div>`;
  const tus = (e) => { if (e.key === 'Escape' && arka === document.body.querySelector('.modal-arka:last-of-type')) kapat(); };
  const kapat = () => { arka.remove(); document.removeEventListener('keydown', tus); if (onceki?.isConnected) onceki.focus?.({ preventScroll: true }); };
  // Yalnız dışarıda başlayıp dışarıda biten tıklama kapatır (yazı seçerken yanlışlıkla kapanmasın)
  let disarida = false;
  arka.addEventListener('pointerdown', (e) => { disarida = e.target === arka; });
  arka.addEventListener('click', (e) => { if ((e.target === arka && disarida) || e.target.closest('[data-kapat]')) kapat(); });
  document.addEventListener('keydown', tus);
  document.body.appendChild(arka);
  hazir?.(arka.firstElementChild, kapat);
  return kapat;
}

// Dosyayı bilgisayara ya da telefona indirir
export function indir(dosya) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(dosya); a.download = dosya.name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
}

export async function sayfalarYukle() {
  const s = await sb.from('sayfalar').select('*').order('sira').order('id');
  if (!s.error) D.sayfalar = s.data || [];
}

// Supabase tek sorguda en fazla 1000 satır döndürür; hepsini sayfa sayfa çeker
export async function hepsiniGetir(tablo, alanlar = '*', sira = 'id') {
  const tum = [];
  for (let bas = 0; ; bas += 1000) {
    const r = await sb.from(tablo).select(alanlar).order(sira).range(bas, bas + 999);
    if (r.error) return { data: tum, error: r.error };
    tum.push(...r.data);
    if (r.data.length < 1000) return { data: tum, error: null };
  }
}
