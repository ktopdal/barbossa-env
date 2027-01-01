// Barbossa ERP - karşı tarafa imzalatılan yazılar: virman yazısı, iade yazısı (şirket ve şahıs için ayrı), tekne teslim tutanağı.
// Her yazının üç hâli var: dolu (kayıttan), örnek (uydurma adlarla) ve boş (elle doldurulur). Örnek ve boşlar Belgelerim sayfasında durur.
// Virman ve iade yazısını karşı taraf verir: bizim başlığımız ve logomuz girmez, üstte onun antetine yer kalır. Tutarlar kayıttan gelir, elle yazılmaz.
import { V, SIMGE, YOL, virman, tahsilatIadesi, iadeIsareti, iadeAsli, iadeleri, iadeKalan, harEUR, motorKisa, musteri, kisiOzu as oz, kisiKaydi, sirketMi, tTarih, bugun, kayitYaz } from './veri.js';
import { siparisMusterisi } from './musteri.js';
import { opsiyonlar } from './opsiyon.js';
import { secimler } from './kisisel.js';
import { $, $$, esc, dosyaMetni } from './ortak.js';
import { belgePenceresi } from './cikti.js';

const FIRMA = ['Barbossa Mühendislik San. ve Tic. Ltd. Şti.', 'Camikebir Mah. San 15. Sokak No 31-33A, Seferihisar, İzmir']; // sitemizde yazan unvan ve adres
export const YAZI = {
  virman: { ad: 'Virman yazısı', alt: 'Parayı müşteri yerine bir şirket gönderdiyse o şirket imzalar.' },
  sirket: { ad: 'İade yazısı, şirket', alt: 'Parayı şirkete geri verdiysen o şirket imzalar.' },
  sahis: { ad: 'İade yazısı, şahıs', alt: 'Parayı eş, çocuk ya da arkadaş gönderdiyse ona geri verirsin, o imzalar. Müşteri aynı parayı kendi hesabından gönderir.' },
  teslim: { ad: 'Tekne teslim tutanağı', alt: 'Müşteri tekneyi eksiksiz teslim aldığını imzalar.' },
};

