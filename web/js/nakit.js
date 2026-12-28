// Barbossa ENV - Nakit ve maliyet bölümü (yalnızca yönetici)
// Excel "Barbossa_Nakit_ve_Teslimat_Plani" V31'in uygulamadaki karşılığı. Tek kaynak burası.

const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const GIRIS_KAT = ['Sipariş tahsilatı', 'Diğer kesin giriş', 'Yeni satış adayı', 'Diğer giriş'];
const CIKIS_KAT = ['Personel', 'Personel yükleri', 'Genel gider', 'Borç ödemesi', 'Vergi ve diğer', 'Teknelerin kalan yapımı',
  'Sky 11 çizim, model ve kalıp', 'Malzeme / satınalma', 'Diğer çıkış'];
// Excel "Nakit Özeti" satırları
const OZET_SATIR = [
  ['Teknelerin kalan yapımı', ['Teknelerin kalan yapımı', 'Malzeme / satınalma']],
  ['Sky 11 çizim, model ve kalıp', ['Sky 11 çizim, model ve kalıp']],
  ['Net ücret ve mesai', ['Personel']],
  ['SGK, stopaj ve yan haklar', ['Personel yükleri']],
  ['Atölye ve genel gider', ['Genel gider']],
  ['Borç / çek / kredi ödemeleri', ['Borç ödemesi']],
  ['Vergi ve diğer ödemeler', ['Vergi ve diğer', 'Diğer çıkış']],
];
const PLAN_DURUM = { bekliyor: 'Bekliyor', kesin: 'Kesin', opsiyonel: 'Opsiyonel', odendi: 'Gerçekleşti', iptal: 'İptal' };
const DOVIZLER = ['TRY', 'EUR', 'USD'];
const SIMGE = { TRY: 'TL', EUR: '€', USD: '$' };

let C; // uygulamadan gelen yardımcılar
const V = {}; // yüklenen veri

const bugun = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const gunEkle = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const ayBasi = (iso) => iso.slice(0, 8) + '01';
const aySonu = (iso) => { const d = new Date(iso.slice(0, 8) + '01T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() + 1); d.setUTCDate(0); return d.toISOString().slice(0, 10); };
const tTarih = (iso) => (iso ? iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.' + iso.slice(0, 4) : '–');
const tKisa = (iso) => (iso ? iso.slice(8, 10) + '.' + iso.slice(5, 7) : '–');
const nf0 = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 });
const nf2 = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const tl = (n) => (n == null || Number.isNaN(n) ? '–' : nf0.format(Math.round(n)) + ' TL');
const tlKisa = (n) => (n == null ? '–' : Math.round(n) === 0 ? '0' : nf0.format(Math.round(n)));
const dv = (n, d) => (n == null || n === '' ? '–' : nf2.format(Number(n)) + ' ' + (SIMGE[d] || d || ''));

function ayar(k) { return V.ayar[k]?.deger ?? null; }
function ayarSayi(k) { const v = ayar(k); return v == null || v === '' ? null : Number(v); }
function kur(doviz, ozel) {
  if (!doviz || doviz === 'TRY') return 1;
  if (ozel) return Number(ozel);
  const son = gunKur(bugun());
  return doviz === 'EUR' ? ayarSayi('kur_eur') ?? son?.EUR ?? null : doviz === 'USD' ? ayarSayi('kur_usd') ?? son?.USD ?? null : null;
}
// Verilen günün TCMB döviz alış kuru; o gün yayımlanmadıysa önceki son iş günü
function gunKur(iso) {
  let g = null;
  for (const k of Object.keys(V.kurlar || {})) if (k <= iso && (!g || k > g)) g = k;
  return g && g >= gunEkle(iso, -12) ? { gun: g, ...V.kurlar[g] } : null;
}
// O günün kuruyla euro karşılığı
function gunEUR(tutar, doviz, iso) {
  if (tutar == null || !iso) return null;
  if (doviz === 'EUR') return Number(tutar);
  const k = gunKur(iso);
  if (!k) return null;
  return Math.round((Number(tutar) * (doviz === 'USD' ? k.USD : 1) / k.EUR) * 100) / 100;
}
// Planlanan tutarların euro karşılığı (güncel kur ya da Ayarlar'daki plan kuru)
function eurDeger(tutar, doviz, ozel) {
  if (tutar == null) return null;
  if (doviz === 'EUR') return Number(tutar);
  const e = kur('EUR');
  if (doviz === 'USD') { const u = kur('USD', ozel); return u && e ? Number(tutar) * u / e : null; }
  return ozel || e ? Number(tutar) / Number(ozel || e) : null;
}
const eu = (n) => (n == null || Number.isNaN(n) ? '–' : nf0.format(Math.round(n)) + ' €');
const resmiGiris = (h) => h.yon === 'giris' && ['Banka', 'Kredi kartı'].includes(h.kanal);
const belgeli = (h) => /^(Fatura|Resmî makbuz)/.test(h.belge || '');
const tlDeger = (tutar, doviz, ozel) => { const k = kur(doviz, ozel); return tutar == null || k == null ? null : Number(tutar) * k; };
const harTL = (h) => (h.tl_karsiligi != null ? Number(h.tl_karsiligi) : tlDeger(h.tutar, h.doviz));
// Kayıtlı euro karşılığı esastır; yoksa ödeme gününün kuru. Sipariş tahsilatında karşılık elle girilir, kurdan türetilmez.
const harEUR = (h) => (h.sozlesme_dovizinde != null ? Number(h.sozlesme_dovizinde) : h.doviz === 'EUR' ? Number(h.tutar)
  : h.yon === 'giris' && h.siparis_id ? null : gunEUR(h.tutar, h.doviz, h.tarih));
const sipAd = (id) => V.siparisler.find((s) => s.id === id)?.ad || '';

async function yukle() {
  const { sb, hataVarsa } = C;
  const [a, s, p, h, m] = await Promise.all([
    sb.from('nakit_ayarlar').select('*'),
    sb.from('siparisler').select('*').order('sira'),
    sb.from('nakit_plan').select('*').order('vade', { nullsFirst: false }).order('sira'),
    sb.from('nakit_hareketleri').select('*').order('tarih', { ascending: false }).order('id', { ascending: false }),
    sb.from('maliyet_kalemleri').select('*').order('sira'),
  ]);
  [a, s, p, h, m].forEach((r) => hataVarsa(r.error));
  V.ayar = Object.fromEntries(a.data.map((x) => [x.anahtar, x]));
  V.siparisler = s.data; V.plan = p.data; V.hareket = h.data; V.maliyet = m.data;
  try { const r = await fetch('kurlar.json', { cache: 'no-store' }); if (r.ok) V.kurlar = await r.json(); } catch { /* çevrimdışı: eldeki kurlar */ }
  V.kurlar = V.kurlar || {};
  hesapla();
}

// ------------------------------------------------------------------
// Hesaplar (Excel formüllerinin karşılığı)
// ------------------------------------------------------------------
function hesapla() {
  const kesim = ayar('kasa_kesim') || '2026-12-15';
  const har = V.hareket.filter((h) => h.tarih >= kesim);
  // Kasa
  const acilis = { TRY: ayarSayi('acilis_try') || 0, EUR: ayarSayi('acilis_eur') || 0, USD: ayarSayi('acilis_usd') || 0 };
  const kasa = { ...acilis };
  for (const h of har) kasa[h.doviz] = (kasa[h.doviz] || 0) + (h.yon === 'giris' ? 1 : -1) * Number(h.tutar);
  const acilisTL = acilis.TRY + (acilis.EUR ? tlDeger(acilis.EUR, 'EUR') ?? 0 : 0) + (acilis.USD ? tlDeger(acilis.USD, 'USD') ?? 0 : 0);
  const acilisEUR = DOVIZLER.reduce((t, d) => t + (acilis[d] ? eurDeger(acilis[d], d) ?? 0 : 0), 0);
  const kasaEUR = DOVIZLER.reduce((t, d) => t + (kasa[d] ? eurDeger(kasa[d], d) ?? 0 : 0), 0);
  let kasaTL = acilisTL;
  for (const h of har) kasaTL += (h.yon === 'giris' ? 1 : -1) * (harTL(h) ?? 0);

  // Siparişlere göre tahsil edilen (sözleşme dövizinde) -> ilk açık vadeden düşülür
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
  // Maliyet sekmelerindeki kalan ödemeler (kalıp ve tekne üretimi) de çıkış olarak plana girer
  const maliyetCikis = V.maliyet.filter((m) => ['kalip', 'uretim'].includes(m.kapsam) && Number(m.kalan_odeme) > 0).map((m) => ({
    id: 'm' + m.id, yon: 'cikis', kategori: m.kapsam === 'kalip' ? 'Sky 11 çizim, model ve kalıp' : 'Teknelerin kalan yapımı',
    siparis_id: m.siparis_id, kalem: m.urun, vade: m.odeme_gunu, doviz: m.doviz, tutar: m.kalan_odeme, durum: 'bekliyor',
    _kalan: Number(m.kalan_odeme), _eur: eurDeger(m.kalan_odeme, m.doviz), _maliyet: true,
  }));

  const today = bugun();
  const planSonu = ayar('plan_sonu') || '2027-06-30';
  const gecikme = ayarSayi('sky_gecikme_gun') || 0;
  const aktifPlan = [...V.plan, ...maliyetCikis].filter((p) => p._kalan > 0 && p.durum !== 'opsiyonel');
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
      d.toplamGiris = Object.values(d.giris).reduce((a, b) => a + b, 0);
      d.toplamCikis = Object.values(d.cikis).reduce((a, b) => a + b, 0);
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
    aylik.push([b, s, (b === ayBasi(b) ? '' : `${b.slice(8, 10)}–`) + AYLAR[Number(b.slice(5, 7)) - 1].slice(0, 3) + ' ' + b.slice(2, 4)]);
  }
  const haftalik = [];
  for (let i = 0, b = kesim; i < 13; i++, b = gunEkle(b, 7)) haftalik.push([b, gunEkle(b, 6), `${tKisa(b)}–${tKisa(gunEkle(b, 6))}`]);
  const ay = donemler(aylik), hafta = donemler(haftalik);
  const enKotu = ay.reduce((m, d) => Math.min(m, d.kapanis), Infinity);
  const ilkAcik = ay.find((d) => d.kapanis < 0);
  V.h = { kesim, kasa, kasaTL, kasaEUR, acilisEUR, sipTahsil, uyari, ay, hafta, enKotu, ilkAcik, aktifPlan, today };
}

