// Barbossa ERP - para ve tekne verileri, hesaplar (yalnızca yönetici)
// Tek kaynak veritabanıdır; bütün ekranlar aynı hesaptan okur.
import { sb, gezinti, hataVarsa, hepsiniGetir, trBaslik, ekSi } from './ortak.js';

export const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const GUNLER = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
export const GIRIS_KAT = ['Sipariş tahsilatı', 'Diğer kesin giriş', 'Yeni satış adayı', 'Diğer giriş'];
export const CIKIS_KAT = ['Personel', 'Personel yükleri', 'Genel gider', 'Borç ödemesi', 'Vergi ve diğer', 'Teknelerin kalan yapımı',
  'Sky 11 çizim, model ve kalıp', 'Malzeme / satınalma', 'Diğer çıkış'];
export const OZET_SATIR = [
  ['Teknelerin kalan yapımı', ['Teknelerin kalan yapımı', 'Malzeme / satınalma']],
  ['Sky 11 çizim, model ve kalıp', ['Sky 11 çizim, model ve kalıp']],
  ['Net ücret ve mesai', ['Personel']],
  ['SGK, stopaj ve yan haklar', ['Personel yükleri']],
  ['Atölye ve genel gider', ['Genel gider']],
  ['Borç / çek / kredi ödemeleri', ['Borç ödemesi']],
  ['Vergi ve diğer ödemeler', ['Vergi ve diğer', 'Diğer çıkış']],
];
export const PLAN_DURUM = { bekliyor: 'Bekliyor', kesin: 'Kesin', opsiyonel: 'Opsiyonel', odendi: 'Gerçekleşti', iptal: 'İptal' };
export const DOVIZLER = ['TRY', 'EUR', 'USD'];
export const SIMGE = { TRY: 'TL', EUR: '€', USD: '$' };

export const V = { ayar: {}, siparisler: [], plan: [], hareket: [], maliyet: [], kurlar: {}, alim: [], h: null }; // yüklenen veri

