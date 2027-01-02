// Barbossa ERP - Mesajlar'ın verisi ve işleri. Ekranlar yalnız buradan okur, yalnız buradan yazar.
// 1. aşama: veriler bellektedir ve örnektir; hiçbir şey veritabanına yazılmaz, hiçbir mesaj gönderilmez. WhatsApp bağlanınca yalnız bu dosya değişir.
import { HAZIR_YAZILAR, ONERI, SONRAKI, ornek } from './mesaj-ornek.js';
import { KANAL, TEL, bol, kanalMetni, duzMetin } from './mesaj-ortak.js';
import { sade } from './ortak.js';

const GUN = 864e5;
export const BEN = 'Kerem', DIGERI = 'Ülkü';
export const M = { kisiler: new Map(), gorusmeler: [], paketler: [], sablonlar: [], etiketler: [], yazilar: null, sessiz: { acik: true, bas: '22:00', bit: '08:00' }, tekBildirim: true };

// ------------------------------------------------------------------ haber: değişeni ekrana söyler
const dinleyen = new Set();
export const dinle = (f) => { dinleyen.add(f); return () => dinleyen.delete(f); };
const haber = (tur, g, ek) => dinleyen.forEach((f) => f(tur, g, ek));
const saatler = new Set();
const sonra = (ms, f) => { const t = setTimeout(() => { saatler.delete(t); f(); }, ms); saatler.add(t); };

let no = 0;
const yeniNo = () => `m${++no}`;
const ileri = ([g, s]) => { const d = new Date(Date.now() + g * GUN); d.setHours(s, 0, 0, 0); return d.getTime(); };
// Örnekleri başa alır
export function kur() {
  saatler.forEach(clearTimeout); saatler.clear();
  const o = ornek(), simdi = Date.now();
  M.kisiler = new Map(o.kisiler.map((k) => [k.id, { notlar: [], ...k }]));
  M.gorusmeler = o.gorusmeler.map((g) => ({ ...g, hatirlat: g.hatirlat ? ileri(g.hatirlat) : null, gonderim: null, kayitlar: g.kayitlar.map(({ dk, ...r }) => ({ ...r, id: yeniNo(), z: simdi - dk * 6e4 })) }));
  M.paketler = o.paketler; M.sablonlar = o.sablonlar; M.etiketler = o.etiketler;
  if (M.yazilar) yazilariYerlestir();
  haber('hepsi');
}
// Paketlerin yazıları onun kendi "Hazır Yazılar" sayfasından gelir
function yazilariYerlestir() {
  for (const p of M.paketler) for (const a of p.adim) {
    const t = a.kart && M.yazilar.get(a.kart);
    if (!t || a.degisti) continue;
    const y = a.bas ? t.match(a.bas)?.[0] : t;
    if (y?.trim()) a.metin = y.trim();
  }
}
export async function yazilariAl() {
  if (M.yazilar) return;
  try {
    const r = await fetch(HAZIR_YAZILAR, { signal: AbortSignal.timeout?.(8000) });
    if (!r.ok) return;
    M.yazilar = new Map((await r.json()).kartlar.filter((k) => k.metin).map((k) => [k.id, k.metin.replace(/\r/g, '').replace(/[ \t]+$/gm, '')]));
    yazilariYerlestir(); haber('paket');
  } catch { /* sayfaya ulaşılamadı: kısa örnek yazılar durur */ }
}

