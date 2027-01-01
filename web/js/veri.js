// Barbossa ERP - para ve tekne verileri, hesaplar (yalnızca yönetici)
// Tek kaynak veritabanıdır; bütün ekranlar aynı hesaptan okur.
import { sb, D, gezinti, hataVarsa, hepsiniGetir, trBaslik, ekSi, sade } from './ortak.js';
import { denemeAl, denemeler, denemeleriKur, denemeAnahtari, denemeKartlari } from './deneme.js';

export const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const GUNLER = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
export const GIRIS_KAT = ['Sipariş tahsilatı', 'Diğer kesin giriş', 'Yeni satış adayı', 'Diğer giriş', 'İade'];
export const KART_ODEME = 'Kredi kartı ödemesi';
export const CIKIS_KAT = ['Personel', 'Personel yükleri', 'Genel gider', 'Abonelik', KART_ODEME, 'Borç ödemesi', 'Vergi ve diğer', 'Teknelerin kalan yapımı',
  'Sky 11 çizim, model ve kalıp', 'Malzeme / satınalma', 'Diğer çıkış'];
export const OZET_SATIR = [
  ['Teknelerin kalan yapımı', ['Teknelerin kalan yapımı', 'Malzeme / satınalma']],
  ['Sky 11 çizim, model ve kalıp', ['Sky 11 çizim, model ve kalıp']],
  ['Net ücret ve mesai', ['Personel']],
  ['SGK, stopaj ve yan haklar', ['Personel yükleri']],
  ['Atölye ve genel gider', ['Genel gider', 'Abonelik']],
  ['Borç / çek / kredi ödemeleri', ['Borç ödemesi', KART_ODEME]],
  ['Vergi ve diğer ödemeler', ['Vergi ve diğer', 'Diğer çıkış']],
];
export const PLAN_DURUM = { bekliyor: 'Bekliyor', kesin: 'Kesin', opsiyonel: 'Opsiyonel', odendi: 'Gerçekleşti', iptal: 'İptal' };
export const DOVIZLER = ['TRY', 'EUR', 'USD'];
export const SIMGE = { TRY: 'TL', EUR: '€', USD: '$' };

export const PIYASA = 'Piyasa'; // tedarikçisi yazılmamış mal; listede sabit seçenek
export const katAdi = (k) => (k === 'Malzeme / satınalma' ? 'Malzeme / satın alma' : k); // veritabanındaki eski yazım
export const V = { ayar: {}, siparisler: [], plan: [], hareket: [], maliyet: [], kalemler: null, kurlar: {}, ing: {}, alim: [], ted: new Map(), personel: [], duzenli: [], h: null, deneme: null }; // yüklenen veri

