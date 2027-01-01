// Barbossa ERP - karşı tarafa imzalatılan yazılar: virman yazısı (parayı müşteriden başkası gönderdiyse) ve iade alındı yazısı (para geri verildiyse).
// Yazıyı karşı taraf verir: bizim başlığımız ve logomuz girmez, üstte onun antetine yer kalır. Bilgiler para hareketinden gelir, elle tutar yazılmaz.
import { V, SIMGE, YOL, virman, tahsilatIadesi, iadeIsareti, iadeAsli, iadeleri, iadeKalan, harEUR, musteri, denemeMi, tTarih, bugun, kayitYaz } from './veri.js';
import { formModal } from './formlar.js';
import { siparisMusterisi } from './musteri.js';
import { esc, sade, dosyaMetni, dosyaVer } from './ortak.js';

const FIRMA = ['Barbossa Mühendislik San. ve Tic. Ltd. Şti.', 'Camikebir Mah. San 15. Sokak No 31-33A, Seferihisar, İzmir']; // sitemizde yazan unvan ve adres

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
const yolAdi = (k) => ({ Banka: 'Banka havalesi', 'Şahsi hesap': 'Banka havalesi, şahsi hesaba' }[k] || YOL[k] || k);

// ------------------------------------------------------------------ yazıdaki adlar: bir kez yazılan tam unvan sonraki yazılarda hazır gelir
const oz = (ad) => sade(ad).replace(/ (bey|hanim)$/, ''), anahtar = (ad) => `unvan:${oz(ad)}`; // "Ali" ile "Ali Bey" aynı kişi
const unvan = (ad) => { try { return JSON.parse(V.ayar[anahtar(ad)]?.deger || '{}').unvan || ad; } catch { return ad; } };
const unvanYaz = async (ad, y) => { if (oz(ad) && y && y !== unvan(ad)) await kayitYaz('unvan:', { _k: anahtar(ad), ad, unvan: y }); };

export function yaziPenceresi(h) {
  if (!h) return;
  const geri = tahsilatIadesi(h), s = V.siparisler.find((x) => x.id === h.siparis_id), kim = geri ? h.karsi_taraf : virman(h)?.ad, mus = siparisMusterisi(h.siparis_id)?.ad || (s ? musteri(s) : ''), kendisi = oz(kim) === oz(mus);
  formModal(geri ? 'İade alındı yazısı' : 'Virman yazısı', [
    { k: 'kim', l: geri ? 'Parayı geri alan, tam adı ya da unvanı' : 'Parayı gönderen, tam unvanı', zorunlu: true },
    ...(kendisi ? [] : [{ k: 'mus', l: 'Müşteri, tam adı ya da unvanı', zorunlu: true }]),
    { k: 'gun', l: 'Yazının tarihi', t: 'tarih', zorunlu: true },
  ], { kim: unvan(kim), mus: unvan(mus), gun: bugun() }, async (y) => {
    const t = new Date(), iki = (n) => String(n).padStart(2, '0'), ad = `${geri ? 'Iade_yazisi' : 'Virman_yazisi'}_${dosyaMetni(kim)}_${bugun()}_${iki(t.getHours())}${iki(t.getMinutes())}.pdf`;
    await dosyaVer(await yaziPdf(geri ? iadeYazisi(h, y.kim, kendisi ? '' : y.mus, s) : virmanYazisi(h, y.kim, y.mus, s), y.kim, y.gun, ad), 'Yazı indi');
    if (denemeMi(s)) return; // örnek siparişten geriye kayıt kalmaz
    await unvanYaz(kim, y.kim); if (!kendisi) await unvanYaz(mus, y.mus);
  }, null, { dugme: 'PDF hazırla', alt: `<p class="soluk" style="margin:3px 0 0">${geri ? 'Parayı geri alan kişi ya da firma imzalar.' : `${esc(kim)} kaşeleyip imzalar.`} Tutar ve günler kayıttan gelir.</p>` });
}