// ------------------------------------------------------------------ okuma
export const gorusme = (id) => M.gorusmeler.find((g) => g.id === id);
export const kisi = (g) => M.kisiler.get(g.kisi);
const konusma = (r) => r.yon === 'gelen' || r.yon === 'giden';
export const sonKayit = (g) => g.kayitlar.findLast(konusma);
export const hal = (g) => (g.kapali ? 'kapali' : sonKayit(g)?.yon === 'gelen' ? 'bekliyor' : 'cevap');
const sonGelen = (g) => g.kayitlar.findLast((r) => r.yon === 'gelen');
// Müşterinin cevapsız kalan ilk mesajı: sıra buna göre
export const bekleyis = (g) => { const i = g.kayitlar.findLastIndex((r) => r.yon === 'giden'); return (g.kayitlar.slice(i + 1).find((r) => r.yon === 'gelen') || sonKayit(g)).z; };
// Meta'nın 24 saati: müşterinin son mesajından başlar. az: üç saatten az kaldı
export function sure(g) {
  const s = sonGelen(g);
  if (!s) return { tur: 'doldu', kalan: 0, z: 0 };
  const bitis = s.z + GUN, kalan = bitis - Date.now();
  return { tur: kalan <= 0 ? 'doldu' : kalan < 3 * 36e5 ? 'az' : 'acik', kalan: Math.max(0, kalan), bitis, z: s.z };
}
export const bekleyenSayi = (kanal) => M.gorusmeler.filter((g) => hal(g) === 'bekliyor' && (!kanal || g.kanal === kanal)).length;
export const digerYazismalar = (g) => M.gorusmeler.filter((x) => x.kisi === g.kisi && x !== g);
export const ilkYazdi = (g) => g.kayitlar.find((r) => r.yon === 'gelen')?.z;
// Yazışmada geçen, karta henüz yazılmamış telefon
export const bulunanTel = (r, k) => { const t = r.yon === 'gelen' && !k.tel && r.metin?.match(TEL)?.[0]; return t ? t.trim() : ''; };
// Kayıtın listede ve arama sonucunda görünen kısa hâli: [simge, yazı]
export function ozet(r) {
  const t = duzMetin(r.metin);
  switch (r.tur) {
    case 'foto': return ['resim', t || (r.dosya.length > 1 ? `${r.dosya.length} fotoğraf` : 'Fotoğraf')];
    case 'video': return ['video', t || r.ad || 'Video'];
    case 'ses': return ['mikrofon', 'Ses kaydı'];
    case 'konum': return ['konum', t || r.yer];
    case 'dosya': return ['dosya', r.ad];
    case 'sablon': return ['sablon', t];
    case 'silindi': return ['', 'Mesajı geri çekti'];
    default: return ['', t];
  }
}
// Konuşulan model: önce son sözden, sonra bütün yazışmadan
const SEKIZ = /\b(8|7 90|alya)\b/, ONBIR = /\b(11|sky|fly|alyssa)\b/;
const modelBul = (t, hepsi) => (SEKIZ.test(t) ? '8' : ONBIR.test(t) ? '11' : SEKIZ.test(hepsi) && !ONBIR.test(hepsi) ? '8' : ONBIR.test(hepsi) ? '11' : '');
const butunSoz = (g) => sade(g.kayitlar.map((r) => `${r.metin || ''} ${r.paket || ''} ${r.ad || ''}`).join(' '));
export const modelAdi = (g) => kisi(g).istek?.model || { 8: 'Alya 8', 11: 'Alyssa Sky 11' }[modelBul('', butunSoz(g))] || '';
// Son söze göre önerilen paketler
export function oneriler(g) {
  if (hal(g) !== 'bekliyor' || sure(g).tur === 'doldu') return [];
  const i = g.kayitlar.findLastIndex((r) => r.yon === 'giden'), t = sade(g.kayitlar.slice(i + 1).filter((r) => r.yon === 'gelen').map((r) => r.metin).join(' ')), model = modelBul(t, butunSoz(g));
  const giden = new Set(g.kayitlar.filter((r) => r.paket).map((r) => r.paket)), cikti = [];
  for (const [d, l] of ONERI) if (d.test(t)) for (const x of l) { const [, m, id] = x.match(/^(?:\?(\d+):)?(.+)$/); if (!m || m === model) cikti.push(id); }
  const l = cikti.length ? cikti : t.length > 3 && !g.kayitlar.some((r) => r.yon === 'giden') ? ['ph'] : [];
  return [...new Set(l)].map((id) => M.paketler.find((p) => p.id === id)).filter((p) => p && !giden.has(p.ad) && (!p.yalniz || p.yalniz.includes(g.kanal)) && !(p.id === 'ph' && model)).slice(0, 3);
}

