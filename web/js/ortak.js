// Barbossa ERP - ortak yardımcılar: bağlantı, biçimler, bildirim, pencere, sayfa başlığı
import { SUPABASE_URL, SUPABASE_ANON_KEY, PARA_BIRIMI } from './config.js';
import { izliFetch } from './gunluk.js';
import { denemeYaz } from './deneme.js';
import { ikon } from './ikon.js';
export { ikon };

// no: sayfa değişince artar; geç gelen bir sayfa yeni sayfanın üstüne yazmasın diye denetlenir. yazma: veritabanına kaç kez yazıldı (kalemYazma: malzeme listelerine)
// deneme: deneme siparişinin sayfası açıksa onun numarası (veri.js, ayir)
export const gezinti = { no: 0, yazma: 0, kalemYazma: 0, deneme: 0 };

// Bir şey yazılınca menüdeki ve zildeki sayılar tazelensin (app.js dinler)
let yazildiBekler = 0;
const yazildi = (r) => { clearTimeout(yazildiBekler); yazildiBekler = setTimeout(() => dispatchEvent(new Event('yazildi')), 1200); return r; };

// Kütüphane kendi sitemizden yüklenir (js/vendor/supabase.js)
export const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'barbossa-env-oturum' },
  // Her yazma işaretlenir; ekranlar bundan sonra veriyi yeniden okur (veri.js, yukle). Yazılanlar değişiklik günlüğüne de girer; deneme siparişininkiler kendi deposuna gider (deneme.js).
  global: { fetch: (adres, s) => { if (s?.method && !['GET', 'HEAD'].includes(s.method.toUpperCase())) { gezinti.yazma++; if (/\/(kalemler|sayfalar|rpc)\b/.test(adres)) gezinti.kalemYazma++; return ((gezinti.deneme && denemeYaz(gezinti.deneme, adres, s)) || izliFetch(adres, s)).then(yazildi); } return izliFetch(adres, s); } },
});

export const D = { ben: null, gruplar: [], sayfalar: [], kanal: null };
export const bekci = () => { const n = gezinti.no; return () => n === gezinti.no; };
export const $ = (s, k = document) => k.querySelector(s);
export const $$ = (s, k = document) => [...k.querySelectorAll(s)];
export const icerik = $('#icerik');

export const DURUMLAR = {
  talep: 'Talep',
  siparis: 'Satın alınıyor',
  alindi: 'Alındı',
  takildi: 'Takıldı',
  gerek_yok: 'Gerek yok',
};
export const ROL_ADI = { yonetici: 'Yönetici', satinalma: 'Satın alma', usta: 'Usta' };

export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sayiFmt = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const para = (n, birim = PARA_BIRIMI) => (n == null || n === '' ? '–' : sayiFmt.format(Number(n)) + (birim ? ' ' + birim : ''));
export const adetFmt = (n) => (n == null ? '' : new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 3 }).format(Number(n)));
export const tarih = (t) => new Date(t).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
export const rozet = (d) => `<span class="rozet d-${d}">${esc(DURUMLAR[d] || d)}</span>`;
export const yetkili = () => D.ben && ['yonetici', 'satinalma'].includes(D.ben.rol);
export const yonetici = () => D.ben?.rol === 'yonetici';
export const trKucuk = (s) => String(s ?? '').toLocaleLowerCase('tr-TR');
// Arama ve ad karşılaştırma için: "ÖRNEK MARİN " ile "Örnek Marin" aynıdır
const HARF = { ı: 'i', ş: 's', ç: 'c', ğ: 'g', ü: 'u', ö: 'o', â: 'a', î: 'i', û: 'u' };
export const sade = (s) => trKucuk(s).replace(/[ışçğüöâîû]/g, (c) => HARF[c]).replace(/[^a-z0-9]+/g, ' ').trim();
// Dosya adında yalnız harf, rakam ve alt çizgi: "Envanter Sky 1 ŞÜKRÜ" -> Envanter_Sky_1_SUKRU
const BUYUK = { İ: 'I', Ş: 'S', Ç: 'C', Ğ: 'G', Ü: 'U', Ö: 'O', Â: 'A', Î: 'I', Û: 'U' };
export const dosyaMetni = (s) => String(s ?? '').normalize('NFC').replace(/[ışçğüöâîûİŞÇĞÜÖÂÎÛ]/g, (c) => HARF[c] || BUYUK[c]).replace(/[^\w-]+/g, '_').replace(/^_+|_+$/g, '');
const uzaklik = (a, b) => {
  let on = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const bu = [i];
    for (let j = 1; j <= b.length; j++) bu[j] = Math.min(on[j] + 1, bu[j - 1] + 1, on[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    on = bu;
  }
  return on[b.length];
};
// "Örnek Marin" ile "Ornek Marn" gibi büyük olasılıkla aynı yer olan adlar
export const benzer = (a, b) => {
  const x = sade(a).replace(/ /g, ''), y = sade(b).replace(/ /g, '');
  if (!x || !y) return false;
  if (x === y || (Math.min(x.length, y.length) >= 4 && (x.includes(y) || y.includes(x)))) return true;
  const n = Math.max(x.length, y.length);
  return n >= 4 && uzaklik(x, y) <= (n >= 8 ? 2 : 1);
};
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
// eylem { ad, yap }: yazının yanında bir düğme de çıkar ("Geri al"), çubuk altı saniye durur
export function bildir(metin, hata = false, eylem = null) {
  const b = $('#bildirim');
  b.textContent = metin;
  b.className = hata ? 'hata' : '';
  if (eylem) {
    const d = document.createElement('button');
    d.type = 'button'; d.textContent = eylem.ad;
    d.onclick = () => { b.hidden = true; eylem.yap(); };
    b.append(' ', d);
  }
  b.hidden = false;
  clearTimeout(bildirimZaman);
  bildirimZaman = setTimeout(() => (b.hidden = true), hata || eylem ? 6000 : 2500);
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
  document.body.classList.toggle('altta', geri); // telefonda alt sayfalarda başlığa yer açılsın
  document.title = `${m} · Barbossa ERP`;
}

export function modal(html, hazir, sinif = '') {
  const onceki = document.activeElement;
  const arka = document.createElement('div');
  arka.className = `modal-arka ${/^(genis|dar)$/.test(sinif) ? '' : sinif}`;
  arka.innerHTML = `<div class="modal ${sinif === 'genis' ? 'genis' : ''}" role="dialog" aria-modal="true" tabindex="-1">${html}</div>`;
  const tus = (e) => { if (e.key === 'Escape' && arka === document.body.querySelector('.modal-arka:last-of-type')) kapat(); };
  const kapat = () => { arka.remove(); document.removeEventListener('keydown', tus); if (onceki?.isConnected && !document.querySelector('.modal-arka')) onceki.focus?.({ preventScroll: true }); };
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

// Telefonda paylaşma menüsünü açar; bilgisayarda ve paylaşılamıyorsa indirir
export async function dosyaVer(dosya, yazi) {
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [dosya] })) { try { await navigator.share({ files: [dosya] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  indir(dosya); bildir(yazi);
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
// Sık kullanılmayan "Excel" düğmesi: bilgisayarda yazılı, telefonda yalnız simge
export const excelDugme = (id) => `<button type="button" class="btn ikincil simge" id="${id}" aria-label="Excel olarak indir">${ikon('dosya', 16)}<span>Excel</span></button>`;
// Açıklama satırı yalnız geniş ekranda görünür; telefonda yer kaplamasın
export const genisYazi = (m) => `<span class="yalniz-genis">${m}</span>`;
