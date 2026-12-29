// Barbossa ERP - satın almacıya giden talep: metin, PDF, Excel ve CSV
// Kural: bunların hiçbirinde fiyat yazmaz. Bu dosya talep satırından yalnız aşağıdaki alanları alır.
import { adetFmt } from './ortak.js';
import { sipAd, gunAy, tTarih, tedAd, tedAnahtar } from './veri.js';
import { xlsx, BICIM } from './excel.js';
import { Pdf, A4 } from './pdf.js';

const KOLON = ['No', 'Tedarikçi', 'Ürün', 'Ölçü, marka, kod', 'Miktar', 'Birim'];
export const siparisTeknesi = (a) => (a.tekne ? sipAd(a.tekne) : 'Genel');

// Tedarikçiye göre sıralı, fiyatsız satırlar; tedarikçisi olmayanlar sonda
function kalemler(a) {
  const g = new Map();
  for (const m of a.satirlar) {
    if (m.sistem === 'fis') continue;
    const t = tedAd(m.tedarikci);
    if (!g.has(t)) g.set(t, []);
    g.get(t).push(m);
  }
  let no = 0;
  return [...g].sort((x, y) => (tedAnahtar(x[0]) === 'piyasa') - (tedAnahtar(y[0]) === 'piyasa')).map(([tedarikci, l]) => [tedarikci, l.map((m) => ({ no: ++no, tedarikci, urun: m.urun, olcu: m.marka || '', miktar: m.miktar == null ? null : Number(m.miktar), birim: m.birim || '' }))]);
}
const duz = (a) => kalemler(a).flatMap(([, l]) => l);

export function siparisMetni(a, yildiz = true) {
  const k = (s) => (yildiz ? `*${s}*` : s); // WhatsApp'ta kalın yazı
  return [k(`BARBOSSA SATIN ALMA TALEBİ ${a.kod}`), `${siparisTeknesi(a)} için, ${tTarih(a.tarih)}`, '',
    ...kalemler(a).flatMap(([t, l]) => [k(t), ...l.map((m) => `${m.no}. ${m.urun}${m.olcu ? ` (${m.olcu})` : ''}: ${[adetFmt(m.miktar), m.birim].filter(Boolean).join(' ')}`), '']),
    a.not ? `${k('Not:')} ${a.not}` : ''].join('\n').trim();
}

// Satin_alma_S261229-1_Sky_4_AHMET_2026-12-29_0410.pdf
function dosyaAdi(a, uzanti) {
  const t = new Date(), iki = (n) => String(n).padStart(2, '0');
  const ad = siparisTeknesi(a).replace(/[ığüşöçİĞÜŞÖÇâîûÂÎÛ]/g, (c) => ({ ı: 'i', ğ: 'g', ü: 'u', ş: 's', ö: 'o', ç: 'c', İ: 'I', Ğ: 'G', Ü: 'U', Ş: 'S', Ö: 'O', Ç: 'C', â: 'a', î: 'i', û: 'u', Â: 'A', Î: 'I', Û: 'U' }[c])).replace(/[^A-Za-z0-9]+/g, '_');
  return `Satin_alma_${a.kod}_${ad}_${t.getFullYear()}-${iki(t.getMonth() + 1)}-${iki(t.getDate())}_${iki(t.getHours())}${iki(t.getMinutes())}.${uzanti}`;
}
const dosya = (a, uzanti, blob) => new File([blob], dosyaAdi(a, uzanti), { type: blob.type });

export function siparisExcel(a) {
  const ust = [[{ v: `Satın alma talebi ${a.kod}`, s: BICIM.buyuk }], [{ v: 'Tekne', s: BICIM.kalin }, { v: siparisTeknesi(a), s: BICIM.kalin }], [{ v: 'Tarih', s: BICIM.kalin }, { v: a.tarih, s: BICIM.gunSol }]];
  const o = { cerceve: true, kagit: true, genislik: [7, 20, 38, 32, 10, 10], birlesim: [], yukseklik: { 0: 24 } };
  if (a.not) {
    const satir = a.not.split('\n').reduce((n, s) => n + Math.max(1, Math.ceil(s.length / 95)), 0);
    o.birlesim.push(`B${ust.length + 1}:F${ust.length + 1}`); o.yukseklik[ust.length] = Math.max(16, satir * 15.5);
    ust.push([{ v: 'Not', s: BICIM.kalin }, { v: a.not, s: BICIM.sar }]);
  }
  ust.push([]);
  o.baslik = ust.length;
  return dosya(a, 'xlsx', xlsx([['Satın alma talebi', [...ust, KOLON, ...duz(a).map((m) => [m.no, m.tedarikci, m.urun, m.olcu, m.miktar, m.birim])], o]]));
}