// ------------------------------------------------------------------
// Ortak form
// ------------------------------------------------------------------
function formModal(baslikMetni, alanlar, kayit, kaydet, sil) {
  const { modal, esc, $, sayiOku, bildir } = C;
  const girdi = (a) => {
    const v = kayit[a.k] ?? '';
    if (a.t === 'secim') return `<select id="f-${a.k}">${a.s.map(([d, l]) => `<option value="${esc(d)}" ${String(v) === String(d) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
    if (a.t === 'uzun') return `<textarea id="f-${a.k}">${esc(v)}</textarea>`;
    if (a.t === 'tarih') return `<input id="f-${a.k}" type="date" value="${esc(v)}">`;
    if (a.t === 'sayi') return `<input id="f-${a.k}" inputmode="decimal" value="${v === '' || v == null ? '' : esc(String(v).replace('.', ','))}">`;
    return `<input id="f-${a.k}" value="${esc(v)}">`;
  };
  modal(`<h2>${esc(baslikMetni)}</h2>${alanlar.map((a) => `<label>${esc(a.l)}</label>${girdi(a)}${a.ipucu ? `<div class="soluk">${esc(a.ipucu)}</div>` : ''}`).join('')}
    <div class="dugmeler"><button class="btn" id="f-kaydet">Kaydet</button><button class="btn ikincil" data-kapat>Vazgeç</button>
    ${sil ? '<button class="btn tehlike" id="f-sil" style="margin-left:auto">Sil</button>' : ''}</div>`, (m, kapat) => {
    $('#f-kaydet', m).onclick = async () => {
      const y = {};
      for (const a of alanlar) {
        const raw = $('#f-' + a.k, m).value;
        y[a.k] = a.t === 'sayi' ? sayiOku(raw) : a.t === 'tarih' ? raw || null : a.t === 'secim' && a.sayi ? (raw === '' ? null : Number(raw)) : raw.trim();
        if (a.zorunlu && (y[a.k] == null || y[a.k] === '')) { bildir(`${a.l} gerekli`, true); return; }
      }
      try { await kaydet(y); kapat(); } catch { /* hata gösterildi */ }
    };
    if (sil) $('#f-sil', m).onclick = async () => { if (confirm('Silinsin mi? Geri alınamaz.')) { try { await sil(); kapat(); } catch { /* */ } } };
  });
}

const sipSecenek = () => [['', '—'], ...V.siparisler.map((s) => [s.id, s.ad])];

function hareketFormu(h, sonra) {
  const { sb, hataVarsa, bildir } = C;
  const yeni = !h.id;
  const katlar = h.yon === 'giris' ? [...GIRIS_KAT, ...CIKIS_KAT] : [...CIKIS_KAT, ...GIRIS_KAT];
  const [, bt, bn] = (h.belge || '').match(/^(Fatura|Resmî makbuz|Diğer)?(?: · )?(.*)$/) || [];
  h.belge_tur = bt || (bn ? 'Diğer' : ''); h.belge_no = bn || '';
  const alanlar = [
    { k: 'tarih', l: 'Tarih', t: 'tarih', zorunlu: true },
    { k: 'yon', l: 'Yön', t: 'secim', s: [['giris', 'Giriş (+)'], ['cikis', 'Çıkış (−)']] },
    { k: 'kategori', l: 'Tür', t: 'secim', s: [...new Set([...katlar, ...(h.kategori ? [h.kategori] : [])])].map((x) => [x, x]) },
    { k: 'siparis_id', l: 'Sipariş / tekne', t: 'secim', s: sipSecenek(), sayi: true },
    { k: 'karsi_taraf', l: 'Kalem / karşı taraf' },
    { k: 'doviz', l: 'Döviz', t: 'secim', s: DOVIZLER.map((d) => [d, d]) },
    { k: 'tutar', l: 'Tutar', t: 'sayi', zorunlu: true },
    { k: 'sozlesme_dovizinde', l: 'Euro karşılığı (€)', t: 'sayi', ipucu: h.yon === 'giris' ? 'Sipariş tahsilatında kaç € sayıldığını yaz; cariden yalnız bu düşer. Diğer girişlerde boş bırak, o günün kuruyla hesaplanır.' : 'Boş bırak: ödeme gününün Merkez Bankası euro kuruyla hesaplanır. Alım euro üzerinden anlaşıldıysa o tutarı yaz.' },
    { k: 'tl_karsiligi', l: 'Fiilî TL karşılığı', t: 'sayi', ipucu: 'Yalnız EUR/USD ödemede; boşsa plan kuru kullanılır.' },
    { k: 'kanal', l: 'Ödeme kanalı', t: 'secim', s: [...new Set(['', 'Banka', 'Nakit', 'Kredi kartı', 'Çek', h.kanal || ''])].map((x) => [x, x || '— seç —']) },
    { k: 'belge_tur', l: 'Belge', t: 'secim', s: [['', 'Henüz girilmedi'], ['Fatura', 'Fatura'], ['Resmî makbuz', 'Resmî makbuz (vergi, SGK)'], ['Diğer', 'Diğer']] },
    { k: 'belge_no', l: 'Belge no / referans' },
    { k: 'notlar', l: 'Not', t: 'uzun' },
  ];
  formModal(yeni ? (h.yon === 'giris' ? 'Yeni giriş' : 'Yeni çıkış') : 'Hareketi düzenle', alanlar, h, async (y) => {
    const sip = V.siparisler.find((x) => x.id === y.siparis_id);
    if (y.yon === 'giris' && sip && y.doviz !== sip.para_birimi && y.sozlesme_dovizinde == null) {
      bildir('Euro karşılığını yaz; sözleşme carisinden bu tutar düşülecek', true); throw new Error('euro karşılığı eksik');
    }
    if (y.doviz === 'TRY') y.tl_karsiligi = y.tutar;
    // Kurdan hesaplanmış karşılık, tutar/tarih değişince yenilenir; elle yazılan korunur
    const eski = h.id && !(h.yon === 'giris' && h.siparis_id) ? gunEUR(h.tutar, h.doviz, h.tarih) : null;
    if (y.doviz === 'EUR') y.sozlesme_dovizinde = null;
    else if (y.sozlesme_dovizinde == null || (eski != null && Math.abs(y.sozlesme_dovizinde - eski) < 0.005)) y.sozlesme_dovizinde = gunEUR(y.tutar, y.doviz, y.tarih);
    const { belge_tur, belge_no, ...alan } = y;
    const kayit = { ...alan, belge: [belge_tur, belge_no].filter(Boolean).join(' · '), plan_id: h.plan_id ?? null };
    const r = yeni ? await sb.from('nakit_hareketleri').insert(kayit) : await sb.from('nakit_hareketleri').update(kayit).eq('id', h.id);
    hataVarsa(r.error);
    if (h.plan_id && h._planiKapat) hataVarsa((await sb.from('nakit_plan').update({ durum: 'odendi' }).eq('id', h.plan_id)).error);
    bildir('Kaydedildi'); sonra();
  }, yeni ? null : async () => { hataVarsa((await sb.from('nakit_hareketleri').delete().eq('id', h.id)).error); bildir('Silindi'); sonra(); });
}

function faturaFormu(f, sonra) {
  const { sb, hataVarsa, bildir } = C;
  formModal(f.id ? 'Faturayı düzenle' : 'Kesilen fatura', [
    { k: 'odeme_gunu', l: 'Fatura tarihi', t: 'tarih', zorunlu: true }, { k: 'kod', l: 'Fatura no' },
    { k: 'doviz', l: 'Döviz', t: 'secim', s: DOVIZLER.map((d) => [d, d]) },
    { k: 'plan_toplam', l: 'Fatura tutarı', t: 'sayi', zorunlu: true, ipucu: 'Sözleşme bedeli KDV dahilse KDV dahil, hariçse KDV hariç tutarı yaz. Euro karşılığı fatura gününün kuruyla hesaplanır.' },
    { k: 'notlar', l: 'Not', t: 'uzun' },
  ], f, async (y) => {
    const e = gunEUR(y.plan_toplam, y.doviz, y.odeme_gunu);
    if (e == null) { bildir('Bu tarihin kuru bulunamadı', true); throw new Error('kur yok'); }
    const kayit = { ...y, kapsam: 'fatura', siparis_id: f.siparis_id, urun: 'Satış faturası', gerceklesen: e };
    const r = f.id ? await sb.from('maliyet_kalemleri').update(kayit).eq('id', f.id) : await sb.from('maliyet_kalemleri').insert(kayit);
    hataVarsa(r.error); bildir('Kaydedildi'); sonra();
  }, f.id ? async () => { hataVarsa((await sb.from('maliyet_kalemleri').delete().eq('id', f.id)).error); bildir('Silindi'); sonra(); } : null);
}

function planFormu(p, sonra) {
  const { sb, hataVarsa, bildir } = C;
  const yeni = !p.id;
  const katlar = p.yon === 'giris' ? [...GIRIS_KAT, ...CIKIS_KAT] : [...CIKIS_KAT, ...GIRIS_KAT];
  formModal(yeni ? (p.yon === 'giris' ? 'Yeni beklenen tahsilat' : 'Yeni planlı ödeme') : 'Plan kalemini düzenle', [
    { k: 'yon', l: 'Yön', t: 'secim', s: [['giris', 'Tahsilat (+)'], ['cikis', 'Ödeme (−)']] },
    { k: 'kategori', l: 'Tür', t: 'secim', s: [...new Set([...katlar, ...(p.kategori ? [p.kategori] : [])])].map((x) => [x, x]) },
    { k: 'siparis_id', l: 'Sipariş / tekne', t: 'secim', s: sipSecenek(), sayi: true },
    { k: 'kalem', l: 'Kalem / karşı taraf', zorunlu: true },
    { k: 'vade', l: 'Vade / ödeme günü', t: 'tarih' },
    { k: 'doviz', l: 'Döviz', t: 'secim', s: DOVIZLER.map((d) => [d, d]) },
    { k: 'tutar', l: 'Tutar', t: 'sayi', ipucu: 'Bilinmiyorsa boş bırak; "tutar eksik" uyarısında görünür.' },
    { k: 'ozel_kur', l: 'Özel kur (TL)', t: 'sayi', ipucu: 'Boşsa Ayarlar’daki plan kuru kullanılır.' },
    { k: 'durum', l: 'Durum', t: 'secim', s: Object.entries(PLAN_DURUM) },
    { k: 'notlar', l: 'Not', t: 'uzun' },
  ], p, async (y) => {
    const r = yeni ? await sb.from('nakit_plan').insert(y) : await sb.from('nakit_plan').update(y).eq('id', p.id);
    hataVarsa(r.error); bildir('Kaydedildi'); sonra();
  }, yeni ? null : async () => { hataVarsa((await sb.from('nakit_plan').delete().eq('id', p.id)).error); bildir('Silindi'); sonra(); });
}

function maliyetFormu(m, sonra) {
  const { sb, hataVarsa, bildir } = C;
  const yeni = !m.id;
  const alanlar = [
    { k: 'bolum', l: 'Bölüm' }, { k: 'sistem', l: m.kapsam === 'kalip' ? 'Kalıp / parça' : m.kapsam === 'kabuk' ? 'Aşama' : 'Sistem' },
    ...(m.kapsam === 'uretim' ? [{ k: 'kod', l: 'Kod' }] : []),
    { k: 'urun', l: 'Ürün / hizmet / iş', zorunlu: true }, { k: 'marka', l: 'Marka / model' }, { k: 'tedarikci', l: 'Tedarikçi' },
    { k: 'miktar', l: 'Miktar', t: 'sayi' }, { k: 'birim', l: 'Birim' },
    ...(m.kapsam === 'uretim' ? [{ k: 'hedef', l: 'Hedef adet', t: 'sayi' }, { k: 'hazir', l: 'Hazır adet', t: 'sayi' }] : []),
    ...(m.kapsam === 'kabuk' ? [{ k: 'hazir', l: 'Mevcut stok', t: 'sayi' }] : []),
    { k: 'doviz', l: 'Döviz', t: 'secim', s: DOVIZLER.map((d) => [d, d]) },
    { k: 'plan_birim', l: 'Plan birim fiyat', t: 'sayi' }, { k: 'plan_toplam', l: m.kapsam === 'uretim' ? 'Üretim maliyeti' : 'Plan toplam', t: 'sayi' },
    { k: 'gerceklesen', l: 'Gerçekleşen', t: 'sayi' }, { k: 'odenen', l: 'Ödenen', t: 'sayi' },
    { k: 'kalan_odeme', l: 'Kalan ödeme', t: 'sayi', ipucu: 'Kalıp ve üretimde ödeme günüyle birlikte nakit planına çıkış olarak girer.' },
    { k: 'odeme_gunu', l: 'Ödeme günü', t: 'tarih' }, { k: 'notlar', l: 'Not', t: 'uzun' },
  ];
  formModal(yeni ? 'Yeni maliyet kalemi' : 'Maliyet kalemini düzenle', alanlar, m, async (y) => {
    const kayit = { ...y, kapsam: m.kapsam, siparis_id: m.siparis_id ?? null, model: m.model ?? '' };
    if (kayit.plan_toplam == null && kayit.plan_birim != null && kayit.miktar != null) kayit.plan_toplam = kayit.plan_birim * kayit.miktar;
    const r = yeni ? await sb.from('maliyet_kalemleri').insert({ ...kayit, sira: 999 }) : await sb.from('maliyet_kalemleri').update(kayit).eq('id', m.id);
    hataVarsa(r.error); bildir('Kaydedildi'); sonra();
  }, yeni ? null : async () => { hataVarsa((await sb.from('maliyet_kalemleri').delete().eq('id', m.id)).error); bildir('Silindi'); sonra(); });
}

// ------------------------------------------------------------------
// Ekranlar
// ------------------------------------------------------------------
const SEKMELER = [['ozet', 'Özet'], ['hafta', '13 Hafta'], ['hareket', 'Hareketler'], ['plan', 'Plan'], ['siparis', 'Siparişler'], ['maliyet', 'Maliyetler'], ['ayar', 'Ayarlar']];

export async function gorNakit(ctx, sekme = 'ozet', alt) {
  C = ctx;
  const { icerik, baslik, $$, esc } = C;
  baslik('Nakit ve maliyet');
  await yukle();
  const ust = `<div class="sekmeler">${SEKMELER.map(([k, a]) => `<button data-nsek="${k}" class="${sekme === k ? 'secili' : ''}">${a}</button>`).join('')}</div>`;
  const yenile = () => gorNakit(ctx, sekme, alt);
  const ekran = { ozet: ozetHtml, hafta: haftaHtml, hareket: hareketHtml, plan: planHtml, siparis: siparisHtml, maliyet: maliyetHtml, ayar: ayarHtml }[sekme] || ozetHtml;
  icerik.innerHTML = ust + ekran(alt);
  $$('[data-nsek]').forEach((b) => (b.onclick = () => (location.hash = `#/nakit/${b.dataset.nsek}`)));
  baglaOrtak(yenile, sekme, alt, esc);
}

function hizliDugmeler() {
  return `<div class="dugmeler" style="margin:0 0 10px"><button class="btn yesil esnek" data-yeni-har="giris">+ Giriş</button><button class="btn tehlike esnek" data-yeni-har="cikis">− Çıkış</button></div>`;
}

function ozetHtml() {
  const { esc } = C;
  const h = V.h, u = h.uyari;
  const kasaSatir = DOVIZLER.filter((d) => h.kasa[d]).map((d) => `<div class="satir"><span class="esnek soluk">${d}</span><b>${dv(h.kasa[d], d)}</b></div>`).join('');
  const uyarilar = [
    u.gecikmis.length && `<b>${u.gecikmis.length}</b> kalemin vadesi geçti (bugüne sayıldı)`,
    u.tutarEksik.length && `<b>${u.tutarEksik.length}</b> plan kaleminin tutarı eksik (ara hesaplar yalnız yazılan kalemleri kapsar)`,
    u.tarihsiz.length && `<b>${u.tarihsiz.length}</b> kalemin vadesi yok, plana girmedi`,
    u.kurEksik.length && `<b>${u.kurEksik.length}</b> dövizli kalemde kur eksik`,
    ayar('gozden_gecirildi') !== 'Evet' && 'Gider ve vade listesi henüz “gözden geçirildi” olarak işaretlenmedi (Ayarlar)',
  ].filter(Boolean);
  const ay = h.ay;
  const satir = (ad, f, cls = '') => `<tr class="${cls}"><td>${ad}</td>${ay.map((d) => `<td class="sayi">${tlKisa(f(d))}</td>`).join('')}</tr>`;
  return hizliDugmeler() + `
    <div class="kart"><div class="soluk">Elimizde kalan (güncel kurla €)</div>
      <div style="font-size:30px;font-weight:700;margin:4px 0;color:${h.kasaEUR < 0 ? 'var(--kirmizi)' : 'var(--lacivert)'}">${dv(h.kasaEUR, 'EUR')}</div>
      ${kasaSatir}<div class="soluk" style="margin-top:6px">Kasa kesimi ${tTarih(h.kesim)} · açılış ${eu(h.acilisEUR)} · 1 € = ${kur('EUR') ? kur('EUR').toLocaleString('tr-TR', { maximumFractionDigits: 4 }) + ' TL' : 'kur yok'}${ayar('kur_eur') ? ' (Ayarlar)' : gunKur(h.today) ? ` (TCMB ${tTarih(gunKur(h.today).gun)})` : ''}</div></div>
    ${resmiKart()}
    <div class="izgara">
      <div class="kart"><div class="soluk">En düşük ay sonu</div><b style="color:${h.enKotu < 0 ? 'var(--kirmizi)' : 'inherit'}">${eu(h.enKotu)}</b></div>
      <div class="kart"><div class="soluk">İlk açık ay</div><b>${h.ilkAcik ? esc(h.ilkAcik.ad) : 'Yok'}</b></div>
      <div class="kart"><div class="soluk">Beklenen tahsilat</div><b>${eu(h.aktifPlan.filter((p) => p.yon === 'giris').reduce((a, p) => a + (p._eur || 0), 0))}</b></div>
      <div class="kart"><div class="soluk">Planlı ödeme (yazılan)</div><b>${eu(h.aktifPlan.filter((p) => p.yon === 'cikis').reduce((a, p) => a + (p._eur || 0), 0))}</b></div>
    </div><div class="ara"></div>
    ${uyarilar.length ? `<div class="ipucu" style="background:#fff1d6;margin-bottom:10px">${uyarilar.map((x) => '• ' + x).join('<br>')}</div>` : ''}
    <div class="kart" style="overflow-x:auto"><h3>Aylık nakit projeksiyonu (€)</h3><table class="genis">
      <tr><th></th>${ay.map((d) => `<th class="sayi">${esc(d.ad)}</th>`).join('')}</tr>
      ${satir('Açılış bakiyesi', (d) => d.acilis)}
      ${satir('Sipariş tahsilatı', (d) => d.giris['Sipariş tahsilatı'])}
      ${satir('Diğer giriş', (d) => d.giris['Diğer giriş'])}
      ${satir('Toplam giriş', (d) => d.toplamGiris, 'ara-toplam')}
      ${OZET_SATIR.map(([a]) => satir(a, (d) => d.cikis[a])).join('')}
      ${satir('Toplam çıkış', (d) => d.toplamCikis, 'ara-toplam')}
      ${satir('Net nakit akışı', (d) => d.net)}
      ${satir('Kapanış bakiyesi', (d) => d.kapanis, 'toplam')}
      ${satir('Nakit açığı', (d) => Math.max(0, -d.kapanis))}
      ${satir(`Gecikmeli kapanış (Sky +${ayar('sky_gecikme_gun') || 0} gün)`, (d) => d.kapanisG)}
      ${satir('Gerçekleşen giriş', (d) => d.gerceklesenG)}
      ${satir('Gerçekleşen çıkış', (d) => d.gerceklesenC)}
    </table><div class="soluk">Vadesi geçmiş açık kalemler bugünün dönemine sayılır. Opsiyonel kalemler (yeni satış adayları) plana girmez.</div></div>
    ${u.tutarEksik.length ? `<details class="grup"><summary>Tutarı eksik kalemler <span>${u.tutarEksik.length}</span></summary><div class="liste">${u.tutarEksik.map(planSatir).join('')}</div></details>` : ''}`;
}

function resmiKart() {
  const har = V.hareket.filter((h) => h.tarih >= V.h.kesim);
  const top = (l) => l.reduce((a, h) => a + (harTL(h) ?? 0), 0);
  const cikis = har.filter((h) => h.yon === 'cikis'), eksik = cikis.filter((h) => !h.belge);
  return `<div class="kart"><h3>Resmî hesap (TL)</h3>
    <div class="satir"><span class="esnek">Banka hesabına giren</span><b>${tl(top(har.filter(resmiGiris)))}</b></div>
    <div class="satir"><span class="esnek">Faturalı / makbuzlu ödeme</span><b>${tl(top(cikis.filter(belgeli)))}</b></div>
    ${eksik.length ? `<div class="soluk">${eksik.length} ödemenin (${tl(top(eksik))}) belgesi henüz girilmedi. Harekete dokunup belgesini seç.</div>` : ''}</div>`;
}

function haftaHtml() {
  const { esc } = C;
  return hizliDugmeler() + `<div class="kart" style="overflow-x:auto"><h3>İlk 13 hafta (€)</h3><table class="genis">
    <tr><th>Hafta</th><th class="sayi">Açılış</th><th class="sayi">Giriş</th><th class="sayi">Ödeme</th><th class="sayi">Kapanış</th><th class="sayi">Açık</th><th class="sayi">Gecikmeli kap.</th><th class="sayi">Gerçekleşen</th></tr>
    ${V.h.hafta.map((d) => `<tr ${d.bas <= V.h.today && V.h.today <= d.son ? 'style="background:#e8f4fb"' : ''}><td>${esc(d.ad)}</td><td class="sayi">${tlKisa(d.acilis)}</td><td class="sayi">${tlKisa(d.toplamGiris)}</td>
      <td class="sayi">${tlKisa(d.toplamCikis)}</td><td class="sayi" style="${d.kapanis < 0 ? 'color:var(--kirmizi);font-weight:700' : 'font-weight:700'}">${tlKisa(d.kapanis)}</td>
      <td class="sayi">${tlKisa(Math.max(0, -d.kapanis))}</td><td class="sayi">${tlKisa(d.kapanisG)}</td><td class="sayi">${tlKisa(d.gerceklesenG - d.gerceklesenC)}</td></tr>`).join('')}
  </table><div class="soluk">Ay sonu artıda olsa da ara hafta eksiye düşebilir; yakın vadeyi buradan kontrol et.</div></div>`;
}

function hareketHtml() {
  const { esc } = C;
  const liste = V.hareket;
  let topG = 0, topC = 0, eurG = 0, eurC = 0, eurYok = 0;
  liste.filter((h) => h.tarih >= V.h.kesim).forEach((h) => { const e = harEUR(h); if (e == null) eurYok++; else if (h.yon === 'giris') eurG += e; else eurC += e; });
  liste.filter((h) => h.tarih >= V.h.kesim).forEach((h) => { const v = harTL(h) ?? 0; h.yon === 'giris' ? (topG += v) : (topC += v); });
  return hizliDugmeler() + `<div class="kart"><div class="satir"><span class="esnek">Kesimden beri giriş</span><b style="color:var(--yesil)">${dv(eurG, 'EUR')} · ${tl(topG)}</b></div>
    <div class="satir"><span class="esnek">Kesimden beri çıkış</span><b style="color:var(--kirmizi)">${eurC ? dv(eurC, 'EUR') + ' · ' : ''}${tl(topC)}</b></div>
    ${eurYok ? `<div class="soluk">${eurYok} hareketin euro karşılığı yok (kur bulunamadı ya da tahsilatta girilmedi); toplama katılmadı.</div>` : ''}
    <div class="satir"><span class="esnek">Elimizde kalan</span><b>${dv(V.h.kasaEUR, 'EUR')} · ${tl(V.h.kasaTL)}</b></div>
    ${Math.abs(V.h.kasaEUR - V.h.acilisEUR - eurG + eurC) >= 0.5 ? `<div class="soluk">Giriş − çıkış ${dv(V.h.acilisEUR + eurG - eurC, 'EUR')}; ${dv(V.h.kasaEUR - V.h.acilisEUR - eurG + eurC, 'EUR')} kur farkı.</div>` : ''}</div>${resmiKart()}
    ${liste.length ? `<div class="liste" style="border-radius:var(--r)">${liste.map((h) => `<div class="kalem" data-har="${h.id}">
      <div class="esnek"><div class="ad">${esc(h.karsi_taraf || h.kategori)}</div>
      <div class="soluk">${tTarih(h.tarih)} · ${esc(h.kategori)}${h.siparis_id ? ' · ' + esc(sipAd(h.siparis_id)) : ''}${h.notlar ? ' · ' + esc(h.notlar) : ''}</div></div>
      <div class="sag fiyat"><b style="color:${h.yon === 'giris' ? 'var(--yesil)' : 'var(--kirmizi)'}">${h.yon === 'giris' ? '+' : '−'}${harEUR(h) != null ? dv(harEUR(h), 'EUR') : dv(h.tutar, h.doviz)}</b>
      ${h.doviz !== 'EUR' ? `<div class="soluk">${dv(h.tutar, h.doviz)} ${h.yon === 'giris' ? 'geldi' : 'ödendi'}</div>${harEUR(h) && h.doviz === 'TRY' ? `<div class="soluk">1 € = ${nf2.format(h.tutar / harEUR(h))} TL</div>` : ''}` : ''}</div></div>`).join('')}</div>` : '<div class="bos">Henüz hareket yok.</div>'}`;
}

function planSatir(p) {
  const { esc } = C;
  const kalan = p._kalan, tam = p.tutar;
  return `<div class="kalem" data-plan="${p.id}"><div class="esnek"><div class="ad">${esc(p.kalem || p.kategori)}</div>
    <div class="soluk">${p.vade ? tTarih(p.vade) : 'Vade yok'} · ${esc(p.kategori)}${p.siparis_id ? ' · ' + esc(sipAd(p.siparis_id)) : ''}${p.durum !== 'bekliyor' ? ' · ' + PLAN_DURUM[p.durum] : ''}
    ${p.vade && p.vade < V.h.today && kalan > 0 ? ' · <span style="color:var(--kirmizi)">vadesi geçti</span>' : ''}</div></div>
    <div class="sag fiyat">${tam == null ? '<span class="rozet d-talep">Tutar eksik</span>' : `<b style="color:${p.yon === 'giris' ? 'var(--yesil)' : 'var(--kirmizi)'}">${dv(kalan, p.doviz)}</b>`}
    ${tam != null && kalan !== Number(tam) ? `<div class="soluk">${dv(tam, p.doviz)} üzerinden</div>` : ''}${p.doviz !== 'EUR' && p._eur ? `<div class="soluk">≈ ${dv(p._eur, 'EUR')}</div>` : ''}</div></div>`;
}

function planHtml(alt) {
  const yon = alt === '2' ? 'cikis' : 'giris';
  const liste = V.plan.filter((p) => p.yon === yon);
  const aylar = new Map();
  for (const p of liste) { const k = p.vade ? p.vade.slice(0, 7) : 'yok'; if (!aylar.has(k)) aylar.set(k, []); aylar.get(k).push(p); }
  const aktif = liste.filter((p) => p._kalan > 0 && p.durum !== 'opsiyonel');
  return `<div class="sekmeler"><button data-plan-yon="1" class="${yon === 'giris' ? 'secili' : ''}">Beklenen tahsilatlar</button><button data-plan-yon="2" class="${yon === 'cikis' ? 'secili' : ''}">Ödemeler</button></div>
    <button class="btn tam" data-yeni-plan="${yon}">+ ${yon === 'giris' ? 'Beklenen tahsilat' : 'Planlı ödeme'} ekle</button><div class="ara"></div>
    <div class="kart"><div class="satir"><span class="esnek">Açık ${yon === 'giris' ? 'tahsilat' : 'ödeme'} (€)</span><b>${eu(aktif.reduce((a, p) => a + (p._eur || 0), 0))}</b></div>
    ${DOVIZLER.map((d) => { const t = aktif.filter((p) => p.doviz === d).reduce((a, p) => a + p._kalan, 0); return t ? `<div class="satir soluk"><span class="esnek">${d}</span>${dv(t, d)}</div>` : ''; }).join('')}
    <div class="soluk">Bir kaleme dokununca düzenlersin; “Gerçekleşti” ile kasaya işlenir.</div></div>
    ${[...aylar.entries()].sort((a, b) => (a[0] === 'yok' ? 1 : b[0] === 'yok' ? -1 : a[0].localeCompare(b[0]))).map(([k, ps]) => `
      <details class="grup" open><summary>${k === 'yok' ? 'Vadesi belirsiz' : AYLAR[Number(k.slice(5, 7)) - 1] + ' ' + k.slice(0, 4)}<span>${ps.length}</span></summary>
      <div class="liste">${ps.map(planSatir).join('')}</div></details>`).join('')}`;
}

function siparisHtml(alt) {
  const { esc } = C;
  if (alt) {
    const s = V.siparisler.find((x) => x.id === Number(alt));
    if (!s) return '<div class="bos">Sipariş bulunamadı.</div>';
    const har = V.hareket.filter((h) => h.siparis_id === s.id);
    const plan = V.plan.filter((p) => p.siparis_id === s.id && p.yon === 'giris');
    const yeni = V.h.sipTahsil.get(s.id) || 0;
    const kalan = s.acilis_alacagi != null ? Number(s.acilis_alacagi) - yeni : null;
    const mal = V.maliyet.filter((m) => m.siparis_id === s.id);
    const malTop = mal.filter((m) => m.kapsam === 'tekne').reduce((a, m) => a + (Number(m.plan_toplam) || 0), 0);
    const fat = V.maliyet.filter((m) => m.kapsam === 'fatura' && m.siparis_id === s.id);
    const fatTop = fat.reduce((a, m) => a + (Number(m.gerceklesen) || 0), 0);
    return `<div class="kart"><div class="satir"><h2 class="esnek">${esc(s.ad)}</h2><button class="btn ikincil kucuk" data-sip-duz="${s.id}">Düzenle</button></div>
      <div class="soluk">${esc(s.model)}${s.motor ? ' · ' + esc(s.motor) : ''}${s.teslim_hedefi ? ' · Teslim ' + tTarih(s.teslim_hedefi) : ''}${s.sayfa_id ? ` · <a href="#/sayfa/${s.sayfa_id}">Envanter sayfası</a>` : ''}</div>
      <table><tr><td>Sözleşme bedeli</td><td class="sayi">${dv(s.sozlesme_bedeli, s.para_birimi)}</td></tr>
      <tr><td>Kesimden önce alınan</td><td class="sayi">${dv(s.onceden_alinan, s.para_birimi)}</td></tr>
      <tr><td>Kesimdeki alacak</td><td class="sayi">${dv(s.acilis_alacagi, s.para_birimi)}</td></tr>
      <tr><td>Kesimden sonra tahsil edilen</td><td class="sayi">${dv(yeni, s.para_birimi)}</td></tr>
      <tr><td class="soluk">Fiilen gelen (bilgi)</td><td class="sayi soluk">${DOVIZLER.map((d) => [d, har.filter((h) => h.yon === 'giris' && h.doviz === d).reduce((a, h) => a + Number(h.tutar), 0)]).filter(([, t]) => t).map(([d, t]) => dv(t, d)).join(' + ') || '–'}</td></tr>
      <tr class="toplam"><td>Kalan alacak</td><td class="sayi">${dv(kalan, s.para_birimi)}</td></tr>
      ${s.motor_maliyeti ? `<tr><td>Motor alış maliyeti</td><td class="sayi">${dv(s.motor_maliyeti, 'EUR')}</td></tr>` : ''}
      ${malTop ? `<tr><td>Motor, elektrik ve opsiyon planı</td><td class="sayi">${dv(malTop, 'EUR')}</td></tr>` : ''}</table>
      ${s.acilis_notu ? `<div class="soluk">${esc(s.acilis_notu)}</div>` : ''}${s.notlar ? `<div class="soluk">${esc(s.notlar)}</div>` : ''}
      <div class="dugmeler"><button class="btn yesil" data-tahsilat="${s.id}">+ Tahsilat işle</button><a class="btn ikincil" href="#/nakit/maliyet/${s.id}">Maliyetleri</a></div></div>
      <h3>Taksitler (yeni tahsilat ilk açık vadeden düşer)</h3>
      <div class="liste" style="border-radius:var(--r)">${plan.length ? plan.map(planSatir).join('') : '<div class="kalem soluk">Planlı taksit yok.</div>'}</div><div class="ara"></div>
      <h3>Faturalar</h3>
      <div class="kart"><div class="satir"><span class="esnek">Sözleşme bedeli</span>${dv(s.sozlesme_bedeli, 'EUR')}</div><div class="satir"><span class="esnek">Kesilen fatura</span>${fat.length ? dv(fatTop, 'EUR') : 'girilmedi'}</div>
      <div class="satir"><b class="esnek">Faturası kesilecek kalan</b><b>${s.sozlesme_bedeli == null ? 'Sözleşme bedeli eksik' : dv(Number(s.sozlesme_bedeli) - fatTop, 'EUR')}</b></div>
      ${fat.map((m) => `<div class="kalem" data-fat="${m.id}"><div class="esnek">${tTarih(m.odeme_gunu)}${m.kod ? ' · ' + esc(m.kod) : ''}</div><div class="sag fiyat"><b>${dv(m.gerceklesen, 'EUR')}</b><div class="soluk">${dv(m.plan_toplam, m.doviz)}</div></div></div>`).join('')}
      <div class="dugmeler"><button class="btn ikincil kucuk" data-yeni-fat="${s.id}">+ Kesilen fatura</button></div></div>
      <h3>Cari dökümü</h3>
      <div class="liste" style="border-radius:var(--r)">${har.length ? har.map((h) => `<div class="kalem" data-har="${h.id}"><div class="esnek"><div class="ad">${tTarih(h.tarih)} · ${esc(h.karsi_taraf || h.kategori)}</div>
        <div class="soluk">${esc([h.kanal, h.belge, h.notlar].filter(Boolean).join(' · '))}</div></div><div class="sag fiyat"><b>${dv(harEUR(h) ?? h.tutar, harEUR(h) != null ? s.para_birimi : h.doviz)}</b>
        ${harEUR(h) != null && h.doviz !== s.para_birimi ? `<div class="soluk">Fiilen gelen ${dv(h.tutar, h.doviz)}</div>` : ''}</div></div>`).join('') : '<div class="kalem soluk">Kesimden sonra tahsilat yok.</div>'}</div>`;
  }
  let topKalan = 0, topKalanEUR = 0;
  const kartlar = V.siparisler.map((s) => {
    const yeni = V.h.sipTahsil.get(s.id) || 0;
    const kalan = s.acilis_alacagi != null ? Number(s.acilis_alacagi) - yeni : null;
    topKalan += (tlDeger(kalan, s.para_birimi) || 0); if (s.para_birimi === 'EUR') topKalanEUR += kalan || 0;
    return `<a class="kart" href="#/nakit/siparis/${s.id}"><div class="satir"><b class="esnek">${esc(s.ad)}</b><span class="soluk">${esc(s.model)}</span></div>
      <div class="satir"><span class="esnek soluk">Sözleşme ${dv(s.sozlesme_bedeli, s.para_birimi)}</span><span>Kalan <b>${dv(kalan, s.para_birimi)}</b></span></div>
      ${s.teslim_hedefi ? `<div class="soluk">Teslim hedefi ${tTarih(s.teslim_hedefi)}</div>` : ''}</a>`;
  }).join('');
  return `<div class="kart"><div class="satir"><span class="esnek">Toplam kalan alacak</span><b>${dv(topKalanEUR, 'EUR')}</b></div><div class="satir soluk"><span class="esnek">Plan kuruyla yaklaşık TL (yalnız bilgi)</span>${tl(topKalan)}</div></div>${kartlar}
    <button class="btn ikincil tam" data-yeni-sip>+ Sipariş ekle</button>`;
}

function maliyetHtml(alt) {
  const { esc } = C;
  const secim = alt ? Number(alt) : null;
  const kapsamlar = [['tekne', 'Tekneler'], ['kalip', 'Sky 11 kalıp'], ['kabuk-Sky 11', 'Sky 11 kabuk'], ['kabuk-Alya 8', 'Alya 8 kabuk']];
  const mod = sessionStorage.getItem('maliyet-mod') || 'tekne';
  const sekme = `<div class="sekmeler">${kapsamlar.map(([k, a]) => `<button data-mmod="${k}" class="${mod === k ? 'secili' : ''}">${a}</button>`).join('')}</div>`;
  const tablo = (liste, kolon) => {
    const gruplar = new Map();
    for (const m of liste) { const k = m.bolum || 'Diğer'; if (!gruplar.has(k)) gruplar.set(k, []); gruplar.get(k).push(m); }
    return [...gruplar.entries()].map(([b, ms]) => {
      const top = {}; ms.forEach((m) => { if (m.plan_toplam != null) top[m.doviz] = (top[m.doviz] || 0) + Number(m.plan_toplam); });
      return `<details class="grup" open><summary>${esc(b)}<span>${Object.entries(top).map(([d, t]) => dv(t, d)).join(' + ') || ms.length}</span></summary><div class="liste">
        ${ms.map((m) => `<div class="kalem" data-mal="${m.id}"><div class="esnek"><div class="ad">${esc(m.kod ? m.kod + ' · ' : '')}${esc(m.urun)}</div>
          <div class="soluk">${esc([m.sistem, m.marka, m.tedarikci, m.miktar != null ? adet(m.miktar) + ' ' + (m.birim || '') : m.birim, kolon(m)].filter(Boolean).join(' · '))}</div>
          ${m.notlar ? `<div class="soluk">${esc(m.notlar)}</div>` : ''}</div>
          <div class="sag fiyat">${m.plan_toplam != null ? `<b>${dv(m.plan_toplam, m.doviz)}</b>` : m.plan_birim != null ? `<span class="soluk">${dv(m.plan_birim, m.doviz)}/birim</span>` : '<span class="soluk">–</span>'}
          ${m.gerceklesen != null ? `<div class="soluk">Gerç. ${dv(m.gerceklesen, m.doviz)}</div>` : ''}${Number(m.kalan_odeme) > 0 ? `<div class="soluk">Kalan ${dv(m.kalan_odeme, m.doviz)}</div>` : ''}</div></div>`).join('')}
        </div></details>`;
    }).join('');
  };
  const adet = (n) => nf2.format(Number(n));
  if (mod === 'tekne') {
    const s = V.siparisler.find((x) => x.id === secim) || V.siparisler[0];
    const liste = V.maliyet.filter((m) => m.siparis_id === s?.id && ['tekne', 'uretim'].includes(m.kapsam));
    const top = liste.filter((m) => m.kapsam === 'tekne').reduce((a, m) => a + (Number(m.plan_toplam) || 0), 0);
    const ger = liste.reduce((a, m) => a + (Number(m.gerceklesen) || 0), 0);
    const kabuk = V.maliyet.filter((m) => m.kapsam === 'kabuk' && m.model === s?.model);
    const kabukTop = {}; kabuk.forEach((m) => { if (m.plan_toplam != null) kabukTop[m.doviz] = (kabukTop[m.doviz] || 0) + Number(m.plan_toplam); });
    return sekme + `<div class="sekmeler">${V.siparisler.map((x) => `<button data-msip="${x.id}" class="${x.id === s?.id ? 'secili' : ''}">${esc(x.ad)}</button>`).join('')}</div>
      <div class="kart"><div class="satir"><span class="esnek">Motor, elektrik, opsiyon planı</span><b>${dv(top, 'EUR')}</b></div>
      <div class="satir"><span class="esnek">Standart kabuk bütçesi (${esc(s?.model || '')})</span><b>${Object.entries(kabukTop).map(([d, t]) => dv(t, d)).join(' + ') || '–'}</b></div>
      <div class="satir"><span class="esnek">Gerçekleşen</span><b>${dv(ger, 'EUR')}</b></div>
      <div class="soluk">Ortak envanter kalemleri burada ikinci kez maliyetlendirilmez. Üretim aşamalarındaki “kalan ödeme” ödeme günüyle nakit planına girer.</div></div>
      <div class="dugmeler" style="margin-bottom:10px"><button class="btn kucuk" data-yeni-mal="tekne">+ Maliyet kalemi</button><button class="btn ikincil kucuk" data-yeni-mal="uretim">+ Üretim aşaması</button></div>
      ${tablo(liste, (m) => (m.kapsam === 'uretim' ? `hedef ${m.hedef ?? '–'}, hazır ${m.hazir ?? '–'}` : ''))}`;
  }
  if (mod === 'kalip') {
    const liste = V.maliyet.filter((m) => m.kapsam === 'kalip');
    const odenen = liste.reduce((a, m) => a + (eurDeger(m.odenen, m.doviz) || 0), 0), kalan = liste.reduce((a, m) => a + (eurDeger(m.kalan_odeme, m.doviz) || 0), 0);
    return sekme + `<div class="kart"><div class="satir"><span class="esnek">Ödenen</span><b>${eu(odenen)}</b></div><div class="satir"><span class="esnek">Kalan ödeme</span><b>${eu(kalan)}</b></div>
      <div class="soluk">Kalıbın geçmiş maliyetini ve kalan ödemelerini parça parça gir. Kalan ödeme, ödeme günüyle nakit planına “Sky 11 çizim, model ve kalıp” olarak girer.</div></div>
      <button class="btn kucuk" data-yeni-mal="kalip">+ Kalıp kalemi</button><div class="ara"></div>${tablo(liste, (m) => (m.odenen != null ? 'ödenen ' + dv(m.odenen, m.doviz) : ''))}`;
  }
  const model = mod.split('-')[1];
  const liste = V.maliyet.filter((m) => m.kapsam === 'kabuk' && m.model === model);
  return sekme + `<div class="kart"><div class="soluk">${esc(model)} tek tekne kabuk malzeme referansı. “Mevcut stok” ve birim fiyatları güncelledikçe tekne bütçesi değişir.</div></div>
    <button class="btn kucuk" data-yeni-mal="kabuk">+ Kabuk malzemesi</button><div class="ara"></div>${tablo(liste, (m) => (m.hazir != null ? 'stok ' + adet(m.hazir) : ''))}`;
}

function ayarHtml() {
  const { esc } = C;
  const liste = [['kasa_kesim', 'Kasa kesim tarihi', 'tarih'], ['acilis_try', 'Kesimdeki TL nakit', 'sayi'], ['acilis_eur', 'Kesimdeki EUR nakit', 'sayi'],
    ['acilis_usd', 'Kesimdeki USD nakit', 'sayi'], ['kur_eur', 'EUR/TL plan kuru', 'sayi'], ['kur_usd', 'USD/TL plan kuru', 'sayi'],
    ['sky_gecikme_gun', 'Sky 11 tahsilat gecikmesi (gün, stres testi)', 'sayi'], ['plan_sonu', 'Plan sonu', 'tarih'],
    ['ilk_sky_teslim', 'İlk Sky 11 teslimi', 'tarih'], ['alya_teslim', 'İki Alya 8 teslimi', 'tarih'], ['gozden_gecirildi', 'Gider ve vade listesi gözden geçirildi mi? (Evet/Hayır)', 'metin']];
  return `<div class="kart">${liste.map(([k, l, t]) => `<label>${esc(l)}</label><input data-ayar="${k}" ${t === 'tarih' ? 'type="date"' : t === 'sayi' ? 'inputmode="decimal"' : ''}
    value="${esc(t === 'sayi' && ayar(k) != null ? String(ayar(k)).replace('.', ',') : ayar(k) ?? '')}">${V.ayar[k]?.aciklama ? `<div class="soluk">${esc(V.ayar[k].aciklama)}</div>` : ''}`).join('')}
    <div class="dugmeler"><button class="btn" id="ayar-kaydet">Kaydet</button></div></div>
    ${ayar('notlar') ? `<div class="kart"><h3>Excel’den gelen notlar</h3><div class="soluk" style="white-space:pre-line">${esc(ayar('notlar'))}</div></div>` : ''}
    <div class="kart soluk">Bu bölümü yalnızca yönetici görür. Ustalar ve satınalma nakit, sipariş ve maliyet tablolarına veritabanı seviyesinde erişemez.</div>`;
}

// ------------------------------------------------------------------
// Olaylar
// ------------------------------------------------------------------
function baglaOrtak(yenile, sekme, alt) {
  const { $$, $, sb, hataVarsa, bildir, sayiOku } = C;
  $$('[data-yeni-har]').forEach((b) => (b.onclick = () => hareketFormu({ tarih: bugun(), yon: b.dataset.yeniHar, kategori: b.dataset.yeniHar === 'giris' ? 'Sipariş tahsilatı' : 'Personel', doviz: 'TRY' }, yenile)));
  $$('[data-har]').forEach((el) => (el.onclick = () => hareketFormu({ ...V.hareket.find((h) => h.id === Number(el.dataset.har)) }, yenile)));
  $$('[data-plan]').forEach((el) => (el.onclick = () => {
    const p = V.plan.find((x) => String(x.id) === el.dataset.plan);
    if (!p) return;
    C.modal(`<h2>${C.esc(p.kalem || p.kategori)}</h2><div class="soluk">${p.vade ? tTarih(p.vade) : 'Vade yok'} · ${C.esc(p.kategori)} · Kalan ${dv(p._kalan, p.doviz)}</div>
      <div class="dugmeler"><button class="btn yesil" id="p-ger">Gerçekleşti, kasaya işle</button><button class="btn ikincil" id="p-duz">Düzenle</button><button class="btn ikincil" data-kapat>Kapat</button></div>`, (m, kapat) => {
      $('#p-duz', m).onclick = () => { kapat(); planFormu({ ...p }, yenile); };
      $('#p-ger', m).onclick = () => {
        kapat();
        hareketFormu({ tarih: bugun(), yon: p.yon, kategori: p.kategori, siparis_id: p.siparis_id, karsi_taraf: p.kalem, doviz: p.doviz, tutar: p._kalan || p.tutar,
          sozlesme_dovizinde: p.yon === 'giris' && p.siparis_id ? p._kalan : null, plan_id: p.yon === 'cikis' ? p.id : null, _planiKapat: p.yon === 'cikis' }, yenile);
      };
    });
  }));
  $$('[data-yeni-plan]').forEach((b) => (b.onclick = () => planFormu({ yon: b.dataset.yeniPlan, kategori: b.dataset.yeniPlan === 'giris' ? 'Sipariş tahsilatı' : 'Genel gider', doviz: 'TRY', durum: 'bekliyor' }, yenile)));
  $$('[data-plan-yon]').forEach((b) => (b.onclick = () => (location.hash = `#/nakit/plan/${b.dataset.planYon}`)));
  $$('[data-tahsilat]').forEach((b) => (b.onclick = () => {
    const s = V.siparisler.find((x) => x.id === Number(b.dataset.tahsilat));
    hareketFormu({ tarih: bugun(), yon: 'giris', kategori: 'Sipariş tahsilatı', siparis_id: s.id, doviz: 'TRY' }, yenile);
  }));
  $$('[data-yeni-fat]').forEach((b) => (b.onclick = () => faturaFormu({ siparis_id: Number(b.dataset.yeniFat), odeme_gunu: bugun(), doviz: 'TRY' }, yenile)));
  $$('[data-fat]').forEach((el) => (el.onclick = () => faturaFormu({ ...V.maliyet.find((m) => m.id === Number(el.dataset.fat)) }, yenile)));
  const sipForm = (s) => formModal(s.id ? 'Siparişi düzenle' : 'Yeni sipariş', [
    { k: 'ad', l: 'Sipariş adı', zorunlu: true }, { k: 'model', l: 'Model' },
    { k: 'sayfa_id', l: 'Envanter sayfası', t: 'secim', s: [['', '—'], ...(C.D.sayfalar || []).filter((x) => x.tur === 'tekne').map((x) => [x.id, x.ad])], sayi: true },
    { k: 'para_birimi', l: 'Sözleşme dövizi', t: 'secim', s: DOVIZLER.map((d) => [d, d]) }, { k: 'sozlesme_bedeli', l: 'Sözleşme bedeli', t: 'sayi' },
    { k: 'onceden_alinan', l: 'Kesimden önce alınan', t: 'sayi' }, { k: 'acilis_alacagi', l: 'Kesimdeki kalan alacak', t: 'sayi' }, { k: 'acilis_notu', l: 'Açılış notu' },
    { k: 'teslim_hedefi', l: 'Teslim hedefi', t: 'tarih' }, { k: 'motor', l: 'Satışa dahil motor' }, { k: 'motor_maliyeti', l: 'Motor alış maliyeti (€)', t: 'sayi' }, { k: 'notlar', l: 'Not', t: 'uzun' },
  ], s, async (y) => {
    const r = s.id ? await sb.from('siparisler').update(y).eq('id', s.id) : await sb.from('siparisler').insert({ ...y, sira: V.siparisler.length + 1 });
    hataVarsa(r.error); bildir('Kaydedildi'); yenile();
  }, s.id ? async () => { hataVarsa((await sb.from('siparisler').delete().eq('id', s.id)).error); bildir('Silindi'); location.hash = '#/nakit/siparis'; } : null);
  $$('[data-sip-duz]').forEach((b) => (b.onclick = () => sipForm({ ...V.siparisler.find((x) => x.id === Number(b.dataset.sipDuz)) })));
  $$('[data-yeni-sip]').forEach((b) => (b.onclick = () => sipForm({ para_birimi: 'EUR' })));
  $$('[data-mmod]').forEach((b) => (b.onclick = () => { sessionStorage.setItem('maliyet-mod', b.dataset.mmod); yenile(); }));
  $$('[data-msip]').forEach((b) => (b.onclick = () => (location.hash = `#/nakit/maliyet/${b.dataset.msip}`)));
  $$('[data-mal]').forEach((el) => (el.onclick = () => maliyetFormu({ ...V.maliyet.find((m) => m.id === Number(el.dataset.mal)) }, yenile)));
  $$('[data-yeni-mal]').forEach((b) => (b.onclick = () => {
    const mod = sessionStorage.getItem('maliyet-mod') || 'tekne';
    const k = b.dataset.yeniMal;
    const sip = Number(alt) || V.siparisler[0]?.id;
    maliyetFormu({ kapsam: k, doviz: k === 'kalip' ? 'TRY' : 'EUR', siparis_id: ['tekne', 'uretim'].includes(k) ? sip : null, model: k === 'kabuk' ? mod.split('-')[1] : k === 'kalip' ? 'Sky 11' : '',
      bolum: k === 'uretim' ? 'Üretim aşamaları' : k === 'tekne' ? 'Motor Bileşenleri' : '' }, yenile);
  }));
  const ak = $('#ayar-kaydet');
  if (ak) ak.onclick = async () => {
    for (const el of $$('[data-ayar]')) {
      let v = el.value.trim();
      if (el.inputMode === 'decimal') v = v === '' ? null : String(sayiOku(v));
      hataVarsa((await sb.from('nakit_ayarlar').upsert({ anahtar: el.dataset.ayar, deger: v || null, aciklama: V.ayar[el.dataset.ayar]?.aciklama || '' })).error);
    }
    bildir('Ayarlar kaydedildi'); yenile();
  };
}