// ------------------------------------------------------------------ tarih
export const bugun = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
export const gunEkle = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const ayBasi = (iso) => iso.slice(0, 8) + '01';
export const aySonu = (iso) => { const d = new Date(iso.slice(0, 8) + '01T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() + 1); d.setUTCDate(0); return d.toISOString().slice(0, 10); };
export const ayAdi = (iso) => AYLAR[Number(iso.slice(5, 7)) - 1];
export const tTarih = (iso) => (iso ? iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.' + iso.slice(0, 4) : '–');
export const tKisa = (iso) => (iso ? iso.slice(8, 10) + '.' + iso.slice(5, 7) : '–');
// 1 Ocak; bir yıldan uzak ya da istenirse 1 Mart 2027
export const gunAy = (iso, yil = false) => (iso ? `${Number(iso.slice(8, 10))} ${ayAdi(iso)}${yil || Math.abs(new Date(iso) - new Date()) > 3e10 ? ' ' + iso.slice(0, 4) : ''}` : '–');
export const tamGun = (iso) => `${gunAy(iso)} ${GUNLER[new Date(iso + 'T00:00:00Z').getUTCDay()]}`;

// ------------------------------------------------------------------ yazım
const nf0 = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 });
const nfK = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const yuv2 = (n) => Math.round(Number(n) * 100) / 100;
export const tutarYaz = (n) => { const y = yuv2(n); return Number.isInteger(y) ? nf0.format(y) : nfK.format(y); };
export const tl = (n) => (n == null || Number.isNaN(n) ? '–' : nf0.format(Math.round(n)) + ' TL');
export const tlKisa = (n) => (n == null ? '–' : Math.round(n) === 0 ? '0' : nf0.format(Math.round(n)));
export const dv = (n, d = 'EUR') => (n == null || n === '' ? '–' : tutarYaz(n) + ' ' + (SIMGE[d] || d || ''));
export const eu = (n) => (n == null || Number.isNaN(n) ? '–' : nf0.format(Math.round(n)) + ' €');
export const kurYaz = (n) => Number(n).toLocaleString('tr-TR', { minimumFractionDigits: 4, maximumFractionDigits: 4 });
export const topla = (l, f = (x) => x) => l.reduce((a, x) => a + (Number(f(x)) || 0), 0);

// ------------------------------------------------------------------ kur
export function ayar(k) { return V.ayar[k]?.deger ?? null; }
export function ayarSayi(k) { const v = ayar(k); return v == null || v === '' ? null : Number(v); }
export async function ayarYaz(k, deger) {
  const r = await sb.from('nakit_ayarlar').upsert({ anahtar: k, deger: deger || null, aciklama: V.ayar[k]?.aciklama || '' });
  hataVarsa(r.error);
  V.ayar[k] = { ...(V.ayar[k] || { anahtar: k, aciklama: '' }), deger: deger || null };
}
export function kur(doviz, ozel) {
  if (!doviz || doviz === 'TRY') return 1;
  if (ozel) return Number(ozel);
  const son = gunKur(bugun());
  return doviz === 'EUR' ? ayarSayi('kur_eur') ?? son?.EUR ?? null : doviz === 'USD' ? ayarSayi('kur_usd') ?? son?.USD ?? null : null;
}
// Verilen günün TCMB döviz satış kuru; o gün yayımlanmadıysa önceki son iş günü
export function gunKur(iso) {
  let g = null;
  for (const k of Object.keys(V.kurlar || {})) if (k <= iso && (!g || k > g)) g = k;
  return g && g >= gunEkle(iso, -12) ? { gun: g, ...V.kurlar[g] } : null;
}
// O günün kuruyla euro karşılığı
export function gunEUR(tutar, doviz, iso) {
  if (tutar == null || !iso) return null;
  if (doviz === 'EUR') return Number(tutar);
  const k = gunKur(iso);
  if (!k) return null;
  return yuv2(Number(tutar) * (doviz === 'USD' ? k.USD : 1) / k.EUR);
}
// Planlanan tutarların euro karşılığı (güncel kur ya da Ayarlar'daki plan kuru)
export function eurDeger(tutar, doviz, ozel) {
  if (tutar == null) return null;
  if (doviz === 'EUR') return Number(tutar);
  const e = kur('EUR');
  if (doviz === 'USD') { const u = kur('USD', ozel); return u && e ? Number(tutar) * u / e : null; }
  return ozel || e ? Number(tutar) / Number(ozel || e) : null;
}
export const tlDeger = (tutar, doviz, ozel) => { const k = kur(doviz, ozel); return tutar == null || k == null ? null : Number(tutar) * k; };
export const harTL = (h) => (h.tl_karsiligi != null ? Number(h.tl_karsiligi) : tlDeger(h.tutar, h.doviz));
// Kayıtlı euro karşılığı esastır; yoksa ödeme gününün kuru. Tekne tahsilatında karşılık elle girilir, kurdan türetilmez.
export const harEUR = (h) => (h.sozlesme_dovizinde != null ? Number(h.sozlesme_dovizinde) : h.doviz === 'EUR' ? Number(h.tutar)
  : h.yon === 'giris' && h.siparis_id ? null : gunEUR(h.tutar, h.doviz, h.tarih));
// Tahsilatta anlaşılan kur (gelen TL / sayılan euro); yalnız bilgi, hiçbir hesapta kullanılmaz
export const alinanKur = (h) => (h.yon === 'giris' && h.siparis_id && h.doviz === 'TRY' && harEUR(h) ? `Alınan kur ${kurYaz(h.tutar / harEUR(h))}` : '');
export const resmiGiris = (h) => h.yon === 'giris' && ['Banka', 'Kredi kartı'].includes(h.kanal);
export const belgeli = (h) => /^(Fatura|Resmî makbuz)/.test(h.belge || '');
// "Ocak / Net ücretler" -> "Net ücretler"
const AY_BASI = new RegExp(`^(${AYLAR.join('|')})(\\s*\\([^)]*\\))?\\s*/\\s*`);
export const kalemKisa = (k) => (k || '').replace(AY_BASI, '');
export const sipAd = (id) => V.siparisler.find((s) => s.id === id)?.ad || '';
// "Sky 4 AHMET" -> "Ahmet"
export const musteri = (s) => trBaslik((s?.ad || '').replace(/^\S+\s+\d+\s+(?=\S)/, ''));

// Nanni T4.270 · 265 hp -> Nanni 265 hp
export const motorKisa = (s) => (s.motor ? s.motor.replace(/\s*[A-Z]\d[A-Z]?\.\d+\s*·\s*/, ' ')
  : V.maliyet.some((m) => m.kapsam === 'tekne' && m.siparis_id === s.id && /^Müşteriye ait/.test(m.urun)) ? 'Müşteri motoru' : '');

// ------------------------------------------------------------------ yükleme
let sonOkuma = { zaman: 0, yazma: -1 };
export async function yukle() {
  // Az önce okunmuş ve arada hiçbir şey yazılmamışsa sayfa beklemeden açılır
  if (V.h && sonOkuma.yazma === gezinti.yazma && Date.now() - sonOkuma.zaman < 30000) { hesapla(); return; }
  const yazma = gezinti.yazma;
  const [a, s, p, h, m] = await Promise.all([
    sb.from('nakit_ayarlar').select('*'),
    sb.from('siparisler').select('*').order('sira').order('id'),
    hepsiniGetir('nakit_plan'),
    hepsiniGetir('nakit_hareketleri'),
    hepsiniGetir('maliyet_kalemleri'),
  ]);
  [a, s, p, h, m].forEach((r) => hataVarsa(r.error));
  V.ayar = Object.fromEntries(a.data.map((x) => [x.anahtar, x]));
  V.siparisler = s.data;
  V.plan = p.data.sort((x, y) => (x.vade || '9999').localeCompare(y.vade || '9999') || x.sira - y.sira || x.id - y.id);
  V.hareket = h.data.sort((x, y) => y.tarih.localeCompare(x.tarih) || y.id - x.id);
  V.maliyet = m.data.sort((x, y) => x.sira - y.sira || x.id - y.id);
  try { const r = await fetch('kurlar-satis.json', { cache: 'no-store' }); if (r.ok) V.kurlar = await r.json(); } catch { /* çevrimdışı: eldeki kurlar */ }
  V.kurlar = V.kurlar || {};
  sonOkuma = { zaman: Date.now(), yazma };
  hesapla();
}

// ------------------------------------------------------------------ satınalma siparişleri
// maliyet_kalemleri içinde kapsam = 'satinalma' satırları, sipariş numarasına göre toplanır:
//   kod          sipariş no (S261229-1)              model        'taslak' ya da ''
//   sistem       listedeki kaynağı (S11-023, t:…)    bolum        teknenin maliyet grubu
//                ('fis' = kalemlere bölünmeyen fiş toplamı; o kalemlerin gerceklesen'i 0'dır)
//   plan_birim   beklenen € birim fiyat              plan_toplam  beklenen € toplam
//   hazir        gelen miktar (boş = gelmedi)        gerceklesen  gelen malın € tutarı
//   odenen+doviz gelen malın kendi para birimiyle tutarı (12.450 TL, 50 $); boşsa yalnız euro biliniyor
//   odeme_gunu   kalan ödemenin günü                 notlar       ilk satırda satınalmacıya not
// Ödenen tutar ayrıca saklanmaz; notunda sipariş numarası geçen kasa çıkışlarından hesaplanır.
export const sipKodlari = (metin) => (metin || '').match(/S\d{6}-\d+/g) || [];
export const alimTutar = (m) => (m.gerceklesen != null ? Number(m.gerceklesen) : m.plan_toplam != null ? Number(m.plan_toplam) : null);
function alimlariTopla() {
  const g = new Map();
  for (const m of V.maliyet) {
    if (m.kapsam !== 'satinalma') continue;
    if (!g.has(m.kod)) g.set(m.kod, { kod: m.kod, tekne: m.siparis_id, taslak: false, satirlar: [] });
    const a = g.get(m.kod);
    a.satirlar.push(m);
    if (m.model === 'taslak') a.taslak = true;
  }
  const l = [...g.values()];
  for (const a of l) {
    a.tarih = `20${a.kod.slice(1, 3)}-${a.kod.slice(3, 5)}-${a.kod.slice(5, 7)}`;
    a.sira = Number(a.kod.split('-')[1]);
    a.kalemler = a.satirlar.filter((m) => m.sistem !== 'fis');
    a.not = a.kalemler.map((m) => m.notlar).filter(Boolean).join('\n');
    a.tedarikciler = [...new Set(a.kalemler.map((m) => m.tedarikci || 'Piyasadan'))];
    a.odemeler = V.hareket.filter((h) => h.yon === 'cikis' && sipKodlari(h.notlar).includes(a.kod));
    a.odenen = topla(a.odemeler, (h) => harEUR(h));
    a.toplam = topla(a.satirlar, alimTutar);
    a.fiyatsiz = a.kalemler.filter((m) => alimTutar(m) == null).length;
    a.gelen = a.kalemler.filter((m) => m.hazir != null).length;
    a.kalan = Math.max(0, yuv2(a.toplam - a.odenen));
    if (a.odenen && a.kalan <= Math.max(1, a.toplam * 0.02)) a.kalan = 0; // fiş ve ödeme günü arasındaki kur farkı borç sayılmaz
    a.vade = a.satirlar.find((m) => m.odeme_gunu)?.odeme_gunu || null;
    a.durum = a.taslak ? 'taslak' : a.gelen === a.kalemler.length ? 'geldi' : a.gelen ? 'kismi' : 'verildi';
    a.bitti = a.durum === 'geldi' && !a.fiyatsiz && a.kalan < 0.01;
  }
  return l.sort((x, y) => y.tarih.localeCompare(x.tarih) || y.sira - x.sira);
}

// ------------------------------------------------------------------ hesaplar
export function hesapla() {
  const kesim = ayar('kasa_kesim') || '2026-12-15';
  const har = V.hareket.filter((h) => h.tarih >= kesim);
  // Kasa
  const acilis = { TRY: ayarSayi('acilis_try') || 0, EUR: ayarSayi('acilis_eur') || 0, USD: ayarSayi('acilis_usd') || 0 };
  const kasa = { ...acilis };
  for (const h of har) kasa[h.doviz] = (kasa[h.doviz] || 0) + (h.yon === 'giris' ? 1 : -1) * Number(h.tutar);
  const acilisTL = acilis.TRY + (acilis.EUR ? tlDeger(acilis.EUR, 'EUR') ?? 0 : 0) + (acilis.USD ? tlDeger(acilis.USD, 'USD') ?? 0 : 0);
  const acilisEUR = topla(DOVIZLER, (d) => (acilis[d] ? eurDeger(acilis[d], d) : 0));
  const kasaEUR = topla(DOVIZLER, (d) => (kasa[d] ? eurDeger(kasa[d], d) : 0));
  let kasaTL = acilisTL;
  for (const h of har) kasaTL += (h.yon === 'giris' ? 1 : -1) * (harTL(h) ?? 0);

  // Teknelere göre tahsil edilen (sözleşme dövizinde) -> ilk açık vadeden düşülür
  const sipTahsil = new Map();
  for (const h of har.filter((x) => x.yon === 'giris' && x.siparis_id)) {
    const s = V.siparisler.find((x) => x.id === h.siparis_id);
    const m = h.sozlesme_dovizinde != null ? Number(h.sozlesme_dovizinde) : s && h.doviz === s.para_birimi ? Number(h.tutar) : 0;
    sipTahsil.set(h.siparis_id, (sipTahsil.get(h.siparis_id) || 0) + m);
  }
  const kalanTahsil = new Map(sipTahsil);
  const planOdenen = new Map();
  for (const h of har.filter((x) => x.plan_id)) {
    const p = V.plan.find((x) => x.id === h.plan_id);
    if (!p) continue;
    const m = h.doviz === p.doviz ? Number(h.tutar) : p.doviz === 'EUR' && harEUR(h) != null ? harEUR(h) : (harTL(h) ?? 0) / (kur(p.doviz, p.ozel_kur) || 1);
    planOdenen.set(p.id, (planOdenen.get(p.id) || 0) + m);
  }
  for (const p of V.plan) {
    p._kalan = p.tutar == null ? null : Number(p.tutar);
    if (['odendi', 'iptal'].includes(p.durum)) p._kalan = 0;
    else if (p._kalan != null) {
      p._kalan = Math.max(0, p._kalan - (planOdenen.get(p.id) || 0));
      if (p.yon === 'giris' && p.siparis_id && kalanTahsil.get(p.siparis_id) > 0 && p.durum !== 'opsiyonel') {
        const d = Math.min(p._kalan, kalanTahsil.get(p.siparis_id));
        p._kalan -= d; kalanTahsil.set(p.siparis_id, kalanTahsil.get(p.siparis_id) - d);
      }
    }
    p._eur = p._kalan == null ? null : eurDeger(p._kalan, p.doviz, p.ozel_kur);
  }
  // Kalıp ve üretimdeki kalan ödemeler ile verilen siparişlerin kalanı da çıkış olarak plana girer
  const maliyetCikis = V.maliyet.filter((m) => ['kalip', 'uretim'].includes(m.kapsam) && Number(m.kalan_odeme) > 0).map((m) => ({
    id: 'm' + m.id, yon: 'cikis', kategori: m.kapsam === 'kalip' ? 'Sky 11 çizim, model ve kalıp' : 'Teknelerin kalan yapımı',
    siparis_id: m.siparis_id, kalem: m.urun, vade: m.odeme_gunu, doviz: m.doviz, tutar: m.kalan_odeme, durum: 'bekliyor',
    _kalan: Number(m.kalan_odeme), _eur: eurDeger(m.kalan_odeme, m.doviz), _maliyet: m.id,
  }));
  V.alim = alimlariTopla();
  const alimCikis = V.alim.filter((a) => !a.taslak && a.kalan >= 0.01).map((a) => ({
    id: 'a' + a.kod, yon: 'cikis', kategori: 'Malzeme / satınalma', siparis_id: a.tekne, kalem: `Sipariş ${a.kod}, ${a.tedarikciler.join(', ')}`,
    vade: a.vade, doviz: 'EUR', tutar: a.toplam, durum: 'bekliyor', _kalan: a.kalan, _eur: a.kalan, _alim: a.kod,
  }));

  const today = bugun();
  const planSonu = ayar('plan_sonu') || '2027-06-30';
  const gecikme = ayarSayi('sky_gecikme_gun') || 0;
  const ekCikis = [...maliyetCikis, ...alimCikis];
  const aktifPlan = [...V.plan, ...ekCikis].filter((p) => p._kalan > 0 && p.durum !== 'opsiyonel');
  const uyari = {
    tutarEksik: V.plan.filter((p) => p.tutar == null && !['odendi', 'iptal', 'opsiyonel'].includes(p.durum)),
    tarihsiz: aktifPlan.filter((p) => !p.vade),
    gecikmis: aktifPlan.filter((p) => p.vade && p.vade < today),
    kurEksik: aktifPlan.filter((p) => p._eur == null),
  };
  const planGun = (p, gecikmeli) => {
    if (!p.vade) return null;
    let g = p.vade;
    if (gecikmeli && p.yon === 'giris' && p.kategori === 'Sipariş tahsilatı' && V.siparisler.find((s) => s.id === p.siparis_id)?.model === 'Sky 11') g = gunEkle(g, gecikme);
    return g < today ? today : g;
  };

  function donemler(liste) {
    let ac = acilisEUR, acG = acilisEUR;
    return liste.map(([bas, son, ad]) => {
      const d = { bas, son, ad, acilis: ac, acilisG: acG, giris: { 'Sipariş tahsilatı': 0, 'Diğer giriş': 0 }, cikis: {}, gerceklesenG: 0, gerceklesenC: 0, gecikmeliGiris: 0 };
      OZET_SATIR.forEach(([a]) => (d.cikis[a] = 0));
      const ozetAdi = (kat) => (OZET_SATIR.find(([, k]) => k.includes(kat)) || OZET_SATIR[6])[0];
      for (const h of har.filter((x) => x.tarih >= bas && x.tarih <= son)) {
        const v = harEUR(h) ?? 0;
        if (h.yon === 'giris') { d.giris[h.kategori === 'Sipariş tahsilatı' ? 'Sipariş tahsilatı' : 'Diğer giriş'] += v; d.gerceklesenG += v; }
        else { d.cikis[ozetAdi(h.kategori)] += v; d.gerceklesenC += v; }
      }
      let gecG = 0;
      for (const p of aktifPlan) {
        const g = planGun(p, false), gG = planGun(p, true), v = p._eur ?? 0;
        if (p.yon === 'giris') {
          if (g && g >= bas && g <= son) d.giris[p.kategori === 'Sipariş tahsilatı' ? 'Sipariş tahsilatı' : 'Diğer giriş'] += v;
          if (gG && gG >= bas && gG <= son) gecG += v;
        } else if (g && g >= bas && g <= son) d.cikis[ozetAdi(p.kategori)] += v;
      }
      d.eksik = uyari.tutarEksik.filter((p) => p.yon === 'cikis' && p.vade && planGun(p) >= bas && planGun(p) <= son).length;
      d.toplamGiris = topla(Object.values(d.giris));
      d.toplamCikis = topla(Object.values(d.cikis));
      d.net = d.toplamGiris - d.toplamCikis;
      d.kapanis = ac + d.net;
      d.gecikmeliGiris = gecG + d.gerceklesenG;
      d.kapanisG = acG + d.gecikmeliGiris - d.toplamCikis;
      ac = d.kapanis; acG = d.kapanisG;
      return d;
    });
  }
  const aylik = [];
  for (let b = kesim; b <= planSonu; b = gunEkle(aySonu(b), 1)) {
    const s = aySonu(b) > planSonu ? planSonu : aySonu(b);
    aylik.push([b, s, (b === ayBasi(b) ? '' : `${b.slice(8, 10)}–`) + ayAdi(b).slice(0, 3) + ' ' + b.slice(2, 4)]);
  }
  const haftalik = [];
  for (let i = 0, b = kesim; i < 13; i++, b = gunEkle(b, 7)) haftalik.push([b, gunEkle(b, 6), `${tKisa(b)}–${tKisa(gunEkle(b, 6))}`]);
  const ay = donemler(aylik), hafta = donemler(haftalik);
  const enKotu = ay.reduce((m, d) => Math.min(m, d.kapanis), Infinity);
  const ilkAcik = ay.find((d) => d.kapanis < 0);

  // Gün gün gidiş: elimizdeki para, vadesi gelecek tahsilatlar ve tutarı yazılı ödemeler.
  // Geciken tahsilatlar sayılmaz, çünkü ne zaman geleceği belli değil.
  const gidis = { acik: null, dip: { gun: today, kalan: kasaEUR } };
  let k = kasaEUR;
  const adimlar = aktifPlan.filter((p) => p.vade && p._eur != null && !(p.yon === 'giris' && p.vade < today))
    .map((p) => ({ gun: p.vade < today ? today : p.vade, v: (p.yon === 'giris' ? 1 : -1) * p._eur, p }))
    .sort((x, y) => x.gun.localeCompare(y.gun) || y.v - x.v);
  for (const x of adimlar) {
    k += x.v;
    if (!gidis.acik && k < -0.5) gidis.acik = { gun: x.gun, eksik: -k, p: x.p };
    if (k < gidis.dip.kalan) gidis.dip = { gun: x.gun, kalan: k };
  }
  V.h = { kesim, har, kasa, kasaTL, kasaEUR, acilisEUR, sipTahsil, uyari, ay, hafta, enKotu, ilkAcik, aktifPlan, ekCikis, gidis, today };
}

// ------------------------------------------------------------------ tekne özeti
export const bittiMi = (m) => Number(m.hazir) >= 1;
export function tekneOzeti(s) {
  const yeni = V.h.sipTahsil.get(s.id) || 0;
  const n = (x) => (x == null || x === '' ? null : Number(x));
  const bedel = n(s.sozlesme_bedeli), once = n(s.onceden_alinan), alacak = n(s.acilis_alacagi);
  const kalan = alacak != null ? alacak - yeni : bedel != null ? bedel - (once || 0) - yeni : null;
  const tahsil = once != null ? once + yeni : bedel != null && alacak != null ? bedel - alacak + yeni : null;
  const taksitler = V.plan.filter((p) => p.siparis_id === s.id && p.yon === 'giris' && p.durum !== 'iptal');
  const acikTaksit = taksitler.filter((p) => p._kalan > 0 && p.durum !== 'opsiyonel');
  const gelenler = V.h.har.filter((h) => h.siparis_id === s.id && h.yon === 'giris');
  const geciken = topla(acikTaksit.filter((p) => p.vade && p.vade < V.h.today), (p) => p._kalan);
  const uretim = V.maliyet.filter((m) => m.kapsam === 'uretim' && m.siparis_id === s.id);
  const parcalar = uretim.filter((m) => Number(m.hedef) >= 1), asamalar = uretim.filter((m) => !(Number(m.hedef) >= 1));
  const sayilan = parcalar.length ? parcalar : asamalar;
  const biten = sayilan.filter(bittiMi).length, ad = parcalar.length ? 'parça' : 'aşama';
  const girildi = sayilan.some((m) => m.hazir != null);
  const durum = !girildi ? 'Durum girilmedi' : !biten ? (sayilan.some((m) => Number(m.hazir) > 0) ? 'Yapımda' : 'Başlamadı')
    : biten === sayilan.length ? (parcalar.length ? 'Kabuk parçaları tamam' : 'Bütün aşamalar bitti')
      : `${sayilan.length} ${ad}nın ${ekSi(biten)} ${parcalar.length ? 'hazır' : 'bitti'}`;
  // Sözleşme = önceden alınan + kesimdeki alacak olmalı
  const fark = bedel != null && once != null && alacak != null ? yuv2(bedel - once - alacak) : 0;
  return { s, bedel, tahsil, kalan, yeni, taksitler, acikTaksit, gelenler, geciken, siradaki: acikTaksit.find((p) => p.vade) || acikTaksit[0], parcalar, asamalar, uretim,
    girildi, biten, sayi: sayilan.length, oran: sayilan.length ? biten / sayilan.length : 0, durum, fark, alimlar: V.alim.filter((a) => a.tekne === s.id) };
}
// Dolan gövde: biten parçaların payı kadar boyanır
let svgNo = 0;
export function govde(oran, etiket, stil = 'width="220" height="31"') {
  const id = 'g' + ++svgNo, yol = 'M4 12H150L166 3h22l10 9h38c-6 11-16 19-32 19H22C12 31 6 22 4 12z';
  return `<svg class="govde-svg" viewBox="0 0 240 34" ${stil} role="img" aria-label="${etiket}"><defs><clipPath id="${id}"><path d="${yol}"/></clipPath></defs>
    <g clip-path="url(#${id})"><rect width="240" height="34" fill="#DCE5EC"/><rect width="${Math.round(240 * Math.min(1, oran))}" height="34" fill="#0B5A8A"/></g></svg>`;
}

// ------------------------------------------------------------------ tekne maliyeti
export const kalemAnahtar = (k) => k.kod || 'k:' + k.id;
// Listede "[Yedek / alternatif]" ve "[Opsiyonel]" diye işaretli kalemler standart donanım sayılmaz
export const ekKalem = (k) => (/^\[Yedek/.test(k.aciklama || '') ? 'Yedek' : /^\[Opsiyonel/.test(k.aciklama || '') ? 'Opsiyonel' : '');
// Listedeki kalemin en son alındığı € birim fiyat (bütün teknelerden)
export function sonFiyatlar() {
  const f = new Map();
  for (const a of [...V.alim].reverse()) {
    if (a.taslak) continue;
    for (const m of a.satirlar) {
      const b = Number(m.gerceklesen) > 0 && Number(m.hazir) > 0 ? Number(m.gerceklesen) / Number(m.hazir) : m.plan_birim != null ? Number(m.plan_birim) : null;
      if (m.sistem && b != null) f.set(m.sistem, b);
    }
  }
  return f;
}
export function maliyetOzeti(t, kalemler) {
  const s = t.s, eur = (alan) => (m) => eurDeger(m[alan], m.doviz), ekSayi = kalemler.filter(ekKalem).length;
  kalemler = kalemler.filter((k) => !ekKalem(k));
  const tekneye = V.maliyet.filter((m) => m.kapsam === 'tekne' && m.siparis_id === s.id);
  const iscilik = tekneye.filter((m) => m.bolum === 'İşçilik'), motor = tekneye.filter((m) => m.bolum !== 'İşçilik');
  const kabuk = V.maliyet.filter((m) => m.kapsam === 'kabuk' && m.model === s.model);
  const alim = t.alimlar.filter((a) => !a.taslak).flatMap((a) => a.satirlar);
  const alinan = (b) => topla(alim.filter((m) => m.bolum === b), (m) => m.gerceklesen);
  const siparisli = new Set(alim.filter((m) => m.gerceklesen != null).map((m) => m.sistem)); // aynı kalem iki kez sayılmasın
  const fiyat = sonFiyatlar(), fiyatli = kalemler.filter((k) => fiyat.has(kalemAnahtar(k)));
  const baska = V.h.har.filter((h) => h.yon === 'cikis' && h.siparis_id === s.id && !sipKodlari(h.notlar).some((k) => V.alim.some((a) => a.kod === k)));
  const asama = t.uretim.filter((m) => m.plan_toplam != null || m.gerceklesen != null);
  const iscilikVar = iscilik.some((m) => m.plan_toplam != null || m.gerceklesen != null);
  const satirlar = [
    { ad: 'Motor, tahrik ve elektrik', plan: motor.length ? topla(motor, eur('plan_toplam')) : null, ger: topla(motor.filter((m) => !siparisli.has('t:' + m.urun)), eur('gerceklesen')) + alinan('Motor, tahrik ve elektrik'), git: `#/nakit/maliyet/${s.id}` },
    { ad: 'Kabuk malzemesi', plan: kabuk.length ? topla(kabuk, eur('plan_toplam')) : null, ger: alinan('Kabuk malzemesi'), git: `#/nakit/kabuk/${1 + [...new Set(V.maliyet.filter((m) => m.kapsam === 'kabuk').map((m) => m.model))].indexOf(s.model)}` },
    { ad: kalemler.length ? `Donanım, ${kalemler.length} kalem` : 'Donanım', plan: fiyatli.length ? topla(fiyatli, (k) => fiyat.get(kalemAnahtar(k)) * (Number(k.adet) || 0)) : null,
      planYazi: !kalemler.length ? 'Liste yok' : fiyatli.length ? '' : 'Fiyat bekliyor', planNot: fiyatli.length && fiyatli.length < kalemler.length ? `${fiyatli.length} kalem fiyatlı` : '', not: ekSayi ? `${ekSayi} yedek ve opsiyonel hariç` : '', ger: alinan('Donanım'), git: s.sayfa_id ? `#/sayfa/${s.sayfa_id}` : '' },
    { ad: 'İşçilik payı', iscilik: iscilik[0] || null, plan: iscilikVar ? topla(iscilik, eur('plan_toplam')) : null, planYazi: iscilikVar ? '' : 'Girilmedi', ger: topla(iscilik, eur('gerceklesen')), gerYazi: iscilikVar ? '' : 'Girilmedi' },
  ];
  if (asama.length) satirlar.push({ ad: 'Üretim aşamalarına yazılanlar', plan: topla(asama, eur('plan_toplam')), ger: topla(asama, eur('gerceklesen')) });
  const digerG = alinan('Diğer') + topla(baska, harEUR);
  if (digerG || alim.some((m) => m.bolum === 'Diğer')) satirlar.push({ ad: 'Liste dışı alım ve ödemeler', plan: null, ger: digerG });
  const plan = topla(satirlar, (x) => x.plan), ger = topla(satirlar, (x) => x.ger);
  const tamam = t.bedel != null && s.para_birimi === 'EUR' && kalemler.length > 0 && fiyatli.length === kalemler.length && iscilikVar;
  return { satirlar, plan, ger, baska, kar: tamam ? t.bedel - Math.max(plan, ger) : null };
}