// ------------------------------------------------------------------ metinler
const siparisAdi = (s) => [s?.model, 'tekne siparişi'].filter(Boolean).join(' ');
const karsilik = (e) => (e ? `, ${para(e, 'EUR')} karşılığı` : '');
function virmanYazisi(h, kim, mus, s) {
  const e = harEUR(h), euro = h.doviz === 'EUR', donen = iadeleri(h).length, oran = donen && e ? iadeKalan(h) / e : 1; // bir kısmı geri verildiyse yalnız kalanı virman edilir
  return {
    baslik: 'Virman yazısı',
    ust: 'Aşağıda ayrıntısı yazılı ödeme, adı yazılı müşterinizin tekne siparişi için, onun adına tarafımızca yapılmıştır.',
    satir: [['Ödemeyi yapan', kim], ['Adına ödeme yapılan müşteri', mus], ['Konusu', siparisAdi(s)], ['Ödeme tarihi', tTarih(h.tarih)], [donen ? 'Ödenen tutar' : 'Tutarı', donen ? para(h.tutar, h.doviz) : `${ikisi(h.tutar, h.doviz)}${euro ? '' : karsilik(e)}`],
      ...(donen ? [['Bize iade edilen', para(h.tutar * (1 - oran), h.doviz)], ['Virman edilecek tutar', `${ikisi(h.tutar * oran, h.doviz)}${euro ? '' : karsilik(e * oran)}`]] : []), ['Ödeme şekli', yolAdi(h.kanal)]],
    alt: `${donen ? 'Virman edilecek' : 'Bu'} tutarın cari hesabımızdan müşterinizin cari hesabına virman edilmesini rica ederiz. Virman yapıldığında bu ödeme nedeniyle firmanızdan bir alacağımız kalmayacaktır.`,
  };
}
function iadeYazisi(h, kim, mus, s) {
  const a = iadeIsareti(h), asil = iadeAsli(h), e = harEUR(h), baska = a && h.doviz !== a.doviz, kisim = asil && harEUR(asil) ? e < harEUR(asil) - 0.01 : a && !baska && Number(h.tutar) < a.tutar - 0.005;
  return {
    baslik: 'İade alındı yazısı ve ibraname',
    ust: `Firmanıza daha önce yaptığımız, ayrıntısı aşağıda yazılı ödeme${kisim ? 'nin bir kısmı' : ''} tarafımıza iade edilmiştir.`,
    satir: [['Parayı geri alan', kim], ['Hangi sipariş için ödenmişti', [mus, siparisAdi(s)].filter(Boolean).join(', ')], ...(a ? [['Ödediğimiz gün ve tutar', `${tTarih(a.tarih)}, ${para(a.tutar, a.doviz)}`]] : []), ['İade tarihi', tTarih(h.tarih)],
      ['İade edilen tutar', `${ikisi(h.tutar, h.doviz)}${baska ? karsilik(e) : ''}`], ['İade şekli', yolAdi(h.kanal)]],
    alt: 'İade edilen tutarı eksiksiz teslim aldık. Bu tutarla ilgili olarak firmanızdan hiçbir alacağımız kalmamıştır; firmanızı bu tutar yönünden ibra ederiz.',
  };
}

// ------------------------------------------------------------------ sayfa
async function yaziPdf(v, kim, gun, ad) {
  const { Pdf, A4 } = await import('./pdf.js'), p = new Pdf({ baslik: `${v.baslik}, ${kim}` }), K = 62, EN = A4.en - 2 * K, B = 11.2, R = '#14222E', S = '#536371', C = '#B9C6D0';
  let y = 112; // üstte karşı tarafın anteti ya da kaşesi için yer
  const par = (m, ara = 17) => { for (const s of p.satirlar(m, EN, B)) { p.yaz(K, y, s, B, { r: R }); y += ara; } };
  p.sayfa();
  p.yaz(A4.en / 2, y, v.baslik, 17, { kalin: true, r: R, orta: true }); y += 40;
  p.yaz(A4.en - K, y, tTarih(gun), B, { r: R, sag: true });
  p.yaz(K, y, FIRMA[0], B, { kalin: true, r: R }); y += 15; p.yaz(K, y, FIRMA[1], 10, { r: S }); y += 34;
  par(v.ust); y += 6;
  const SOL = 168;
  for (const [a, b] of v.satir.filter(([, x]) => x)) {
    const l = p.satirlar(b, EN - SOL - 16, B, true), h = Math.max(1, l.length) * 14.5 + 9;
    p.cerceve(K, y, SOL, h, C); p.cerceve(K + SOL, y, EN - SOL, h, C);
    p.yaz(K + 8, y + 15.5, a, 10, { r: S }); l.forEach((s, i) => p.yaz(K + SOL + 8, y + 15.5 + i * 14.5, s, B, { kalin: true, r: R }));
    y += h;
  }
  y += 27; par(v.alt); y += 12; p.yaz(K, y, 'Saygılarımızla,', B, { r: R }); y += 34;
  // İmza yeri: unvan hazır, kalanı elle doldurulur
  const kutuX = K + EN - 190, cizgiSon = kutuX - 22;
  p.cerceve(kutuX, y - 12, 190, 118, C); p.yaz(kutuX + 95, y + 98, 'Kaşe ve imza', 9, { r: S, orta: true });
  const ust = p.satirlar(kim, cizgiSon - K, B, true); ust.forEach((s) => { p.yaz(K, y, s, B, { kalin: true, r: R }); y += 14.5; }); y += 12;
  for (const a of ['Vergi dairesi ve no (şahıssa T.C. no)', 'Yetkilinin adı soyadı', 'Görevi']) { p.yaz(K, y, a, 8.8, { r: S }); p.cizgi(K, y + 19, cizgiSon, y + 19, '#8795A1', 0.6, [1.5, 2.2]); y += 34; }
  const b = p.blob();
  return new File([b], ad, { type: b.type });
}