// ------------------------------------------------------------------ tarih
export const bugun = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
export const gunEkle = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const ayBasi = (iso) => iso.slice(0, 8) + '01';
export const aySonu = (iso) => { const d = new Date(iso.slice(0, 8) + '01T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() + 1); d.setUTCDate(0); return d.toISOString().slice(0, 10); };
export const ayAdi = (iso) => AYLAR[Number(iso.slice(5, 7)) - 1];
// '2026-12' biçimindeki aylar
export const ayEkle = (ay, n) => { const t = Number(ay.slice(0, 4)) * 12 + Number(ay.slice(5, 7)) - 1 + n; return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`; };
export const ayYaz = (ay) => `${ayAdi(ay)}${ay.slice(0, 4) === bugun().slice(0, 4) ? '' : ' ' + ay.slice(0, 4)}`;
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
// Kayda yazılacak euro karşılığı: o günün kuru henüz yayımlanmadıysa boş bırakılır, kur gelince kendiliğinden doğru hesaplanır
export const gunEURKayit = (tutar, doviz, iso) => (doviz !== 'EUR' && V.kurlar?.[iso] ? gunEUR(tutar, doviz, iso) : null);
// Geri verilen tahsilat (müşteriye ya da parayı gönderene): borç yeniden açılır, teknenin maliyetine girmez. Hangi paranın iadesi olduğu notun sonundaki işarettedir: [iade:gün:tutar:para:gönderen]
export const TAHSILAT_IADE = 'Tahsilat iadesi';
export const tahsilatIadesi = (h) => h.yon === 'cikis' && h.kategori === TAHSILAT_IADE;
const IADE = /\s*\[iade:(\d{4}-\d\d-\d\d):([\d.]+):([A-Z]{3}):[^\]]*\]\s*$/;
export const iadeIsareti = (h) => { const m = (h.notlar || '').match(IADE); return m && { tarih: m[1], tutar: Number(m[2]), doviz: m[3] }; };
export const iadeIsaretle = (h) => `[iade:${h.tarih}:${Number(h.tutar)}:${h.doviz}:${sade(virman(h)?.ad || h.karsi_taraf)}]`;
export const iadeNotu = (h) => `${gunAy(h.tarih, true)} ödemesinin iadesi ${iadeIsaretle(h)}`;
export const iadeleri = (h) => V.hareket.filter((x) => tahsilatIadesi(x) && x.siparis_id === h.siparis_id && (x.notlar || '').includes(iadeIsaretle(h)));
export const iadeAsli = (r) => V.hareket.find((h) => h.yon === 'giris' && h.siparis_id === r.siparis_id && (r.notlar || '').includes(iadeIsaretle(h))); // geri verilen tahsilatın kendisi
export const iadeKalan = (h) => (harEUR(h) ?? 0) - topla(iadeleri(h), harEUR); // geri verilmeyen kısmı, €
export const tamIade = (h) => h.yon === 'giris' && iadeleri(h).length > 0 && iadeKalan(h) < 0.01;
export const cariE = (h) => (h.yon === 'giris' ? 1 : -1) * (harEUR(h) ?? 0); // caride: gelen artı, geri verilen eksi
// Gelen € ya da $ bozdurulduysa eline geçen TL: borçtan döviz düşer, kasaya bu TL girer. Geri verirken euro TL ile alındıysa kasadan o TL çıkar
export const bozdurulan = (h) => ((h.yon === 'giris' || tahsilatIadesi(h)) && h.doviz !== 'TRY' && h.tl_karsiligi != null ? Number(h.tl_karsiligi) : null);
export const harTL = (h) => (h.tl_karsiligi != null ? Number(h.tl_karsiligi) : tlDeger(h.tutar, h.doviz));
// Kayıtlı euro karşılığı esastır; yoksa ödeme gününün kuru. Tekne tahsilatında karşılık elle girilir, kurdan türetilmez.
export const harEUR = (h) => (h.sozlesme_dovizinde != null ? Number(h.sozlesme_dovizinde) : h.doviz === 'EUR' ? Number(h.tutar)
  : h.yon === 'giris' && h.siparis_id ? null : gunEUR(h.tutar, h.doviz, h.tarih));
// Tahsilatta anlaşılan kur (gelen TL / sayılan euro); yalnız bilgi, hiçbir hesapta kullanılmaz
export const alinanKur = (h) => (h.yon === 'giris' && h.siparis_id && h.doviz === 'TRY' && harEUR(h) ? `Alınan kur ${kurYaz(h.tutar / harEUR(h))}` : '');
// Gelen paranın geldiği yol (ödeme şekli). Şirket hesabı, şahsi hesap ve kart bankadan geçer; gerisi diğer yollardan gelir
export const YOL = { Banka: 'Şirket hesabı', 'Şahsi hesap': 'Şahsi hesap', 'Kredi kartı': 'Kredi kartı', Nakit: 'Elden, nakit', 'Talimat ile': 'Talimat ile', Çek: 'Çek' };
export const yolGrubu = (h) => (h.yon !== 'giris' || h.kategori === 'İade' ? '' : !h.kanal ? 'yolsuz' : ['Banka', 'Şahsi hesap', 'Kredi kartı'].includes(h.kanal) ? 'banka' : 'diger');
// Parayı müşteriden başkası gönderdiyse kaydın belge alanında durur. Şirketse "Virman yazısı alınacak · Firma": yazı, fatura kesilirken ondan alınır.
// Şahıssa "İade edilecek · Kişi": ondan virman alınmaz, para iade edilir, müşteri kendi hesabından gönderir
export const virman = (h) => { const [, durum, ad] = (h.yon === 'giris' && (h.belge || '').match(/^(Virman yazısı alınacak|Virman yazısı alındı|İade edilecek) · (.+)$/)) || []; return ad ? (durum === 'İade edilecek' ? { ad, sahis: true } : { ad, alindi: /alındı$/.test(durum) }) : null; };
export const iadeBekler = (h) => !!virman(h)?.sahis && !tamIade(h);
// Kişinin yazılarda geçen tam adı ya da unvanı ve türü: nakit_ayarlar 'unvan:<ad>' { ad, unvan, tur: 'sirket' | 'sahis' }. "Ali" ile "Ali Bey" aynı kişidir
export const kisiOzu = (ad) => sade(ad).replace(/ (bey|hanim)$/, '');
export const kisiKaydi = (ad) => { try { return JSON.parse(V.ayar[`unvan:${kisiOzu(ad)}`]?.deger || 'null') || {}; } catch { return {}; } };
const SIRKET = / (ltd|limited|sti|as|a s|san|tic|ticaret|sanayi|sirketi|holding|kooperatifi|metal|insaat|yapi|denizcilik|marin|marine|yat|turizm|otel|gida|tekstil|otomotiv|oto|makina|makine|muhendislik|elektrik|elektronik|enerji|lojistik|nakliyat|tasarim|mobilya|grup|group|gmbh|inc|llc) /;
export const sirketMi = (ad) => { const t = kisiKaydi(ad).tur; return t ? t === 'sirket' : SIRKET.test(` ${sade(ad)} `); };
export const virmanYaz = (ad, alindi, sahis) => `${sahis ? 'İade edilecek' : `Virman yazısı ${alindi ? 'alındı' : 'alınacak'}`} · ${ad}`;
// Bir müşteriden gelenin dökümü: "Şirket hesabı 3.000 € · Talimat ile 10.000 € · Yolu yazılmayan 10.000 €". once: önceden alınan toplam, yolu bilinmez
export const yolOzeti = (gelenler, once, d) => [...Object.entries(YOL), ['', 'Yolu yazılmayan']].map(([k, ad]) => [ad, (k ? 0 : Number(once) || 0) + topla(gelenler.filter((h) => yolGrubu(h) && (k ? h.kanal === k : !YOL[h.kanal])), harEUR)]).concat([['Geri verilen', topla(gelenler.filter(tahsilatIadesi), harEUR)]]).filter(([, n]) => n > 0.004).map(([ad, n]) => `${ad} ${dv(n, d)}`).join(' · ');
// Kartla ödenen kasadan çıkmaz, kart borcuna yazılır; ekstre ödenince kasadan çıkar
export const kartli = (h) => h.kanal === 'Kredi kartı' && (h.yon === 'cikis' || h.kategori === 'İade');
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
const HAM = { ayar: {}, siparisler: [], plan: [], hareket: [], maliyet: [] }; // gerçek kayıtlar, veritabanındaki hâliyle
const SIRA = { plan: (x, y) => (x.vade || '9999').localeCompare(y.vade || '9999') || x.sira - y.sira || x.id - y.id, hareket: (x, y) => y.tarih.localeCompare(x.tarih) || y.id - x.id, maliyet: (x, y) => x.sira - y.sira || x.id - y.id };
async function ayarlariGetir() {
  const l = [];
  for (let bas = 0; ; bas += 1000) {
    const r = await sb.from('nakit_ayarlar').select('*').not('anahtar', 'like', 'gecmis:%').not('anahtar', 'like', 'bildirim_giden:%').order('anahtar').range(bas, bas + 999);
    if (r.error) return r;
    l.push(...r.data);
    if (r.data.length < 1000) return { data: l, error: null };
  }
}
let sonOkuma = { zaman: 0, yazma: -1 };
export async function yukle() {
  // Az önce okunmuş ve arada hiçbir şey yazılmamışsa sayfa beklemeden açılır
  if (V.h && sonOkuma.yazma === gezinti.yazma && Date.now() - sonOkuma.zaman < 30000) { ayir(); return; }
  const yazma = gezinti.yazma;
  const [a, s, p, h, m] = await Promise.all([
    ayarlariGetir(),
    sb.from('siparisler').select('*').order('sira').order('id'),
    hepsiniGetir('nakit_plan'),
    hepsiniGetir('nakit_hareketleri'),
    hepsiniGetir('maliyet_kalemleri'),
  ]);
  [a, s, p, h, m].forEach((r) => hataVarsa(r.error));
  denemeleriKur(a.data.filter((x) => denemeAnahtari(x.anahtar)));
  HAM.ayar = Object.fromEntries(a.data.filter((x) => !denemeAnahtari(x.anahtar)).map((x) => [x.anahtar, x]));
  HAM.siparisler = s.data;
  HAM.plan = p.data.sort(SIRA.plan); HAM.hareket = h.data.sort(SIRA.hareket); HAM.maliyet = m.data.sort(SIRA.maliyet);
  try { const r = await fetch('kurlar-satis.json', { cache: 'no-store' }); if (r.ok) V.kurlar = await r.json(); } catch { /* çevrimdışı: eldeki kurlar */ }
  const kart = (k) => { try { return JSON.parse(HAM.ayar[k]?.deger || '{}'); } catch { return {}; } };
  V.kurlar = { ...V.kurlar, ...kart('kur_tcmb') }; // dosya yayın gününe kadar olanı, kart sonrasını taşır
  V.ing = kart('kur_ing');
  sonOkuma = { zaman: Date.now(), yazma };
  ayir();
}

// ------------------------------------------------------------------ deneme siparişi (deposu: deneme.js)
// V'de ya gerçek kayıtlar durur ya da (adres bir denemenin sayfasıysa) yalnız o denemenin kayıtları. Panel, finans, cari, hatırlatma, arama, Excel ve telefona giden kuyruk denemeyi hiç görmez.
export { denemeler, denemeKartlari };
export const denemeMi = (s) => denemeler().some((x) => x.id === s?.id);
const KENDI = /^(?:bilgi|opsiyon|kisisel|belge):(\d+)/; // bir siparişe ait ayar kayıtları
// Adres hangi denemenin: sipariş, seçim, özet, maliyet, satın alma ve müşteri sayfaları
export function denemeAdresi(h = location.hash) {
  const l = denemeler();
  if (!l.length) return null;
  const no = Number((h.match(/^#\/(?:tekne|secim|ozet|maliyet\/tekne)\/(\d+)/) || h.match(/^#\/satinalma\?(?:.*&)?tekne=(\d+)/) || [])[1]), kod = (h.match(/^#\/satinalma(?:\/|\?(?:.*&)?kod=)(S\d{6}-\d+)/) || [])[1], kim = (h.match(/^#\/musteri\/([\w%:.-]+)/) || [])[1];
  if (no) return l.find((x) => x.id === no) || null;
  if (kod) return l.find((x) => denemeAl(x.id).maliyet.some((m) => m.kapsam === 'satinalma' && m.kod === kod)) || null;
  if (kim) return l.find((x) => kim === 's' + x.id || denemeAl(x.id).ayar['musteri:' + kim.slice(1)]) || null;
  return null;
}
export function ayir(d = denemeAdresi()) {
  V.deneme = d; gezinti.deneme = d ? d.id : 0;
  if (d) {
    const y = denemeAl(d.id);
    V.siparisler = [d]; V.plan = y.plan.sort(SIRA.plan); V.hareket = y.hareket.sort(SIRA.hareket);
    V.maliyet = [...y.maliyet, ...HAM.maliyet.filter((m) => m.kapsam === 'kabuk' && m.siparis_id == null)].sort(SIRA.maliyet); // kabuk malzemesi modele aittir, yalnız okunur
    V.ayar = { ...Object.fromEntries(Object.entries(HAM.ayar).filter(([k]) => !KENDI.test(k) && !/^(musteri:|personel:|duzenli:|acilis_|hatirlatma$)/.test(k))), ...y.ayar };
    V.ayar.kasa_kesim = { anahtar: 'kasa_kesim', deger: [HAM.ayar.kasa_kesim?.deger || '2026-12-15', ...V.hareket.map((h) => h.tarih)].sort()[0], aciklama: '' }; // denemenin ilk ödemesinden başlar
  } else Object.assign(V, HAM);
  document.body.classList.toggle('deneme', !!d);
  hesapla();
}
// Menüdeki sayılar, telefon kuyruğu, yedek gibi işler deneme sayfası açıkken de gerçek kayıtlarla yapılır
export function gercekte(f) {
  if (!V.deneme) return f();
  const tut = { ...V };
  ayir(null);
  try { return f(); } finally { const { kalemler } = V; Object.assign(V, tut, { kalemler }); gezinti.deneme = V.deneme.id; document.body.classList.add('deneme'); }
}
// Verilmiş bütün satın alma numaraları (denemelerinkiler de): aynı numara iki kez verilmesin
export const alimNolari = () => [HAM, ...denemeler().map((x) => denemeAl(x.id))].flatMap((y) => [...y.maliyet.filter((m) => m.kapsam === 'satinalma').map((m) => m.kod), ...y.hareket.flatMap((h) => sipKodlari(h.notlar))]);
// Denemenin bütün kartları silinir; gerçek tablolarda karşılığı yoktur
export async function denemeSil(no) { hataVarsa((await sb.from('nakit_ayarlar').delete().like('anahtar', `deneme:${no}:%`)).error); }

// ------------------------------------------------------------------ malzeme listeleri
// kalemler.aciklama "Liste: Yedek | Tür: Hortum | Marka: … | Ölçü: 12 mm | Yer: …" biçiminde tutulur; not kalemler.durum alanındadır.
// Eski (arşiv) listelerde düz yazıdır, o zaman tamamı ölçü sayılır.
const ALANLAR = { Liste: 'liste', Tür: 'tur', Marka: 'marka', Ölçü: 'olcu', Yer: 'yer' };
export function kalemAyir(k) {
  const y = { liste: '', tur: '', marka: '', olcu: '', yer: '', not: k.durum || '' }, a = k.aciklama || '';
  if (/^(Liste|Tür|Marka|Ölçü|Yer): /.test(a)) for (const p of a.split(' | ')) { const i = p.indexOf(': '), ad = ALANLAR[p.slice(0, i)]; if (ad) y[ad] = p.slice(i + 2); }
  else {
    y.liste = /^\[Yedek/.test(a) ? 'Yedek' : /^\[Opsiyonel/.test(a) ? 'Opsiyonel' : '';
    y.yer = a.match(/Bölüm:\s*(.+)$/)?.[1] || '';
    y.olcu = a.split(/\s*·\s*Bölüm:/)[0].replace(/^Bölüm:.*/, '').replace(/^\[[^\]]*\]\s*(·\s*)?/, '');
  }
  return { ...k, ...y };
}
const alanTemiz = (v) => String(v ?? '').replace(/\s*\|\s*/g, ' / ').replace(/\s+/g, ' ').trim();
export const kalemYaz = (y) => Object.entries(ALANLAR).map(([ad, k]) => [ad, alanTemiz(y[k])]).filter(([, v]) => v).map(([ad, v]) => `${ad}: ${v}`).join(' | ');
export const taslakListe = (s) => /^Envanter taslağı/.test(s?.ad || '');
// Kullanımdaki bütün listelerin kalemleri (arşiv hariç)
let kalemOkuma = { yazma: -1, zaman: 0 };
export async function kalemleriYukle() {
  if (V.kalemler && kalemOkuma.yazma === gezinti.kalemYazma && Date.now() - kalemOkuma.zaman < 3e5) return V.kalemler; // öteki cihazda değişeni en geç beş dakikada görür
  const yazma = gezinti.kalemYazma, l = [], idler = D.sayfalar.filter((s) => s.aktif).map((s) => s.id);
  for (let bas = 0; idler.length; bas += 1000) {
    const r = await sb.from('kalemler').select('*').in('sayfa_id', idler).order('id').range(bas, bas + 999);
    hataVarsa(r.error);
    l.push(...r.data);
    if (r.data.length < 1000) break;
  }
  V.kalemler = l.map(kalemAyir).sort((a, b) => a.sayfa_id - b.sayfa_id || a.sira - b.sira || a.id - b.id);
  kalemOkuma = { yazma, zaman: Date.now() };
  tedarikcileriKur();
  return V.kalemler;
}
// Liste kopyalanınca ürün notları da taşınır (veritabanındaki kopyalama işlevi notu almıyor)
export async function notlariKopyala(kaynak, hedef) {
  const g = new Map();
  for (const k of V.kalemler || []) if (k.sayfa_id === kaynak && k.durum && k.kod) { if (!g.has(k.durum)) g.set(k.durum, []); g.get(k.durum).push(k.kod); }
  (await Promise.all([...g].map(([durum, kodlari]) => sb.from('kalemler').update({ durum }).eq('sayfa_id', hedef).in('kod', kodlari)))).forEach((r) => hataVarsa(r.error));
}
// Hortum ve kablo hat hat yazılır, çapına (kabloda kalınlık ve renge) göre alınır: aynı cins olanların ortak anahtarı
const RENK = ['kirmizi', 'siyah', 'mavi', 'sari', 'yesil', 'beyaz', 'kahverengi', 'turuncu', 'gri', 'mor'];
const RENK_AD = { kirmizi: 'Kırmızı', siyah: 'Siyah', mavi: 'Mavi', sari: 'Sarı', yesil: 'Yeşil', beyaz: 'Beyaz', kahverengi: 'Kahverengi', turuncu: 'Turuncu', gri: 'Gri', mor: 'Mor' };
export function topluCins(k) {
  if (!/^(m|mt|metre)$/.test(sade(k.birim))) return null;
  const ad = k.urun || '', s = sade(ad);
  if (/ hatti$|^hortum$/.test(sade(k.tur)) && k.olcu) { const cins = ad.replace(/\s*\(.*$/, '').replace(/^(.*?)(\s)H\.(?=,|\s|$)/, (_, o, b) => `${o}${b}${/l[iıuü]$/.test(o) ? 'hortum' : 'hortumu'}`); return { a: `hortum ${sade(cins)} ${sade(k.olcu)}`, tur: 'Hortum', urun: cins, olcu: k.olcu, hat: ad.match(/\((.+)\)\s*$/)?.[1] || '' }; }
  if (/(^| )kablo(su)?( |$)/.test(s)) {
    const renk = RENK.filter((r) => s.split(' ').includes(r)), kalin = (`${k.olcu || ''} ${ad}`.match(/(\d+(?:[.,]\d+)?)\s*(?:mm|['’]?(?:l[iıuü]k)|$|\s)/i) || [])[1];
    if (kalin && renk.length === 1) return { a: `kablo ${renk[0]} ${kalin}`, tur: 'Kablo', urun: `${RENK_AD[renk[0]]} kablo`, olcu: `${kalin} mm²`, hat: ad };
  }
  return null;
}
// Birleşik satın alma satırı: S11-174||S11-175 (ürün adlarında + geçtiği için ayraç çift çizgi)
export const AYRAC = '||';
export const kodlar = (sistem) => (sistem || '').split(AYRAC).filter(Boolean);

// ------------------------------------------------------------------ tedarikçi ve müşteri kartları
// nakit_ayarlar içinde 'tedarikci:…' ve 'musteri:…' anahtarlı JSON kayıtlardır.
export const kayitlar = (on) => Object.values(V.ayar).filter((x) => x.anahtar.startsWith(on)).map((x) => { try { return { ...JSON.parse(x.deger || '{}'), _k: x.anahtar }; } catch { return { _k: x.anahtar }; } });
export async function kayitYaz(on, y) {
  const { _k, ...d } = y, k = _k || `${on}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  const satir = { anahtar: k, deger: JSON.stringify(d), aciklama: d.ad || '' };
  hataVarsa((await sb.from('nakit_ayarlar').upsert(satir)).error);
  V.ayar[k] = satir;
  if (on === 'tedarikci:') tedarikcileriKur();
  return k;
}
// Düzenli ödemenin hangi vadesine ait olduğu, hareketin notunun sonundaki işaretten bilinir: [duzenli:anahtar:2027-01-03] (bir kısmı ödendiyse :kismi)
const ISARET = /\s*\[(duzenli:[^\]]+)\]\s*$/;
export const notMetni = (n) => (n || '').replace(ISARET, '').replace(IADE, '');
export const notIsareti = (n) => (n || '').match(ISARET)?.[1] || '';
export async function kayitSil(k) { hataVarsa((await sb.from('nakit_ayarlar').delete().eq('anahtar', k)).error); delete V.ayar[k]; tedarikcileriKur(); }
export const tedAnahtar = (ad) => { const k = sade(ad); return !k || /^piyasa(dan)?$/.test(k) ? 'piyasa' : k; };
export const tedAd = (ad) => { const k = tedAnahtar(ad); return k === 'piyasa' ? PIYASA : V.ted.get(k)?.ad || String(ad).trim(); };
export function tedarikcileriKur() {
  const g = new Map(), taslak = new Set(D.sayfalar.filter(taslakListe).map((s) => s.id));
  const ekle = (ad, ozellik) => { const k = tedAnahtar(ad); if (k === 'piyasa') return; const t = g.get(k) || { k, ad: String(ad).trim(), kayit: null, alim: false, liste: 0, taslak: true }; ozellik(t); g.set(k, t); };
  for (const r of kayitlar('tedarikci:')) if (r.ad) ekle(r.ad, (t) => { t.ad = r.ad; t.kayit = r; t.taslak = false; });
  for (const m of V.maliyet) if (m.tedarikci) ekle(m.tedarikci, (t) => { t.taslak = false; if (m.kapsam === 'satinalma') t.alim = true; else t.liste++; });
  for (const h of V.hareket) if (h.yon === 'cikis' && h.karsi_taraf && !ekOdemesi(h) && sipKodlari(h.notlar).length) ekle(h.karsi_taraf, (t) => { t.taslak = false; t.alim = true; });
  for (const k of V.kalemler || []) if (k.tedarikci) ekle(k.tedarikci, (t) => { if (!taslak.has(k.sayfa_id)) { t.taslak = false; } });
  V.ted = g;
}
export const tedarikciListesi = () => [...V.ted.values()].sort((a, b) => a.ad.localeCompare(b.ad, 'tr'));

// ------------------------------------------------------------------ satın alma
// maliyet_kalemleri içinde kapsam = 'satinalma' satırları, talep numarasına göre toplanır:
//   kod          talep no (S261229-1)                model        'taslak', 'gonderildi' ya da '' (talep)
//   sistem       listedeki kaynağı (S11-023, t:…; hortum ve kabloda S11-174||S11-175)
//                ('fis' = ürünlere bölünmeden yazılan toplam; o ürünlerin gerceklesen'i 0'dır)
//   bolum        teknenin maliyet grubu              tedarikci    kimden (boş = Piyasa)
//   plan_birim   beklenen € birim fiyat              plan_toplam  beklenen € toplam
//   hazir        gelen miktar (boş = gelmedi)        gerceklesen  gelen malın € tutarı
//   odenen+doviz gelen malın kendi para birimiyle tutarı (12.450 TL, 50 $); boşsa yalnız euro biliniyor
//   odeme_gunu   kalan ödemenin günü                 notlar       ilk satırda satın almacıya not
// Ödenen tutar ayrıca saklanmaz; notunda talep numarası geçen kasa çıkışlarından, kime ödendiğine göre hesaplanır.
// Ek masraf (benzin, nakliye, yol) da ayrı satır değildir: notu "Ek masraf S261229-1" olan kasa çıkışı, ödenmediyse planlı ödemedir. Satıcıya borç sayılmaz.
export const sipKodlari = (metin) => (metin || '').match(/S\d{6}-\d+/g) || [];
export const ekOdemesi = (h) => /^Ek masraf/.test(h.notlar || '');
export const MAHSUP = 'öteki para birimindeki borca sayıldı';
export const alimTutar = (m) => (m.gerceklesen != null ? Number(m.gerceklesen) : m.plan_toplam != null ? Number(m.plan_toplam) : null);
export const kendiTutari = (m) => (m.odenen != null ? [Number(m.odenen), m.doviz] : Number(m.gerceklesen) > 0 ? [Number(m.gerceklesen), 'EUR'] : [null, 'TRY']);
export const parcaYaz = (l) => l.map((x) => dv(x.tutar, x.doviz)).join(' + ');

// Bir talebin tedarikçi tedarikçi, para birimi para birimi hesabı: birine fazla ödenen, başkasının borcunu kapatmaz
export function tedarikciHesabi(a) {
  const g = new Map();
  const al = (ad) => { const k = tedAnahtar(ad); if (!g.has(k)) g.set(k, { k, ad: tedAd(ad), satirlar: [], odemeler: [], mal: {}, malE: {}, odenen: {}, odenenE: {}, beklenen: 0, bekleyen: 0, vade: null }); return g.get(k); };
  const topla2 = (o, d, n) => { o[d] = yuv2((o[d] || 0) + n); };
  for (const m of [...a.kalemler, ...a.fisler]) {
    const t = al(m.tedarikci);
    t.satirlar.push(m);
    if (m.odeme_gunu && !t.vade) t.vade = m.odeme_gunu;
    if (m.hazir == null) { t.bekleyen++; t.beklenen += Number(m.plan_toplam) || 0; continue; }
    const [n, d] = kendiTutari(m);
    if (n) { topla2(t.mal, d, n); topla2(t.malE, d, Number(m.gerceklesen) || 0); }
  }
  for (const h of a.odemeler) { const t = al(h.karsi_taraf); t.odemeler.push(h); topla2(t.odenen, h.doviz, Number(h.tutar)); topla2(t.odenenE, h.doviz, harEUR(h) || 0); }
  for (const t of g.values()) {
    const kalan = {}, oran = (d) => (t.mal[d] ? t.malE[d] / t.mal[d] : 0);
    for (const d of DOVIZLER) kalan[d] = yuv2((t.mal[d] || 0) - (t.odenen[d] || 0));
    // 40 €'luk malın TL ile ödenmesi: o para biriminde mal alınmadıysa ya da "borca sayıldı" denmişse kur ile öteki borçtan düşer
    for (const c of DOVIZLER) {
      if (kalan[c] > -0.005 || (t.mal[c] && !t.odemeler.some((h) => h.doviz === c && (h.notlar || '').includes(MAHSUP)))) continue;
      const birim = t.odenen[c] ? t.odenenE[c] / t.odenen[c] : 0;
      let kredi = -kalan[c] * birim;
      const ilk = kredi;
      for (const d of DOVIZLER) {
        if (d === c || kalan[d] < 0.005 || !oran(d) || kredi <= 0) continue;
        const dus = Math.min(kredi, kalan[d] * oran(d));
        kalan[d] = yuv2(kalan[d] - dus / oran(d)); kredi -= dus;
        if (kalan[d] * oran(d) <= Math.max(1, t.malE[d] * 0.02)) kalan[d] = 0; // malın ve ödemenin günleri arasındaki kur farkı borç sayılmaz
      }
      if (birim) kalan[c] = kredi <= (kredi < ilk ? Math.max(1, ilk * 0.02) : 0.005) ? 0 : yuv2(-kredi / birim);
    }
    t.borc = DOVIZLER.filter((d) => kalan[d] > 0.004).map((d) => ({ doviz: d, tutar: kalan[d], eur: yuv2(kalan[d] * (oran(d) || 0)) }));
    t.fazla = DOVIZLER.filter((d) => kalan[d] < -0.004).map((d) => ({ doviz: d, tutar: -kalan[d], eur: yuv2(-kalan[d] * (t.odenen[d] ? t.odenenE[d] / t.odenen[d] : 0)) }));
    t.borcE = topla(t.borc, (x) => x.eur); t.fazlaE = topla(t.fazla, (x) => x.eur);
    t.beklenen = yuv2(t.beklenen);
  }
  return [...g.values()].sort((x, y) => (x.k === 'piyasa') - (y.k === 'piyasa') || x.ad.localeCompare(y.ad, 'tr'));
}

function alimlariTopla() {
  const g = new Map();
  for (const m of V.maliyet) {
    if (m.kapsam !== 'satinalma') continue;
    if (!g.has(m.kod)) g.set(m.kod, { kod: m.kod, tekne: m.siparis_id, taslak: false, gonderildi: false, satirlar: [] });
    const a = g.get(m.kod);
    a.satirlar.push(m);
    if (m.model === 'taslak') a.taslak = true;
    if (m.model === 'gonderildi') a.gonderildi = true;
  }
  const l = [...g.values()];
  for (const a of l) {
    a.tarih = `20${a.kod.slice(1, 3)}-${a.kod.slice(3, 5)}-${a.kod.slice(5, 7)}`;
    a.sira = Number(a.kod.split('-')[1]);
    a.kalemler = a.satirlar.filter((m) => m.sistem !== 'fis');
    a.fisler = a.satirlar.filter((m) => m.sistem === 'fis');
    a.not = a.kalemler.map((m) => m.notlar).filter(Boolean).join('\n');
    const cikis = V.hareket.filter((h) => h.yon === 'cikis' && sipKodlari(h.notlar).includes(a.kod));
    a.odemeler = cikis.filter((h) => !ekOdemesi(h));
    a.ekler = [...cikis.filter(ekOdemesi).map((h) => ({ ad: h.karsi_taraf, tutar: Number(h.tutar), doviz: h.doviz, eur: harEUR(h), h })),
      ...V.plan.filter((p) => p.yon === 'cikis' && ekOdemesi(p) && sipKodlari(p.notlar).includes(a.kod) && !['odendi', 'iptal'].includes(p.durum)).map((p) => ({ ad: p.kalem, tutar: Number(p._kalan), doviz: p.doviz, eur: p._eur, p }))];
    a.hesap = tedarikciHesabi(a);
    a.tedarikciler = [...new Set(a.kalemler.map((m) => tedAd(m.tedarikci)))];
    a.odenen = topla(a.odemeler, harEUR);
    a.mal = topla([...a.kalemler, ...a.fisler].filter((m) => m.hazir != null), (m) => m.gerceklesen);
    a.ek = topla(a.ekler, (x) => x.eur);
    a.beklenen = topla(a.hesap, (t) => t.beklenen);
    a.toplam = a.mal + a.beklenen;
    a.gelen = a.kalemler.filter((m) => m.hazir != null).length;
    // Bir ürün iki yerden alınınca ya da eksik gelince satırı bölünür; ekranda yine tek ürün sayılır
    const urun = new Map();
    for (const m of a.kalemler) { const k = m.sistem || `${m.urun}|${m.marka}`; urun.set(k, (urun.get(k) ?? true) && m.hazir != null); }
    a.urunSayi = urun.size; a.gelenUrun = [...urun.values()].filter(Boolean).length;
    a.tutarsiz = a.kalemler.filter((m) => m.hazir != null && m.gerceklesen == null).length;
    a.kalan = yuv2(topla(a.hesap, (t) => t.borcE));
    a.vade = a.hesap.find((t) => t.borc.length && t.vade)?.vade || null;
    const hepsi = a.kalemler.length > 0 && a.gelen === a.kalemler.length;
    a.bitti = hepsi && !a.tutarsiz && !a.hesap.some((t) => t.borc.length);
    a.durum = a.taslak ? 'taslak' : a.bitti ? 'kapandi' : hepsi ? 'geldi' : a.gelen ? 'kismi' : a.gonderildi ? 'gonderildi' : 'talep';
  }
  return l.sort((x, y) => y.tarih.localeCompare(x.tarih) || y.sira - x.sira);
}

// Bütün taleplerdeki tedarikçi borçları, para birimine göre ayrı
export function tedarikciBorclari() {
  const g = new Map();
  for (const a of V.alim) if (!a.taslak) for (const t of a.hesap) {
    if (!t.borc.length && !t.fazla.length) continue;
    if (!g.has(t.k)) g.set(t.k, { k: t.k, ad: t.ad, borc: {}, fazla: {}, borcE: 0, satirlar: [] });
    const b = g.get(t.k);
    for (const x of t.borc) b.borc[x.doviz] = yuv2((b.borc[x.doviz] || 0) + x.tutar);
    for (const x of t.fazla) b.fazla[x.doviz] = yuv2((b.fazla[x.doviz] || 0) + x.tutar);
    b.borcE += t.borcE;
    b.satirlar.push({ a, t });
  }
  return [...g.values()].sort((x, y) => y.borcE - x.borcE);
}
export const paraKumesi = (o) => DOVIZLER.filter((d) => o[d] > 0.004).map((d) => dv(o[d], d)).join(' + ');

// Bir ürünün alındığı yerler ve birim fiyatları, yeniden eskiye
export function fiyatGecmisi(kod) {
  const l = [];
  for (const a of V.alim) if (!a.taslak) for (const m of a.kalemler) {
    if (!kodlar(m.sistem).includes(kod) || !(Number(m.hazir) > 0) || !(Number(m.gerceklesen) > 0)) continue;
    const [n, d] = kendiTutari(m);
    l.push({ a, m, ted: tedAd(m.tedarikci), k: tedAnahtar(m.tedarikci), tarih: a.tarih, birimE: Number(m.gerceklesen) / Number(m.hazir), birim: n / Number(m.hazir), doviz: d });
  }
  return l;
}

// ------------------------------------------------------------------ personel
// Kart: nakit_ayarlar 'personel:…' { ad, gorev, maaslar: [{ ay, tutar }], basla, bitis, devreden, aylar: { '2027-01': { tutar, not } }, tel, not }
// Her ayın hakkı maaştan türer, ayrı satır yazılmaz. Aldığı para, türü "Personel" ve adı o kişi olan ödemelerdir; en eski alacaktan başlayarak düşer.
export const ufukAy = () => { const p = (ayar('plan_sonu') || '2027-06-30').slice(0, 7), a = ayEkle(bugun().slice(0, 7), 6); return p > a ? p : a; };
const maasi = (l, ay) => { let m = l[0]?.tutar ?? 0; for (const x of l) if (x.ay <= ay) m = x.tutar; return Number(m); };
export const personelOdemesi = (h) => h.yon === 'cikis' && h.kategori === 'Personel';
export function personelKur() {
  const bu = bugun().slice(0, 7), son = ufukAy();
  V.personel = kayitlar('personel:').filter((r) => r.ad).map((r) => {
    const k = sade(r.ad), maaslar = [...(r.maaslar || [])].sort((a, b) => a.ay.localeCompare(b.ay)), basla = r.basla || bu;
    const odemeler = V.hareket.filter((h) => personelOdemesi(h) && sade(h.karsi_taraf) === k && h.tarih >= basla + '-01');
    const alinan = yuv2(topla(odemeler, (h) => (h.doviz === 'TRY' ? h.tutar : harTL(h))));
    let para = alinan;
    const dus = (t) => { const d = Math.min(t, para); para = yuv2(para - d); return yuv2(t - d); };
    const devreden = Number(r.devreden) || 0, devKalan = dus(devreden), aylar = [];
    for (let a = basla; a <= son && !(r.bitis && a > r.bitis); a = ayEkle(a, 1)) {
      const maas = maasi(maaslar, a), ek = r.aylar?.[a], tutar = Number(ek?.tutar ?? maas);
      aylar.push({ ay: a, maas, tutar, not: ek?.not || '', kalan: dus(tutar) });
    }
    const hak = yuv2(devreden + topla(aylar.filter((x) => x.ay <= bu), (x) => x.tutar));
    return { key: r._k.slice(9), kayit: r, ad: r.ad, gorev: r.gorev || '', maas: maasi(maaslar, bu), devreden: r.devreden ?? null, devKalan, aylar, odemeler, alinan, hak,
      alacak: Math.max(0, yuv2(hak - alinan)), avans: Math.max(0, yuv2(alinan - hak)), gecmis: yuv2(devKalan + topla(aylar.filter((x) => x.ay < bu), (x) => x.kalan)), ayrildi: !!r.bitis && r.bitis < bu };
  }).sort((a, b) => a.ayrildi - b.ayrildi || b.maas - a.maas || a.ad.localeCompare(b.ad, 'tr'));
}
function personelPlani() {
  const g = new Map(), l = [];
  for (const p of V.personel) for (const a of p.aylar) { const x = g.get(a.ay) || { tutar: 0, kalan: 0, kisi: 0 }; x.tutar += a.tutar; x.kalan += a.kalan; if (a.kalan > 0) x.kisi++; g.set(a.ay, x); }
  const satir = (id, kalem, vade, tutar, kalan, alt) => l.push({ id, _alt: alt, yon: 'cikis', kategori: 'Personel', siparis_id: null, kalem, vade, doviz: 'TRY', tutar: yuv2(tutar), durum: kalan > 0.004 ? 'bekliyor' : 'odendi', _kalan: yuv2(kalan), _eur: eurDeger(kalan, 'TRY'), _personel: id.slice(1) });
  const dev = topla(V.personel, (p) => p.devKalan);
  if (dev > 0.004) satir('pd', 'Personelin geçmişten kalan alacağı', null, topla(V.personel, (p) => p.devreden), dev, `${V.personel.filter((p) => p.devKalan).length} kişi`);
  for (const [ay, x] of [...g].sort()) if (x.tutar) satir('p' + ay, `${ayAdi(ay)} maaşları`, aySonu(ay + '-01'), x.tutar, x.kalan, x.kisi ? `${x.kisi} kişi` : '');
  return l;
}

// ------------------------------------------------------------------ düzenli ödemeler
// Kart: nakit_ayarlar 'duzenli:…' { ad, tutar, doviz, siklik: 'ay' | 'yil' | 'hafta', ilk, bitis, kategori, kanal, tahmini, gunler: { '2027-01-31': { tutar, gun, atla } }, not }
export const SIKLIK = { ay: 'Her ay', yil: 'Her yıl', hafta: 'Her hafta' };
export function vadeUret(r, son) {
  const l = [], g = bugun(), [y, a, gun] = r.ilk.split('-').map(Number);
  for (let i = 0; i < 400; i++) {
    let v;
    if (r.siklik === 'hafta') v = gunEkle(r.ilk, 7 * i);
    else { const ay = ayEkle(`${y}-${String(a).padStart(2, '0')}`, i * (r.siklik === 'yil' ? 12 : 1)); v = `${ay}-${String(Math.min(gun, Number(aySonu(ay + '-01').slice(8)))).padStart(2, '0')}`; }
    if (r.bitis && v > r.bitis) break;
    if (v > son && l.some((x) => x >= g)) break; // yılda bir olanın sıradaki günü ufkun ötesinde de olsa görünür
    l.push(v);
  }
  return l;
}
export function duzenliKur() {
  const son = aySonu(ufukAy() + '-01'), odenen = new Map();
  for (const h of V.hareket) { const [, k, v, kismi] = notIsareti(h.notlar).split(':'); if (k) { const a = `${k}:${v}`; if (!odenen.has(a)) odenen.set(a, []); odenen.get(a).push({ h, kismi: !!kismi }); } }
  V.duzenli = kayitlar('duzenli:').filter((r) => r.ad && r.ilk).map((r) => {
    const key = r._k.slice(8), doviz = r.doviz || 'TRY';
    const vadeler = vadeUret(r, son).map((v) => {
      const g = r.gunler?.[v] || {}, od = odenen.get(`${key}:${v}`) || [], tutar = g.tutar ?? r.tutar ?? null;
      const oden = topla(od, ({ h }) => (h.doviz === doviz ? h.tutar : doviz === 'TRY' ? harTL(h) : doviz === 'EUR' ? harEUR(h) : 0));
      const kapandi = !!g.atla || od.some((x) => !x.kismi);
      return { v, gun: g.gun || v, tutar, atla: !!g.atla, odemeler: od.map((x) => x.h), kalan: kapandi ? 0 : tutar == null ? null : Math.max(0, yuv2(tutar - oden)) };
    });
    return { key, kayit: r, ad: r.ad, tutar: r.tutar ?? null, doviz, siklik: r.siklik || 'ay', kategori: r.kategori || 'Genel gider', kanal: r.kanal || '', tahmini: !!r.tahmini, vadeler, sonraki: vadeler.find((x) => x.kalan !== 0) || null };
  }).sort((a, b) => (a.sonraki?.gun || '9999').localeCompare(b.sonraki?.gun || '9999') || (b.tutar || 0) - (a.tutar || 0));
}
// Listeleri uzatmasın diye tek satırda toplanan küçük abonelikler
export const kucukAbonelik = (p) => p._duzenli && p.kategori === 'Abonelik' && p._eur != null && p._eur < 20 && p.vade >= bugun();
const duzenliPlani = () => { const son = aySonu(ufukAy() + '-01'); return V.duzenli.flatMap((d) => d.vadeler.filter((x) => x.kalan !== 0 && x.gun <= son).map((x) => ({ id: `d${d.key}:${x.v}`, _alt: d.kanal === 'Kredi kartı' ? 'karttan' : d.tahmini ? 'ortalama' : '', yon: 'cikis', kategori: d.kategori, siparis_id: null, kalem: d.ad, vade: x.gun, doviz: d.doviz, tutar: x.tutar, durum: 'bekliyor', _kalan: x.kalan, _eur: x.kalan == null ? null : eurDeger(x.kalan, d.doviz), _duzenli: `${d.key}|${x.v}` }))); };

// ------------------------------------------------------------------ hesaplar
export function hesapla() {
  const kesim = ayar('kasa_kesim') || '2026-12-15';
  const har = V.hareket.filter((h) => h.tarih >= kesim);
  // Kasa
  const acilis = { TRY: ayarSayi('acilis_try') || 0, EUR: ayarSayi('acilis_eur') || 0, USD: ayarSayi('acilis_usd') || 0 };
  const kasa = { ...acilis }, nakit = har.filter((h) => !kartli(h));
  for (const h of nakit) { const b = bozdurulan(h), d = b == null ? h.doviz : 'TRY'; kasa[d] = (kasa[d] || 0) + (h.yon === 'giris' ? 1 : -1) * (b ?? Number(h.tutar)); }
  const acilisTL = acilis.TRY + (acilis.EUR ? tlDeger(acilis.EUR, 'EUR') ?? 0 : 0) + (acilis.USD ? tlDeger(acilis.USD, 'USD') ?? 0 : 0);
  const acilisEUR = topla(DOVIZLER, (d) => (acilis[d] ? eurDeger(acilis[d], d) : 0));
  const kasaEUR = topla(DOVIZLER, (d) => (kasa[d] ? eurDeger(kasa[d], d) : 0));
  let kasaTL = acilisTL;
  for (const h of nakit) kasaTL += (h.yon === 'giris' ? 1 : -1) * (harTL(h) ?? 0);
  // Kart borcu (TL): kartla ödenenler, eksi karta gelen iadeler ve ödenen ekstreler
  const kartTL = yuv2(topla(har.filter(kartli), (h) => (h.yon === 'cikis' ? 1 : -1) * (harTL(h) ?? 0)) - topla(nakit.filter((h) => h.yon === 'cikis' && h.kategori === KART_ODEME), (h) => harTL(h) ?? 0));

  // Teknelere göre tahsil edilen (sözleşme dövizinde) -> ilk açık vadeden düşülür
  const sipTahsil = new Map();
  for (const h of har.filter((x) => x.siparis_id && ((x.yon === 'giris' && x.kategori !== 'İade') || tahsilatIadesi(x)))) {
    const s = V.siparisler.find((x) => x.id === h.siparis_id);
    const m = h.sozlesme_dovizinde != null ? Number(h.sozlesme_dovizinde) : s && h.doviz === s.para_birimi ? Number(h.tutar) : 0;
    sipTahsil.set(h.siparis_id, (sipTahsil.get(h.siparis_id) || 0) + (h.yon === 'giris' ? m : -m));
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
  // Kalıp ve üretimdeki kalan ödemeler ile satın almaların kalanı da çıkış olarak plana girer
  tedarikcileriKur();
  const maliyetCikis = V.maliyet.filter((m) => ['kalip', 'uretim'].includes(m.kapsam) && Number(m.kalan_odeme) > 0).map((m) => ({
    id: 'm' + m.id, yon: 'cikis', kategori: m.kapsam === 'kalip' ? 'Sky 11 çizim, model ve kalıp' : 'Teknelerin kalan yapımı',
    siparis_id: m.siparis_id, kalem: m.urun + (m.tedarikci ? `, ${tedAd(m.tedarikci)}` : ''), vade: m.odeme_gunu, doviz: m.doviz, tutar: m.kalan_odeme, durum: 'bekliyor',
    _kalan: Number(m.kalan_odeme), _eur: eurDeger(m.kalan_odeme, m.doviz), _maliyet: m.id,
  }));
  V.alim = alimlariTopla();
  const alimCikis = [];
  for (const a of V.alim) {
    if (a.taslak) continue;
    const satir = (t, ek, x) => alimCikis.push({ id: `a${a.kod}${t.k}${ek}`, yon: 'cikis', kategori: 'Malzeme / satınalma', siparis_id: a.tekne, kalem: `${t.ad}, satın alma ${a.kod}${ek === 'b' ? ', gelmemiş ürünler' : ''}`, vade: t.vade, durum: 'bekliyor', _alim: a.kod, ...x });
    for (const t of a.hesap) {
      for (const b of t.borc) satir(t, b.doviz, { doviz: b.doviz, tutar: b.tutar, _kalan: b.tutar, _eur: b.eur });
      const bek = yuv2(t.beklenen - t.fazlaE); // peşin ödenen, gelecek malın tutarından düşer
      if (t.beklenen > 0.004 && bek > 0.004) satir(t, 'b', { doviz: 'EUR', tutar: t.beklenen, _kalan: bek, _eur: bek });
    }
  }

  const today = bugun();
  const planSonu = ayar('plan_sonu') || '2027-06-30';
  const gecikme = ayarSayi('sky_gecikme_gun') || 0;
  personelKur(); duzenliKur();
  const kartGun = ayarSayi('kart_gun'), kartVade = kartGun ? [0, 1].map((i) => { const a = ayEkle(today.slice(0, 7), i); return `${a}-${String(Math.min(kartGun, Number(aySonu(a + '-01').slice(8)))).padStart(2, '0')}`; }).find((g) => g >= today) : null;
  const kartCikis = kartTL > 0.5 ? [{ id: 'kart', yon: 'cikis', kategori: KART_ODEME, siparis_id: null, kalem: 'Kredi kartı borcu', vade: kartVade, doviz: 'TRY', tutar: kartTL, durum: 'bekliyor', _kalan: kartTL, _eur: eurDeger(kartTL, 'TRY'), _kart: true, _alt: kartGun ? '' : 'ekstre gününü Ayarlar\'dan yaz' }] : [];
  const ekCikis = [...maliyetCikis, ...alimCikis, ...personelPlani(), ...duzenliPlani(), ...kartCikis];
  const aktifPlan = [...V.plan, ...ekCikis].filter((p) => p._kalan > 0 && p.durum !== 'opsiyonel');
  const uyari = {
    tutarEksik: [...V.plan, ...ekCikis].filter((p) => p.tutar == null && !['odendi', 'iptal', 'opsiyonel'].includes(p.durum)),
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
      for (const h of nakit.filter((x) => x.tarih >= bas && x.tarih <= son)) {
        const v = harEUR(h) ?? 0;
        if (h.yon === 'giris') { d.giris[h.kategori === 'Sipariş tahsilatı' ? 'Sipariş tahsilatı' : 'Diğer giriş'] += v; d.gerceklesenG += v; }
        else if (tahsilatIadesi(h)) { d.giris['Sipariş tahsilatı'] -= v; d.gerceklesenG -= v; }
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
      d.aday = topla(V.plan.filter((p) => p.yon === 'giris' && p.durum === 'opsiyonel' && p.vade && p.vade >= bas && p.vade <= son), (p) => p._eur);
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
    aylik.push([b, s, (b === ayBasi(b) ? '' : `${b.slice(8, 10)}–${s.slice(8, 10)} `) + ayAdi(b).slice(0, 3) + ' ' + b.slice(2, 4)]);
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
    if (!gidis.acik && k < -0.5) gidis.acik = { gun: x.gun, eksik: -k, p: x.p, enCok: { gun: x.gun, eksik: -k }, biter: null };
    // Açık nereye kadar büyüyor, hangi günün tahsilatıyla kapanıyor (birkaç euroluk artış günü değiştirmez)
    else if (gidis.acik && !gidis.acik.biter) { const e = gidis.acik.enCok; if (k >= 0) gidis.acik.biter = x.gun; else if (-k > e.eksik) { if (-k > e.eksik * 1.01) e.gun = x.gun; e.eksik = -k; } }
    if (k < gidis.dip.kalan) gidis.dip = { gun: x.gun, kalan: k };
  }
  V.h = { kesim, har, nakit, kartTL, kasa, kasaTL, kasaEUR, acilisEUR, sipTahsil, uyari, ay, hafta, enKotu, ilkAcik, aktifPlan, ekCikis, gidis, today };
}

// ------------------------------------------------------------------ tekne özeti
export const bittiMi = (m) => Number(m.hazir) >= 1;
// Üretim parçası ve aşaması: hazir 0 başlanmadı, 0-1 arası yapılıyor, 1 bitti. 'birim' başladığı gün, 'marka' bittiği gün (yapılırken tahmini bitiş)
export const yapiliyor = (m) => Number(m.hazir) > 0 && !bittiMi(m);
export const isoGun = (x) => (/^\d{4}-\d\d-\d\d$/.test(x || '') ? x : '');
export const EK_IS = 'Ek işler'; // üretim satırı: her teknede olmayan iş (ilave döküm, kalıp); aşama sayılmaz
export function tekneOzeti(s) {
  const yeni = V.h.sipTahsil.get(s.id) || 0;
  const n = (x) => (x == null || x === '' ? null : Number(x));
  const bedel = n(s.sozlesme_bedeli), once = n(s.onceden_alinan), alacak = n(s.acilis_alacagi);
  const kalan = alacak != null ? alacak - yeni : bedel != null ? bedel - (once || 0) - yeni : null;
  const tahsil = once != null ? once + yeni : bedel != null && alacak != null ? bedel - alacak + yeni : null;
  const taksitler = V.plan.filter((p) => p.siparis_id === s.id && p.yon === 'giris' && p.durum !== 'iptal');
  const acikTaksit = taksitler.filter((p) => p._kalan > 0 && p.durum !== 'opsiyonel');
  const gelenler = V.h.har.filter((h) => h.siparis_id === s.id && (h.yon === 'giris' || tahsilatIadesi(h)));
  const geciken = topla(acikTaksit.filter((p) => p.vade && p.vade < V.h.today), (p) => p._kalan);
  const uretim = V.maliyet.filter((m) => m.kapsam === 'uretim' && m.siparis_id === s.id);
  const parcalar = uretim.filter((m) => Number(m.hedef) >= 1), ekIsler = uretim.filter((m) => !(Number(m.hedef) >= 1) && m.bolum === EK_IS), asamalar = uretim.filter((m) => !(Number(m.hedef) >= 1) && m.bolum !== EK_IS);
  const sayilan = parcalar.length ? parcalar : asamalar;
  const biten = sayilan.filter(bittiMi).length, ad = parcalar.length ? 'parça' : 'aşama';
  const girildi = sayilan.some((m) => m.hazir != null), sur = sayilan.filter(yapiliyor).length;
  const durum = !girildi ? 'Durum girilmedi' : !biten ? (sur ? `${sur} ${ad} yapılıyor` : 'Başlanmadı')
    : biten === sayilan.length ? (parcalar.length ? 'Kabuk parçaları tamam' : 'Bütün aşamalar bitti')
      : `${sayilan.length} ${ad}nın ${ekSi(biten)} ${parcalar.length ? 'hazır' : 'bitti'}${sur ? `, ${sur} ${ad} yapılıyor` : ''}`;
  // Sözleşme = önceden alınan + kesimdeki alacak olmalı
  const fark = bedel != null && once != null && alacak != null ? yuv2(bedel - once - alacak) : 0;
  return { s, bedel, tahsil, kalan, yeni, taksitler, acikTaksit, gelenler, geciken, siradaki: acikTaksit.find((p) => p.vade) || acikTaksit[0], parcalar, asamalar, ekIsler, uretim,
    girildi, biten, sayi: sayilan.length, oran: sayilan.length ? biten / sayilan.length : 0, durum, fark, alimlar: V.alim.filter((a) => a.tekne === s.id) };
}
// Dolan gövde: biten parçaların payı kadar boyanır
let svgNo = 0;
export function govde(oran, etiket, stil = 'width="220" height="31"') {
  const id = 'g' + ++svgNo, yol = 'M4 12H150L166 3h22l10 9h38c-6 11-16 19-32 19H22C12 31 6 22 4 12z';
  return `<svg class="govde-svg" viewBox="0 0 240 34" ${stil} role="img" aria-label="${etiket}"><defs><clipPath id="${id}"><path d="${yol}"/></clipPath></defs>
    <g clip-path="url(#${id})"><rect width="240" height="34" fill="#D9E2E9"/><rect width="${Math.round(240 * Math.min(1, oran))}" height="34" fill="#0B6A70"/></g></svg>`;
}

// ------------------------------------------------------------------ tekne maliyeti
export const kalemAnahtar = (k) => k.kod || 'k:' + k.id;
// Listede "Yedek" ve "Opsiyonel" diye işaretli kalemler standart donanım sayılmaz
export const ekKalem = (k) => (k.liste ?? kalemAyir(k).liste);
// Listedeki kalemin en son alındığı € birim fiyat (bütün teknelerden)
export function sonFiyatlar() {
  const f = new Map();
  for (const a of [...V.alim].reverse()) {
    if (a.taslak) continue;
    for (const m of a.satirlar) {
      const b = Number(m.gerceklesen) > 0 && Number(m.hazir) > 0 ? Number(m.gerceklesen) / Number(m.hazir) : m.plan_birim != null ? Number(m.plan_birim) : null;
      if (b != null) for (const k of kodlar(m.sistem)) f.set(k, b);
    }
  }
  return f;
}
export const kabukModelleri = () => [...new Set(V.maliyet.filter((m) => m.kapsam === 'kabuk').map((m) => m.model))].sort((a, b) => (b.startsWith('Sky') - a.startsWith('Sky')) || a.localeCompare(b, 'tr'));
export function maliyetOzeti(t, kalemler) {
  const s = t.s, eur = (alan) => (m) => eurDeger(m[alan], m.doviz), ekSayi = kalemler.filter(ekKalem).length;
  kalemler = kalemler.filter((k) => !ekKalem(k));
  const tekneye = V.maliyet.filter((m) => m.kapsam === 'tekne' && m.siparis_id === s.id);
  const iscilik = tekneye.filter((m) => m.bolum === 'İşçilik'), motor = tekneye.filter((m) => m.bolum !== 'İşçilik');
  const kabuk = V.maliyet.filter((m) => m.kapsam === 'kabuk' && m.model === s.model);
  const alim = t.alimlar.filter((a) => !a.taslak).flatMap((a) => a.satirlar);
  const alinan = (b) => topla(alim.filter((m) => m.bolum === b), (m) => m.gerceklesen);
  const siparisli = new Set(alim.filter((m) => m.gerceklesen != null).flatMap((m) => kodlar(m.sistem))); // aynı kalem iki kez sayılmasın
  const fiyat = sonFiyatlar(), fiyatli = kalemler.filter((k) => fiyat.has(kalemAnahtar(k)));
  const baska = V.h.har.filter((h) => h.yon === 'cikis' && !tahsilatIadesi(h) && h.siparis_id === s.id && !sipKodlari(h.notlar).some((k) => V.alim.some((a) => a.kod === k)));
  const asama = t.uretim.filter((m) => m.plan_toplam != null || m.gerceklesen != null);
  const iscilikVar = iscilik.some((m) => m.plan_toplam != null || m.gerceklesen != null);
  const satirlar = [
    { k: 'motor', ad: 'Motor, tahrik ve elektrik', plan: motor.length ? topla(motor, eur('plan_toplam')) : null, ger: topla(motor.filter((m) => !siparisli.has('t:' + m.urun)), eur('gerceklesen')) + alinan('Motor, tahrik ve elektrik'), git: `#/maliyet/tekne/${s.id}` },
    { k: 'kabuk', ad: 'Kabuk malzemesi', plan: kabuk.length ? topla(kabuk, eur('plan_toplam')) : null, ger: alinan('Kabuk malzemesi'), git: `#/maliyet/kabuk/${1 + kabukModelleri().indexOf(s.model)}` },
    { k: 'donanim', ad: kalemler.length ? `Donanım, ${kalemler.length} ürün` : 'Donanım', plan: fiyatli.length ? topla(fiyatli, (k) => fiyat.get(kalemAnahtar(k)) * (Number(k.adet) || 0)) : null,
      planYazi: !kalemler.length ? 'Liste yok' : fiyatli.length ? '' : 'Fiyat bekliyor', planNot: fiyatli.length && fiyatli.length < kalemler.length ? `${fiyatli.length} ürün fiyatlı` : '', not: ekSayi ? `${ekSayi} yedek ve opsiyonel hariç` : '', ger: alinan('Donanım'), git: s.sayfa_id && !V.deneme ? `#/envanter/${s.sayfa_id}` : '' },
    { k: 'iscilik', ad: 'İşçilik payı', iscilik: iscilik[0] || null, plan: iscilikVar ? topla(iscilik, eur('plan_toplam')) : null, planYazi: iscilikVar ? '' : 'Girilmedi', ger: topla(iscilik, eur('gerceklesen')), gerYazi: iscilikVar ? '' : 'Girilmedi' },
  ];
  if (asama.length) satirlar.push({ k: 'uretim', ad: 'Üretim aşamalarına yazılanlar', plan: topla(asama, eur('plan_toplam')), ger: topla(asama, eur('gerceklesen')) });
  const ekler = t.alimlar.flatMap((a) => a.ekler), ekG = topla(ekler.filter((x) => x.h), (x) => x.eur), ekP = topla(ekler.filter((x) => x.p), (x) => x.eur);
  if (ekler.length) satirlar.push({ k: 'ek', ad: 'Ek masraf (benzin, nakliye, yol)', plan: ekP ? ekG + ekP : null, ger: ekG, planNot: ekP ? `${eu(ekP)} ödenecek` : '' });
  if (alim.some((m) => m.bolum === 'Opsiyonlar')) satirlar.push({ k: 'opsiyon', ad: 'Müşterinin opsiyonları', plan: null, ger: alinan('Opsiyonlar'), git: `#/secim/${s.id}/opsiyon` });
  const digerG = alinan('Diğer') + topla(baska, harEUR);
  if (digerG || alim.some((m) => m.bolum === 'Diğer')) satirlar.push({ k: 'diger', ad: 'Liste dışı alım ve ödemeler', plan: null, ger: digerG });
  const plan = topla(satirlar, (x) => x.plan), ger = topla(satirlar, (x) => x.ger);
  const tamam = t.bedel != null && s.para_birimi === 'EUR' && kalemler.length > 0 && fiyatli.length === kalemler.length && iscilikVar;
  return { satirlar, plan, ger, baska, kar: tamam ? t.bedel - Math.max(plan, ger) : null };
}