// ------------------------------------------------------------------ tutarın yazıyla okunuşu
const BIR = ['', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'], ON = ['', 'on', 'yirmi', 'otuz', 'kırk', 'elli', 'altmış', 'yetmiş', 'seksen', 'doksan'], BASAMAK = ['', 'bin', 'milyon', 'milyar'];
const PARA = { EUR: ['euro', 'sent'], TRY: ['Türk lirası', 'kuruş'], USD: ['ABD doları', 'sent'] };
const ucHane = (n) => [n >= 200 ? BIR[Math.floor(n / 100)] : '', n >= 100 ? 'yüz' : '', ON[Math.floor(n / 10) % 10], BIR[n % 10]].filter(Boolean).join(' ');
export function sayiYaziyla(n) {
  const l = [];
  for (let i = 0; n > 0; i++, n = Math.floor(n / 1000)) { const u = n % 1000; if (u) l.unshift(i === 1 && u === 1 ? 'bin' : `${ucHane(u)} ${BASAMAK[i]}`.trim()); }
  return l.join(' ') || 'sıfır';
}
export const paraYaziyla = (tutar, d) => { const k = Math.round(tutar * 100), [a, b] = PARA[d]; return [k >= 100 ? `${sayiYaziyla(Math.floor(k / 100))} ${a}` : '', k % 100 ? `${sayiYaziyla(k % 100)} ${b}` : ''].filter(Boolean).join(' '); };
const para = (n, d) => `${Number(n).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${SIMGE[d]}`, ikisi = (n, d) => `${para(n, d)} (${paraYaziyla(n, d)})`;
const karsilik = (e) => (e ? `, ${para(e, 'EUR')} karşılığı` : '');
const yolAdi = (k) => ({ Banka: 'Banka havalesi', 'Şahsi hesap': 'Banka havalesi, şahsi hesaba' }[k] || YOL[k] || k);

// ------------------------------------------------------------------ yazıdaki adlar: bir kez yazılan tam unvan ve şirket mi şahıs mı olduğu sonraki yazılarda hazır gelir
const unvan = (ad) => kisiKaydi(ad).unvan || ad;
// verildi: yazı bu adla çıktı, bir daha sorulmaz; verilmediyse yalnız değişen saklanır
async function kisiYaz(ad, y, verildi) {
  const r = kisiKaydi(ad), simdi = { unvan: unvan(ad), tur: sirketMi(ad) ? 'sirket' : 'sahis' };
  if (oz(ad) && ((verildi && !r.unvan) || Object.keys(y).some((k) => y[k] !== simdi[k]))) await kayitYaz('unvan:', { ...r, ...y, _k: `unvan:${oz(ad)}`, ad });
}
// Paranın iadesini kim imzalıyor: yazıda seçilen; seçilmediyse gönderene şahıs denmişse şahıs; yoksa adından anlaşılır
const iadeTuru = (h) => kisiKaydi(h.karsi_taraf).tur || (virman(iadeAsli(h) || {})?.sahis || !sirketMi(h.karsi_taraf) ? 'sahis' : 'sirket');

// ------------------------------------------------------------------ metinler. Her yazı: { baslik, gun, ust, satir: [[etiket, değer ya da işaretlenecek kutular]], alt: […], kim, imza }
const siparisAdi = (s) => [s?.model, 'tekne siparişi'].filter(Boolean).join(' ');
const SIRKET_IMZA = [['Vergi dairesi ve no', 'Yetkilinin adı soyadı', 'Görevi'], 'Kaşe ve imza'], SAHIS_IMZA = [['T.C. kimlik no', 'Telefon', 'Adres'], 'İmza'];
const METIN = {
  virman: { baslik: 'Virman yazısı', ust: 'Aşağıda ayrıntısı yazılı ödeme, adı yazılı müşterinizin tekne siparişi için, onun adına tarafımızca yapılmıştır.', imza: SIRKET_IMZA,
    alt: (bas) => [`${bas} tutarın cari hesabımızdan müşterinizin cari hesabına virman edilmesini rica ederiz. Virman yapıldığında bu ödeme nedeniyle firmanızdan bir alacağımız kalmayacaktır.`] },
  sirket: { baslik: 'İade alındı yazısı ve ibraname', ust: (kisim) => `Firmanıza daha önce yaptığımız, ayrıntısı aşağıda yazılı ödeme${kisim ? 'nin bir kısmı' : ''} tarafımıza iade edilmiştir.`, imza: SIRKET_IMZA,
    alt: ['İade edilen tutarı eksiksiz teslim aldık. Bu tutarla ilgili olarak firmanızdan hiçbir alacağımız kalmamıştır; firmanızı bu tutar yönünden ibra ederiz.'] },
  sahis: { baslik: 'İade teslim alma yazısı ve ibraname', ust: (kisim) => `Firmanıza daha önce gönderdiğim, ayrıntısı aşağıda yazılı para${kisim ? 'nın bir kısmı' : ''} bana iade edildi.`, imza: SAHIS_IMZA,
    alt: (nasil) => [`${{ Banka: 'Bu tutar banka hesabıma geldi, eksiksiz teslim aldım.', 'Şahsi hesap': 'Bu tutar banka hesabıma geldi, eksiksiz teslim aldım.', Nakit: 'Bu tutarı elden, nakit olarak eksiksiz teslim aldım.' }[nasil] || 'Bu tutarı eksiksiz teslim aldım.'} Bu parayla ilgili olarak firmanızdan hiçbir alacağım kalmadı; firmanızı bu tutar yönünden ibra ederim.`] },
};
function virmanYazisi(h, kim, mus, s) {
  const e = harEUR(h), euro = h.doviz === 'EUR', donen = iadeleri(h).length, oran = donen && e ? iadeKalan(h) / e : 1; // bir kısmı geri verildiyse yalnız kalanı virman edilir
  return { ...METIN.virman, kim,
    satir: [['Ödemeyi yapan', kim], ['Adına ödeme yapılan müşteri', mus], ['Konusu', siparisAdi(s)], ['Ödeme tarihi', tTarih(h.tarih)], [donen ? 'Ödenen tutar' : 'Tutarı', donen ? para(h.tutar, h.doviz) : `${ikisi(h.tutar, h.doviz)}${euro ? '' : karsilik(e)}`],
      ...(donen ? [['Bize iade edilen', para(h.tutar * (1 - oran), h.doviz)], ['Virman edilecek tutar', `${ikisi(h.tutar * oran, h.doviz)}${euro ? '' : karsilik(e * oran)}`]] : []), ['Ödeme şekli', yolAdi(h.kanal)]],
    alt: METIN.virman.alt(donen ? 'Virman edilecek' : 'Bu') };
}
function iadeYazisi(tur, h, kim, mus, s) {
  const a = iadeIsareti(h), asil = iadeAsli(h), e = harEUR(h), baska = a && h.doviz !== a.doviz, kisim = asil && harEUR(asil) ? e < harEUR(asil) - 0.01 : a && !baska && Number(h.tutar) < a.tutar - 0.005, sahis = tur === 'sahis', M = METIN[tur];
  return { ...M, kim, ust: M.ust(kisim),
    satir: [[sahis ? 'Parayı gönderen ve geri alan' : 'Parayı geri alan', kim], [sahis ? 'Hangi sipariş için' : 'Hangi sipariş için ödenmişti', [mus, siparisAdi(s)].filter(Boolean).join(', ')], ...(a ? [[sahis ? 'Gönderdiğim gün ve tutar' : 'Ödediğimiz gün ve tutar', `${tTarih(a.tarih)}, ${para(a.tutar, a.doviz)}`]] : []), ['İade tarihi', tTarih(h.tarih)],
      ['İade edilen tutar', `${ikisi(h.tutar, h.doviz)}${baska ? karsilik(e) : ''}`], ['İade şekli', yolAdi(h.kanal)]],
    alt: sahis ? M.alt(h.kanal) : M.alt };
}
// Boş hâller: elle doldurulacak satırlar, seçilecek yerler kutulu
const BOS = {
  virman: () => ({ ...METIN.virman, satir: [['Ödemeyi yapan', ''], ['Adına ödeme yapılan müşteri', ''], ['Konusu', ''], ['Ödeme tarihi', ''], ['Tutarı, yazıyla', ''], ['Ödeme şekli', { sec: ['Banka havalesi', 'Talimat ile', 'Elden', 'Çek'] }]], alt: METIN.virman.alt('Bu') }),
  sirket: () => ({ ...METIN.sirket, ust: METIN.sirket.ust(), satir: [['Parayı geri alan', ''], ['Hangi sipariş için ödenmişti', ''], ['Ödediğimiz gün ve tutar', ''], ['İade tarihi', ''], ['İade edilen tutar, yazıyla', ''], ['İade şekli', { sec: ['Banka havalesi', 'Elden, nakit'] }]] }),
  sahis: () => ({ ...METIN.sahis, ust: METIN.sahis.ust(), satir: [['Parayı gönderen ve geri alan', ''], ['Hangi sipariş için', ''], ['Gönderdiğim gün ve tutar', ''], ['İade tarihi', ''], ['İade edilen tutar, yazıyla', ''], ['İade şekli', { sec: ['Banka havalesi', 'Elden, nakit'] }]], alt: METIN.sahis.alt() }),
};

// ------------------------------------------------------------------ çizim: virman ve iade
const A = { en: 595.28, boy: 841.89 }, R = '#14222E', S = '#536371', C = '#B9C6D0', NOKTA = '#8795A1', LAC = '#0E2A3C', ALTIN = '#8A6420';
const noktali = (p, x1, y, x2) => p.cizgi(x1, y, x2, y, NOKTA, 0.6, [1.5, 2.2]);
const ornekYaz = (p, x, y) => p.yaz(x, y, 'ÖRNEK', 9.5, { kalin: true, r: ALTIN, aralik: 1.2 });
function yaziCiz(p, v) {
  const K = 62, EN = A.en - 2 * K, B = 11.2, SOL = 172;
  let y = 112; // üstte karşı tarafın anteti ya da kaşesi için yer
  const par = (m, ara = 17) => { for (const s of p.satirlar(m, EN, B)) { p.yaz(K, y, s, B, { r: R }); y += ara; } };
  p.sayfa();
  if (v.ornek) ornekYaz(p, K, 50);
  p.yaz(A.en / 2, y, v.baslik, 17, { kalin: true, r: R, orta: true }); y += 40;
  if (v.gun) p.yaz(A.en - K, y, tTarih(v.gun), B, { r: R, sag: true }); else { p.yaz(A.en - K - 92, y, 'Tarih', 10, { r: S, sag: true }); noktali(p, A.en - K - 86, y + 2, A.en - K); }
  p.yaz(K, y, FIRMA[0], B, { kalin: true, r: R }); y += 15; p.yaz(K, y, FIRMA[1], 10, { r: S }); y += 34;
  par(v.ust); y += 6;
  for (const [a, b] of v.satir.filter(([, x]) => v.bos || x)) {
    const l = typeof b === 'string' ? p.satirlar(b, EN - SOL - 16, B, true) : [], h = v.bos ? 27 : Math.max(1, l.length) * 14.5 + 9, o = v.bos ? 17.5 : 15.5;
    p.cerceve(K, y, SOL, h, C); p.cerceve(K + SOL, y, EN - SOL, h, C);
    p.yaz(K + 8, y + o, a, p.sigan(a, 10, SOL - 14), { r: S }); l.forEach((s, i) => p.yaz(K + SOL + 8, y + o + i * 14.5, s, B, { kalin: true, r: R }));
    if (b?.sec) { let x = K + SOL + 8; for (const k of b.sec) { p.cerceve(x, y + 9, 9, 9, S, 0.8); p.yaz(x + 13, y + o - 0.5, k, 10, { r: R }); x += 13 + p.en(k, 10) + 13; } }
    y += h;
  }
  y += 27; for (const m of v.alt) { par(m); y += 4; } y += 8; p.yaz(K, y, v.imza === SAHIS_IMZA ? 'Saygılarımla,' : 'Saygılarımızla,', B, { r: R }); y += 34;
  // İmza yeri: ad hazır, kalanı elle doldurulur
  const kutuX = K + EN - 190, cizgiSon = kutuX - 22, [satirlar, kutu] = v.imza, bosluk = v.bos ? 36 : 34;
  p.cerceve(kutuX, y - 12, 190, 118, C); p.yaz(kutuX + 95, y + 98, kutu, 9, { r: S, orta: true });
  if (v.kim) { p.satirlar(v.kim, cizgiSon - K, B, true).forEach((s) => { p.yaz(K, y, s, B, { kalin: true, r: R }); y += 14.5; }); y += 12; }
  for (const a of [...(v.kim ? [] : [v.imza === SAHIS_IMZA ? 'Adı soyadı' : 'Unvanı']), ...satirlar]) { p.yaz(K, y, a, 8.8, { r: S }); noktali(p, K, y + 19, cizgiSon); y += bosluk; }
}

// ------------------------------------------------------------------ çizim: tekne teslim tutanağı (bizim belgemiz, logolu)
const BELGELER = ['Fatura', 'AB uygunluk beyanı (CE)', 'Tekne kullanım kılavuzu', 'Motor kullanım kılavuzu', 'Tekne garanti belgesi', 'Motor garanti belgesi'], TAKIM = ['Kontak ve kapı anahtarları', 'Uzaktan kumandalar', 'Çapa, zincir ve halatlar', 'Usturmaçalar', 'Can yelekleri', 'Yangın tüpleri', 'Sahil besleme kablosu', 'Telsiz', ''];
const TESLIM_METNI = ['Yukarıda bilgileri yazılı tekneyi ve motorunu, işaretlenen belge, donanım ve opsiyonlarla birlikte, sözleşmeye uygun, çalışır durumda ve eksiksiz teslim aldım. Tekneyi denizde birlikte denedik; kullanımı ve bakımı bana anlatıldı. Gözle görülen bir eksik ya da hasar yoktur; varsa aşağıya yazılmıştır.',
  'Garanti süresi teslim gününde başlar, garanti haklarım saklıdır. Teslimden sonra teknenin kullanımı, bağlanması ve sigortası bana aittir. Bu tutanak iki nüsha hazırlanmıştır; biri alıcıda, biri firmada kalır.'];
function teslimCiz(p, v) {
  const K = 42, EN = A.en - 2 * K, yarim = EN / 2;
  let y = 106;
  p.sayfa();
  if (v.ornek) ornekYaz(p, K, 31);
  if (p.resimler.logo) p.resimCiz('logo', A.en - K - 36, 27, 36, 63.6);
  p.yaz(K, 56, 'Tekne teslim tutanağı', 20, { kalin: true, r: LAC }); p.yaz(K, 74, FIRMA[0], 10.5, { kalin: true, r: R }); p.yaz(K, 87.5, FIRMA[1], 9.5, { r: S });
  const alanlar = [['Teslim alan, adı soyadı ya da unvanı', v.alici], ['T.C. kimlik no ya da vergi no', ''], ['Tekne modeli', v.model], ['Tekne tanıtım no (CIN)', v.tekneNo], ['Motor', v.motor], ['Motor seri no', v.motorNo], ['Gövde rengi', v.renk], ['Motor çalışma saati', v.saat], ['Teslim günü ve saati', v.gun ? tTarih(v.gun) : ''], ['Teslim yeri', v.yer]];
  alanlar.forEach(([a, b], i) => {
    const x = K + (i % 2) * yarim, Y = y + Math.floor(i / 2) * 31;
    p.cerceve(x, Y, yarim, 31, C); p.yaz(x + 7, Y + 10.5, a, 7.8, { r: S }); if (b) p.yaz(x + 7, Y + 24.5, b, p.sigan(b, 11, yarim - 14, true), { kalin: true, r: R });
  });
  y += Math.ceil(alanlar.length / 2) * 31 + 21;
  const baslik = (m, not) => { p.yaz(K, y, m, 11, { kalin: true, r: LAC }); if (not) p.yaz(K + p.en(m, 11, true) + 8, y, not, 8.8, { r: S }); y += 7; };
  const kutular = (l, sutun, boy, yazi) => {
    const w = EN / sutun, n = Math.ceil(l.length / sutun);
    l.forEach((m, i) => { const x = K + Math.floor(i / n) * w, Y = y + (i % n) * boy; p.cerceve(x, Y + boy / 2 - 4.5, 9, 9, S, 0.8); if (m) p.yaz(x + 14, Y + boy / 2 + yazi * 0.34, m, p.sigan(m, yazi, w - 20), { r: R }); else noktali(p, x + 14, Y + boy / 2 + 4, x + w - 12); });
    y += n * boy;
  };
  baslik('Birlikte teslim edilenler', 'Teslim edileni işaretleyin.'); kutular([...BELGELER, ...TAKIM], 3, 16, 9.6); y += 17;
  const ops = v.bos ? Array(6).fill('') : v.ops;
  if (ops.length) { const cok = ops.length > 12; baslik('Opsiyonlar'); kutular(ops, cok ? 3 : 2, v.bos ? 20 : 15.5, cok ? 8.8 : 9.6); y += 17; }
  y += 4; for (const m of TESLIM_METNI) { for (const s of p.satirlar(m, EN, 10.4)) { p.yaz(K, y, s, 10.4, { r: R }); y += 14.2; } y += 5; }
  y += 8; baslik('Eksik ya da not', 'Yoksa "Yok" yazın.'); for (let i = 0; i < 2; i++) { y += 19; noktali(p, K, y, A.en - K); } y += 17;
  const w = (EN - 16) / 2, h = Math.min(122, A.boy - 34 - y);
  [['Teslim eden', FIRMA[0], 'Kaşe ve imza'], ['Teslim alan', v.alici, 'İmza']].forEach(([a, b, c], i) => {
    const x = K + i * (w + 16);
    p.cerceve(x, y, w, h, C); p.yaz(x + 9, y + 15, a, 9, { r: S }); if (b) p.yaz(x + 9, y + 30, b, p.sigan(b, 10.4, w - 18, true), { kalin: true, r: R });
    p.yaz(x + 9, y + 47, 'Adı soyadı', 8.8, { r: S }); noktali(p, x + 58, y + 49, x + w - 9); p.yaz(x + w / 2, y + h - 7, c, 8.8, { r: S, orta: true });
  });
}

// ------------------------------------------------------------------ belgeler (cikti.js'in bildiği biçimde)
const dosyaAdi = { virman: 'Virman_yazisi', sirket: 'Iade_yazisi', sahis: 'Iade_yazisi', teslim: 'Tekne_teslim_tutanagi' };
const belge = (tur, v, ek = '') => ({ ad: YAZI[tur].ad, baslik: [tur === 'teslim' ? YAZI.teslim.ad : METIN[tur].baslik, ek].filter(Boolean).join(', '), dosya: [dosyaAdi[tur], (v.ornek || v.bos) && METIN[tur] && tur !== 'virman' && tur, dosyaMetni(ek)].filter(Boolean).join('_'), logo: tur === 'teslim', ciz: (p) => (tur === 'teslim' ? teslimCiz : yaziCiz)(p, v) });
// Örnek: uydurma adlar ve tutar. Boş: yazdırılıp elle doldurulur
const ORNEK_H = { yon: 'giris', siparis_id: -1, tarih: '2026-12-01', tutar: 20000, doviz: 'EUR', kanal: 'Banka' }, ORNEK_S = { model: 'Sky 11' };
const ORNEK_IADE = { yon: 'cikis', kategori: 'Tahsilat iadesi', siparis_id: -1, tarih: '2026-12-04', tutar: 20000, doviz: 'EUR', kanal: 'Banka', notlar: '[iade:2026-12-01:20000:EUR:ornek]' };
export function hazirBelge(tur, bos) {
  const ek = bos ? 'boş' : 'örnek';
  if (bos) return belge(tur, tur === 'teslim' ? { bos, ops: [] } : { ...BOS[tur](), bos }, ek);
  const v = tur === 'virman' ? virmanYazisi(ORNEK_H, 'Örnek Metal San. ve Tic. Ltd. Şti.', 'Örnek Bey', ORNEK_S)
    : tur === 'teslim' ? { alici: 'Örnek Bey', model: 'Sky 11', tekneNo: 'TR-ABC12345D727', motor: 'Nanni 265 hp', motorNo: 'N4-270-00123', renk: 'RAL 9016, trafik beyazı', saat: '6', gun: '2027-05-01', yer: 'Seferihisar', ops: ['Klimalı enerji paketi', 'Mevsimlik branda', 'Zehirli boya', 'Power LED projektörler', 'Sualtı LED aydınlatma', 'Hidrolik hareketli kıç platform'] }
      : iadeYazisi(tur, ORNEK_IADE, tur === 'sahis' ? 'Ayşe Örnek' : 'Örnek Metal San. ve Tic. Ltd. Şti.', 'Örnek Bey', ORNEK_S);
  return belge(tur, { ...v, gun: v.gun || (tur === 'virman' ? ORNEK_H : ORNEK_IADE).tarih, ornek: true }, ek);
}

// ------------------------------------------------------------------ ödemenin yazısı: kayıttaki para, kişinin tam adı ya da unvanı
const taraflar = (h) => { const s = V.siparisler.find((x) => x.id === h.siparis_id), kim = tahsilatIadesi(h) ? h.karsi_taraf : virman(h)?.ad || '', mus = siparisMusterisi(h.siparis_id)?.ad || (s ? musteri(s) : ''); return { s, kim, mus, kendisi: oz(kim) === oz(mus) }; };
const turu = (h) => (tahsilatIadesi(h) ? iadeTuru(h) : 'virman');
function odemeBelgesi(h, y) {
  const { s, kendisi } = taraflar(h);
  return belge(y.tur, { ...(y.tur === 'virman' ? virmanYazisi(h, y.kim, y.mus, s) : iadeYazisi(y.tur, h, y.kim, kendisi ? '' : y.mus, s)), gun: y.gun }, taraflar(h).kim);
}
// Tam adlar daha önce yazıldıysa belge hemen verilir; yazılmadıysa pencere açılır (null)
export function yaziBelgesi(h) {
  const { kim, mus, kendisi } = taraflar(h);
  if (!kisiKaydi(kim).unvan || (!kendisi && !kisiKaydi(mus).unvan)) { yaziPenceresi(h); return null; }
  return odemeBelgesi(h, { tur: turu(h), kim: unvan(kim), mus: unvan(mus), gun: bugun() });
}
const alan = (k, l, v, tip = 'text', ipucu = '') => `<label for="y-${k}">${l}</label><input id="y-${k}" type="${tip}" value="${esc(v)}" autocomplete="off">${ipucu ? `<div class="soluk">${ipucu}</div>` : ''}`;
export function yaziPenceresi(h) {
  if (!h) return;
  const { kim, mus, kendisi } = taraflar(h), geri = tahsilatIadesi(h), y = { tur: turu(h), kim: unvan(kim), mus: unvan(mus), gun: bugun() }, yaz = async (verildi) => { await kisiYaz(kim, { unvan: y.kim, tur: geri ? y.tur : 'sirket' }, verildi); if (!kendisi) await kisiYaz(mus, { unvan: y.mus }, verildi); };
  const ad = () => (geri ? 'İade yazısı' : 'Virman yazısı'), kimEtiketi = () => (y.tur === 'sahis' ? 'Parayı geri alan, adı soyadı' : geri ? 'Parayı geri alan, tam unvanı' : 'Parayı gönderen, tam unvanı');
  belgePenceresi(ad(), () => odemeBelgesi(h, y), {
    alanlar: `${geri ? `<label>İmzalayan</label><span class="uc" role="group" aria-label="İmzalayan">${[['sahis', 'Şahıs'], ['sirket', 'Şirket']].map(([k, a]) => `<button type="button" data-tur="${k}">${a}</button>`).join('')}</span>` : ''}${alan('kim', kimEtiketi(), y.kim)}${kendisi ? '' : alan('mus', 'Müşteri, tam adı ya da unvanı', y.mus)}${alan('gun', 'Yazının tarihi', y.gun, 'date')}<p class="soluk">Tutar ve günler kayıttan gelir. Adlar saklanır, bir daha yazmazsın.</p>`,
    bagla(m, ciz) {
      const isaretle = () => { $$('[data-tur]', m).forEach((b) => b.setAttribute('aria-pressed', b.dataset.tur === y.tur)); $('label[for="y-kim"]', m).textContent = kimEtiketi(); };
      $$('[data-tur]', m).forEach((b) => (b.onclick = () => { y.tur = b.dataset.tur; isaretle(); ciz(); }));
      $$('input', m).forEach((i) => (i.oninput = () => { const k = i.id.slice(2); y[k] = i.value.trim() || (k === 'gun' ? '' : k === 'kim' ? kim : mus); ciz(); }));
      isaretle();
    }, verildi: () => yaz(true), kapandi: () => yaz(false) });
}

// ------------------------------------------------------------------ tekne teslim tutanağı: model, motor, renk ve opsiyonlar siparişten; numaralar elle
const teslimKaydi = (id) => { try { return JSON.parse(V.ayar[`teslim:${id}`]?.deger || 'null') || {}; } catch { return {}; } };
const teslimBelgesi = (s, mus, y) => { const g = secimler(s).find((x) => x.k === 'govde'); return belge('teslim', { ...y, alici: y.alici, model: s.model, motor: motorKisa(s), renk: g?.c?.ad ? [g.c.kod, g.c.ad].filter(Boolean).join(', ') : '', ops: opsiyonlar(s).map((o) => o.ad) }, mus); };
export function teslimPenceresi(s) {
  const mus = siparisMusterisi(s.id)?.ad || musteri(s), r = teslimKaydi(s.id), y = { alici: unvan(mus), gun: r.gun ?? s.teslim_hedefi ?? '', yer: r.yer ?? '', tekneNo: r.tekneNo || '', motorNo: r.motorNo || '', saat: r.saat || '' };
  const yaz = async () => { await kisiYaz(mus, { unvan: y.alici }); const { alici, ...k } = y; if (Object.keys(k).some((a) => k[a] !== (r[a] ?? (a === 'gun' ? s.teslim_hedefi ?? '' : '')))) { Object.assign(r, k); await kayitYaz('teslim:', { ...k, _k: `teslim:${s.id}` }); } };
  belgePenceresi(YAZI.teslim.ad, () => teslimBelgesi(s, mus, y), {
    alanlar: `${alan('alici', 'Müşterinin tam adı ya da unvanı', y.alici)}<div class="ikili-alan"><div>${alan('gun', 'Teslim günü', y.gun, 'date')}</div><div>${alan('yer', 'Teslim yeri', y.yer)}</div></div>${alan('tekneNo', 'Tekne tanıtım no (CIN)', y.tekneNo)}<div class="ikili-alan"><div>${alan('motorNo', 'Motor seri no', y.motorNo)}</div><div>${alan('saat', 'Motor saati', y.saat)}</div></div><p class="soluk">Boş bıraktıkların kâğıtta elle doldurulur. Model, motor, renk ve opsiyonlar siparişten gelir.</p>`,
    bagla(m, ciz) { $$('input', m).forEach((i) => (i.oninput = () => { const k = i.id.slice(2); y[k] = i.value.trim() || (k === 'alici' ? mus : ''); ciz(); })); }, verildi: yaz, kapandi: yaz });
}