// Türkçe Excel'in çift tıklayınca doğru açtığı biçim: noktalı virgül, ondalık virgül, UTF-8 işareti
export function siparisCsv(a) {
  const h = (v) => { const s = String(v ?? '').replace(/\r?\n/g, ' '); return /[;"]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const l = [['Talep', 'Tekne', 'Tarih', ...KOLON, ...(a.not ? ['Not'] : [])], ...duz(a).map((m, i) => [a.kod, siparisTeknesi(a), tTarih(a.tarih), m.no, m.tedarikci, m.urun, m.olcu, m.miktar == null ? '' : String(m.miktar).replace('.', ','), m.birim, ...(a.not ? [i ? '' : a.not] : [])])];
  return dosya(a, 'csv', new Blob(['\uFEFF' + l.map((r) => r.map(h).join(';')).join('\r\n') + '\r\n'], { type: 'text/csv' }));
}

export async function siparisPdf(a) {
  let resim = null;
  try { const r = await fetch('icons/logo-siparis.jpg'); if (r.ok) resim = { en: 270, boy: 477, veri: new Uint8Array(await r.arrayBuffer()) }; } catch { /* logosuz da olur */ }
  const p = new Pdf({ baslik: `Satın alma talebi ${a.kod}, ${siparisTeknesi(a)}`, resim }), l = duz(a);
  const K = 40, EN = A4.en - 2 * K, ALT = A4.boy - 46, CIZGI = '#B9C6D0', LAC = '#0E2A3C', SOLUK = '#536371';
  const gen = [28, 90, 176, 127, 48, EN - 469], sagda = [true, false, false, false, true, false];
  p.sayfa();
  if (resim) p.resimKoy(A4.en - K - 38, 34, 38, 38 * 477 / 270);
  p.yaz(K, 58, `Satın alma talebi ${a.kod}`, 20, { kalin: true, r: LAC });
  p.yaz(K, 79, siparisTeknesi(a), 13, { kalin: true });
  p.yaz(K, 96, `${gunAy(a.tarih, true)}, ${l.length} ürün`, 11, { r: SOLUK });
  let y = 118;
  if (a.not) {
    const s = p.satirlar(a.not, EN - 24 - p.en('Not: ', 11, true), 11), b = s.length * 14.5 + 13;
    p.dolgu(K, y - 4, EN, b, '#E7F0F6');
    p.yaz(K + 12, y + 12, 'Not:', 11, { kalin: true });
    s.forEach((m, i) => p.yaz(K + 12 + p.en('Not: ', 11, true), y + 12 + i * 14.5, m, 11));
    y += b + 10;
  }
  const satir = (hucre, { bas = false } = {}) => {
    const boy = 10, m = hucre.map((h, i) => p.satirlar(h, gen[i] - 12, boy, bas)), b = Math.max(...m.map((x) => x.length)) * 13 + 8;
    if (!bas && y + b > ALT) { p.sayfa(); y = 40; satir(KOLON, { bas: true }); }
    if (bas) p.dolgu(K, y, EN, b, LAC);
    let x = K;
    hucre.forEach((_, i) => {
      p.cerceve(x, y, gen[i], b, bas ? LAC : CIZGI);
      m[i].forEach((s, j) => p.yaz(sagda[i] ? x + gen[i] - 6 : x + 6, y + 14.5 + j * 13, s, boy, { kalin: bas, r: bas ? '#FFFFFF' : '#14222E', sag: sagda[i] }));
      x += gen[i];
    });
    y += b;
  };
  satir(KOLON, { bas: true });
  l.forEach((m) => satir([m.no, m.tedarikci, m.urun, m.olcu, adetFmt(m.miktar), m.birim]));
  p.sayfalar.forEach((s, i) => { p.s = s; p.yaz(K, A4.boy - 24, `Barbossa, satın alma talebi ${a.kod}`, 9, { r: SOLUK }); p.yaz(A4.en - K, A4.boy - 24, `${i + 1} / ${p.sayfalar.length}`, 9, { r: SOLUK, sag: true }); });
  return dosya(a, 'pdf', p.blob());
}