// Adında aranan paketler; bir kelimesi öyle başlayanlar önce gelir
export function paketAra(w, kanal) {
  const k = sade(w).split(' ').filter(Boolean), l = M.paketler.filter((p) => (!kanal || !p.yalniz || p.yalniz.includes(kanal)) && k.every((x) => sade(p.ad).includes(x)));
  return k.length ? l.sort((a, b) => !` ${sade(a.ad)}`.includes(` ${k[0]}`) - !` ${sade(b.ad)}`.includes(` ${k[0]}`)) : l;
}

// ------------------------------------------------------------------ yazma
const ekle = (g, r) => { const y = { id: yeniNo(), z: Date.now(), ...r }; g.kayitlar.push(y); return y; };
export const olayYaz = (g, metin) => { ekle(g, { yon: 'olay', tur: 'olay', metin }); };
// Gönderilen mesajın yolu: sırada, gitti, ulaştı, okundu. Instagram "ulaştı" bilgisi vermez
function yolla(g, r) {
  r.durum = 'sirada';
  sonra(380, () => { r.durum = 'gitti'; haber('kayit', g); });
  if (g.kanal !== 'ig') sonra(1200, () => { r.durum = 'ulasti'; haber('kayit', g); });
  sonra(3600, () => { r.durum = 'okundu'; haber('kayit', g); });
}
export function gonder(g, r, bekle = false) {
  g.kapali = false; g.yeni = 0;
  const y = ekle(g, { yon: 'giden', tur: 'yazi', kim: BEN, durum: 'sirada', ...r });
  if (!bekle) yolla(g, y);
  haber('gonderildi', g, y);
  return y;
}
export function yaziGonder(g, metin, ek) { bol(kanalMetni(metin, g.kanal), g.kanal).forEach((p) => gonder(g, { metin: p, ...ek })); }
export function yeniden(g, id) { const r = g.kayitlar.find((x) => x.id === id); if (!r) return; delete r.neden; r.z = Date.now(); g.kayitlar.splice(g.kayitlar.indexOf(r), 1); g.kayitlar.push(r); yolla(g, r); haber('gonderildi', g, r); }
export function notYaz(g, metin) { ekle(g, { yon: 'not', tur: 'not', metin, kim: BEN }); haber('kayit', g); }
export function kapat(l) {
  const eski = l.map((g) => [g, g.kapali, g.yeni, g.kayitlar.length]);
  l.forEach((g) => { g.kapali = BEN; g.yeni = 0; olayYaz(g, `${BEN} kapattı`); });
  haber('liste');
  return () => { eski.forEach(([g, k, y, n]) => { g.kapali = k; g.yeni = y; g.kayitlar.length = n; }); haber('liste'); }; // geri al
}
export function yenidenAc(g) { g.kapali = false; olayYaz(g, `${BEN} yeniden açtı`); haber('liste'); }
export const okundu = (g) => { if (!g.yeni) return; g.yeni = 0; haber('liste'); };
export const okunmadi = (g) => { g.yeni = Math.max(1, g.yeni); haber('liste'); };
export const yildiz = (g) => { g.yildiz = !g.yildiz; haber('liste'); };
export const hatirlat = (g, z) => { g.hatirlat = z; haber('liste'); };
export const kartYaz = (k, d) => { Object.assign(k, d); haber('kart'); };
export const etiketAc = (k, ad) => { k.etiket = k.etiket.includes(ad) ? k.etiket.filter((x) => x !== ad) : [...k.etiket, ad]; if (!M.etiketler.includes(ad)) M.etiketler = [...M.etiketler, ad].sort((a, b) => a.localeCompare(b, 'tr')); haber('kart'); };
// Aynı kişinin başka kanaldaki yazışması tek kartta birleşir
export function birlestir(k, hedef) {
  for (const g of M.gorusmeler) if (g.kisi === k.id) g.kisi = hedef.id;
  ['tel', 'kadi', 'reklam', 'hitap'].forEach((a) => { if (!hedef[a] && k[a]) hedef[a] = k[a]; });
  hedef.etiket = [...new Set([...hedef.etiket, ...k.etiket])];
  M.kisiler.delete(k.id); haber('kart');
}
export function yeniGorusme(tel, ad, kanal = 'wa') {
  const r = tel.replace(/\D/g, '').slice(-10), k = [...M.kisiler.values()].find((x) => x.tel?.replace(/\D/g, '').slice(-10) === r) || { id: `k${Date.now()}`, ad: ad || tel, tel, kaynak: 'Biz yazdık', etiket: [], notlar: [] };
  M.kisiler.set(k.id, k);
  let g = M.gorusmeler.find((x) => x.kisi === k.id && x.kanal === kanal);
  if (!g) { g = { id: `g${Date.now()}`, kisi: k.id, kanal, yeni: 0, kayitlar: [], gonderim: null }; M.gorusmeler.push(g); }
  return g;
}

// ------------------------------------------------------------------ hazır paket: adımlar sırayla gider, istenirse yarıda durdurulur
export const mesajSayisi = (adimlar, kanal) => adimlar.reduce((a, x) => a + (x.tur === 'foto' ? x.dosya.length : x.tur === 'yazi' ? bol(kanalMetni(x.metin, kanal), kanal).length : 1), 0);
export function paketGonder(g, ad, adimlar) {
  const is = [], k = KANAL[g.kanal];
  for (const a of adimlar) {
    if (a.tur === 'yazi') bol(kanalMetni(a.metin, g.kanal), g.kanal).forEach((metin) => is.push(() => gonder(g, { metin, paket: ad })));
    else if (a.tur === 'foto') {
      let r; // fotoğraflar tek tek gider, yazışmada tek albüm olarak durur
      a.dosya.forEach((_, i) => is.push(() => {
        if (!i) r = gonder(g, { tur: 'foto', dosya: a.dosya, paket: ad, giden: 0 }, true);
        r.giden = i + 1;
        if (r.giden === a.dosya.length) { delete r.giden; yolla(g, r); }
      }));
    } else is.push(() => gonder(g, { tur: a.tur, ad: a.ad, boy: a.boy, sure: a.sure, kapak: a.kapak, adres: a.adres, paket: ad }));
  }
  const d = { ad, top: is.length, giden: 0, dur: false, kanal: k.ad };
  g.gonderim = d;
  const adim = () => {
    if (g.gonderim !== d) return;
    if (d.dur || d.giden >= is.length) {
      g.gonderim = null;
      const r = sonKayit(g);
      if (r?.giden) { r.dosya = r.dosya.slice(0, r.giden); delete r.giden; yolla(g, r); } // yarıda durduruldu: gidenler kalır
      haber('paketBitti', g, d); return;
    }
    is[d.giden](); d.giden++; haber('kayit', g);
    sonra(430, adim);
  };
  adim();
}
export const paketDurdur = (g) => { if (g.gonderim) g.gonderim.dur = true; };
export const paketKaydet = (p) => { const i = M.paketler.findIndex((x) => x.id === p.id); if (i < 0) M.paketler.push(p); else M.paketler[i] = p; haber('paket'); };
export const paketSil = (id) => { M.paketler = M.paketler.filter((p) => p.id !== id); haber('paket'); };

// ------------------------------------------------------------------ deneme: müşteri yazmış gibi
const sayac = {};
export function musteriYazsin(g) {
  const l = SONRAKI[g.id] || SONRAKI[''], i = (sayac[g.id] = (sayac[g.id] ?? -1) + 1);
  g.kapali = false; g.yeni++;
  const r = ekle(g, { yon: 'gelen', tur: 'yazi', metin: l[i % l.length] });
  haber('geldi', g, r);
}
kur();
