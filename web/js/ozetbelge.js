// Barbossa ERP - müşteri özetinin sayfaları. Yalnız çizer: ne yazacağını veriden (v) alır, veritabanına bakmaz.
// Aynı işlev PDF'i de (pdf.js) ekrandaki önizlemeyi de (tuval.js) çizer. Yapım ve hesap hep tek sayfadır: satır boyu, fotoğraf boyu ve aralıklar sayfayı dolduracak ölçüye gelir.
// Kişiselleştirme (v.kisi) ve opsiyonlar (v.ops) girildiyse arkasında birer sayfaları olur.
import { A4, kutuYolu } from './pdf.js';
import { sema, SIRA, LOGO } from './tekneciz.js';
import { AYLAR, dv, tTarih } from './veri.js';
import { ekSi } from './ortak.js';
import { GORUNUM } from './gorsel.js';

const LAC = '#0E2340', ALTIN = '#C9A46A', ALTIN_YAZI = '#866428', ACIK_ALTIN = '#E9D3A8', KUM = '#F6F1E8', CIZ = '#DED5C6', YAZI = '#14243A', SOLUK = '#5A6776', UYARI = '#A03A17', BEYAZ = '#FFFFFF';
const K = 34, EN = A4.en - 2 * K, ALT = 25;
const gun = (iso) => `${Number(iso.slice(8))} ${AYLAR[Number(iso.slice(5, 7)) - 1]}`, gunYil = (iso) => `${gun(iso)} ${iso.slice(0, 4)}`;
const mektupGunu = (iso) => `${AYLAR[Number(iso.slice(5, 7)) - 1]} ${Number(iso.slice(8))}, ${iso.slice(0, 4)}`; // başlıktaki yazılış: Aralık 30, 2026
const farkGun = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const surer = (x) => Number(x.h) > 0 && Number(x.h) < 1;
const adim = (l) => l.filter((x) => Number(x.h) >= 1).length;
// Müşterinin renkleriyle çizim: gövde kendi renginde, üst bina ve güverte seçilen renkte, içeride kalan parçalar beyaz jelkot
const IC = '#F1F2F0', USTTE = ['Üst bina', 'Üst güverte', 'Muhtelif kapaklar'];
const parcaRengi = (v, ad) => (!v.renk ? null : esit(ad, 'Alt gövde') ? v.renk.g : USTTE.some((x) => esit(x, ad)) ? v.renk.u : IC);
const kanal = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), parlaklik = (h) => { const [r, g, b] = kanal(h); return (r * 0.3 + g * 0.59 + b * 0.11) / 255; };
const karis = (a, b, k) => '#' + kanal(a).map((x, i) => Math.round(x + (kanal(b)[i] - x) * k).toString(16).padStart(2, '0')).join('');

export function belgeCiz(p, v) {
  const sayfaSayisi = 1 + !!v.kisi + !!v.ops;
  const yaz = (x, y, m, b, o) => p.yaz(x, y, m, b, { r: YAZI, ...o }), para = (n) => dv(n, v.para);
  const bitti = adim(v.parcalar) + adim(v.asamalar), toplam = v.parcalar.length + v.asamalar.length;
  const baslik = (x, y, en, ad, sag = '', r = SOLUK) => {
    yaz(x, y + 11, ad, 12.2, { yazi: 'baslik', r: LAC });
    const f = sag && p.sigan(sag, 8, en - p.en(ad, 12.2, 'baslik') - 14, false, 1);
    if (f >= 6.8) yaz(x + en, y + 10.6, sag, f, { r, sag: true });
    p.cizgi(x, y + 16.5, x + en, y + 16.5, LAC, 0.7);
  };

  // ---------------------------------------------------------------- kapak: yer kalırsa 118 puntodan 156'ya kadar yükselir
  const kapak = (H) => {
    const e = (H - 118) / 2;
    p.dolgu(0, 0, A4.en, H, LAC);
    if (p.resimler.kapak) p.resimCiz('kapak', 0, 0, A4.en, H);
    else { const s = sema(v.model), k = 250 / (s.en[1] - s.en[0]), x = A4.en - 290 - s.en[0] * k, a = s.katman['Alt gövde'], u = s.katman['Üst bina'], g = s.katman['Üst güverte'], y = 100 + e - a.alt * k; for (const l of [a, g, u]) p.yol(l.yol, { x, y, k, dolgu: '#1B3658', cizgi: '#35557F', kalinlik: 0.6 }); }
    p.dolgu(0, H, A4.en, 2, ALTIN);
    const L = 84 + e * 0.7, x = K + L * 0.566 + 17, w = 208 - e * 0.4;
    p.yol(LOGO, { x: K, y: (H - L) / 2, k: L / 1000, dolgu: BEYAZ, tek: true });
    yaz(x, 46 + e, v.model, p.sigan(v.model, 29, w, 'baslik'), { yazi: 'baslik', r: BEYAZ });
    // Uzun ad iki satıra bölünür
    const iki = p.en(v.ad, 13.5, true) > w && p.satirlar(v.ad, w, 10.4, true), adlar = iki ? iki.slice(0, 2) : [v.ad];
    adlar.forEach((m, i) => yaz(x, (iki ? 60 : 65) + e + i * 12, iki && i && iki.length > 2 ? m.replace(/\s*\S*$/, '…') : m, iki ? 10.4 : 13.5, { kalin: true, r: BEYAZ }));
    if (v.motor) yaz(x, (iki ? 84 : 79) + e, v.motor, p.sigan(v.motor, 9, w), { r: '#C3CEDA' });
    // Kaçıncı olduğu yazılmaz
    const ad = 'Bilgilendirme', y = (iki ? 102 : 100) + e;
    yaz(x, y, ad, 9.4, { kalin: true, r: ACIK_ALTIN }); yaz(x + p.en(`${ad} `, 9.4, true), y, `- ${mektupGunu(v.gun)}`, 9.4, { r: ACIK_ALTIN });
  };

  // ---------------------------------------------------------------- sayılar
  const kutular = [], acik = v.plan.filter((x) => x.kalan > 0);
  kutular.push(v.teslim ? ['Teslim', gun(v.teslim), `${v.teslim.slice(0, 4)}, ${farkGun(v.gun, v.teslim) > 0 ? `${farkGun(v.gun, v.teslim)} gün kaldı` : 'günü geldi'}`] : ['Teslim', 'Belirlenecek', 'gün henüz kesinleşmedi']);
  if (toplam) kutular.push(['Yapım', `${bitti} / ${toplam}`, bitti === toplam ? 'bütün adımlar bitti' : `adım bitti, ${toplam - bitti} kaldı`, false, bitti / toplam]);
  if (v.bedel != null) kutular.push(['Sözleşme bedeli', para(v.bedel), '']);
  if (v.odenen != null) kutular.push(['Ödenen', para(v.odenen), v.bedel ? (v.odenen > 0 ? `sözleşmenin %${ekSi(Math.round(v.odenen / v.bedel * 100))}` : 'henüz ödeme yok') : '', false, v.bedel ? v.odenen / v.bedel : null]);
  if (v.kalan != null) kutular.push(['Kalan', para(v.kalan), v.gecen ? `${para(v.gecen)} günü geçti` : !(v.kalan > 0) ? 'ödeme kalmadı' : acik.length > 1 ? `${acik.length} taksitte` : '', true]);
  const sira = v.plan.find((x) => x.kalan > 0 && x.gun && x.gun >= v.gun);
  if (sira) kutular.push(['Sıradaki ödeme', para(sira.kalan), gunYil(sira.gun)]);
  const sayilar = { b: () => 49, ciz: (y) => {
    const ara = 6, w = (EN - ara * (kutular.length - 1)) / kutular.length;
    kutular.forEach(([ad, deger, alt, koyu, oran], i) => {
      const x = K + i * (w + ara), ic = w - 16;
      p.kutu(x, y, w, 49, { dolgu: koyu ? LAC : KUM, yaricap: 4 });
      yaz(x + 8, y + 12.5, ad, 7.8, { r: koyu ? '#C3CEDA' : SOLUK });
      yaz(x + 8, y + 27.5, deger, p.sigan(deger, 14.5, ic, true), { kalin: true, r: koyu ? BEYAZ : LAC });
      if (alt) yaz(x + 8, y + 38.3, alt, p.sigan(alt, 7.6, ic), { r: koyu ? ACIK_ALTIN : SOLUK });
      if (oran != null) { p.kutu(x + 8, y + 42.4, ic, 2.6, { dolgu: '#DDD2BF', yaricap: 1.3 }); if (oran > 0) p.kutu(x + 8, y + 42.4, Math.max(2.6, ic * Math.min(1, oran)), 2.6, { dolgu: ALTIN, yaricap: 1.3 }); }
    });
  } };

  // ---------------------------------------------------------------- takvim: ödemeler, bugün ve teslim aynı çizgide; yazılar çakışmasın diye noktalar gerekirse aralanır
  const sonrakiler = v.plan.filter((x) => x.gun && x.kalan > 0), nokta = [
    ...v.dokum.filter((d) => d.iso && d.odenen && farkGun(d.iso, v.gun) <= 62).slice(-3).map((d) => ({ g: d.iso, m: para(d.odenen), tur: 'odendi' })),
    ...(sonrakiler.length > 7 ? [...sonrakiler.slice(0, 6), sonrakiler[sonrakiler.length - 1]] : sonrakiler).map((x) => ({ g: x.gun, m: para(x.kalan), tur: x.gun < v.gun ? 'gecti' : 'bekliyor' }))];
  if (nokta.length && !nokta.some((n) => n.g === v.gun)) nokta.push({ g: v.gun, m: 'Bugün', tur: 'bugun' });
  if (v.teslim && v.teslim >= v.gun) nokta.push({ g: v.teslim, m: 'Teslim', tur: 'teslim' });
  nokta.sort((a, b) => a.g.localeCompare(b.g) || (a.tur === 'teslim') - (b.tur === 'teslim'));
  const takvim = nokta.length < 2 ? null : { b: () => 42, ciz: (y) => {
    const Y = y + 22, n = nokta.length, pay = nokta.map((q) => { const w = Math.max(p.en(q.m, 8.2, true), p.en(gun(q.g), 7.4)) / 2 + 3.5; return q.tur === 'teslim' ? [w, 18 + p.en('Teslim', 8.2, true)] : [w, w]; });
    const sol = K + pay[0][0] - 3.5, sag = K + EN - pay[n - 1][1], sure = Math.max(1, farkGun(nokta[0].g, nokta[n - 1].g)), X = nokta.map((q) => sol + (sag - sol) * farkGun(nokta[0].g, q.g) / sure);
    for (let i = 1; i < n; i++) X[i] = Math.max(X[i], X[i - 1] + pay[i - 1][1] + pay[i][0]);
    X[n - 1] = Math.min(X[n - 1], sag); for (let i = n - 2; i >= 0; i--) X[i] = Math.min(X[i], X[i + 1] - pay[i][1] - pay[i + 1][0]);
    const simdi = X[nokta.findIndex((q) => q.tur === 'bugun' || q.g === v.gun)];
    p.cizgi(K, Y, K + EN, Y, CIZ, 2.4); p.cizgi(K, Y, simdi, Y, LAC, 2.4);
    nokta.forEach((q, i) => {
      const x = X[i], r = q.tur === 'gecti' ? UYARI : q.tur === 'bekliyor' ? ALTIN_YAZI : LAC;
      if (q.tur === 'odendi') p.daire(x, Y, 4.2, { dolgu: LAC, cizgi: BEYAZ, kalinlik: 1.2 });
      else if (q.tur === 'bugun') p.cizgi(x, Y - 5.5, x, Y + 5.5, LAC, 1.8);
      else if (q.tur === 'teslim') { p.yol('M0 0L0 -17L13 -13L0 -9', { x, y: Y, dolgu: LAC, cizgi: LAC, kalinlik: 1 }); p.daire(x, Y, 2.6, { dolgu: LAC }); }
      else p.daire(x, Y, 3.9, { dolgu: BEYAZ, cizgi: q.tur === 'gecti' ? UYARI : ALTIN, kalinlik: 2 });
      if (q.tur === 'teslim') yaz(x + 16, Y - 9.5, q.m, 8.2, { kalin: true, r }); else yaz(x, Y - 8.5, q.m, 8.2, { kalin: true, r, orta: true });
      yaz(x, Y + 14, gun(q.g), 7.4, { r: q.tur === 'gecti' ? UYARI : SOLUK, orta: true });
    });
  } };

  // ---------------------------------------------------------------- hesap: döküm ve ödeme günleri
  const tablo = (x, y, kol, satirlar, h, f) => {
    let k = x; const ucu = kol.map(([, w, sag]) => { const a = sag ? k + w : k; k += w; return a; });
    kol.forEach(([ad, , sag], i) => yaz(ucu[i], y + h * 0.68, ad, f - 0.7, { r: SOLUK, sag }));
    satirlar.forEach((s, j) => {
      const t = y + h * (j + 1);
      p.cizgi(x, t, k, t, s.koyu ? LAC : CIZ, s.koyu ? 0.9 : 0.5);
      s.h.forEach((m, i) => { if (m) yaz(ucu[i], t + h * 0.68, m, p.sigan(m, f, kol[i][1] - (i < kol.length - 1 ? 5 : 0), !!s.koyu || (s.kalin || []).includes(i)), { kalin: !!s.koyu || (s.kalin || []).includes(i), r: s.uyari?.includes(i) ? UYARI : s.silik?.includes(i) ? SOLUK : YAZI, sag: kol[i][2] }); });
    });
  };
  const dokum = v.dokum.map((d) => ({ h: [d.gun, d.ad, d.odenen == null ? '' : para(d.odenen), d.kalan == null ? '' : para(d.kalan)], silik: [0] }));
  const alinan = v.odenen ?? v.dokum.reduce((a, x) => a + (x.odenen || 0), 0);
  dokum.push({ h: ['', 'Kalan ödeme', alinan ? para(alinan) : '', para(v.kalan)], koyu: true });
  const plan = v.plan.map((x) => ({ h: [x.ad, x.gun ? tTarih(x.gun) : 'Belirlenecek', para(x.tutar), x.kalan > 0 ? para(x.kalan) : 'Ödendi'], kalin: x.kalan > 0 ? [3] : [], silik: x.kalan > 0 ? [1, 2] : [0, 1, 2, 3], uyari: x.kalan > 0 && x.gun && x.gun < v.gun ? [1, 3] : [] }));
  const solEn = plan.length ? 304 : EN, sagX = K + solEn + 21, sagEn = EN - solEn - 21, satirSayisi = Math.max(dokum.length, plan.length) + 1;
  const hesap = !v.dokum.length ? null : { b: (s) => 18 + satirSayisi * 13.2 * s, ciz: (y, s) => {
    const h = 13.2 * s, f = 8.5 * Math.min(1.06, Math.max(0.93, s));
    baslik(K, y, solEn, 'Cari hesap dökümü', v.odenen > 0 && v.bedel ? `${para(v.odenen)} ödendi, ${para(v.kalan)} kaldı` : '');
    tablo(K, y + 17, [['Tarih', 75], ['Açıklama', solEn - 75 - 54 - 58], ['Ödenen', 54, true], ['Kalan', 58, true]], dokum, h, f);
    if (plan.length) {
      baslik(sagX, y, sagEn, 'Ödeme günleri', v.gecen ? `günü geçen ${para(v.gecen)}` : '', UYARI);
      tablo(sagX, y + 17, [['Taksit', sagEn - 45 - 44 - 45], ['Gün', 45], ['Tutar', 44, true], ['Kalan', 45, true]], plan, h, f);
    }
  } };

  // ---------------------------------------------------------------- tekne: parçalar yandan görünüşüyle, aşamalar yol çizgisiyle
  // Parçalar belli bir sırayla yapılmaz (kapaklar gövdeden önce dökülmüş olabilir): sıra numarası ve "sırada" yazmaz
  // Çizim, en uzun parça adı ile durumunun yan yana sığacağı kadar yer bırakır
  const S = sema(v.model), PARCA_EN = 316, adEn = Math.max(0, ...v.parcalar.map((x) => p.en(x.ad, 9.2, true))) + p.en('Başlanmadı', 8.8, true) + 23, CIZ_EN = Math.min(190, PARCA_EN - 9 - adEn), ck = CIZ_EN / (S.en[1] - S.en[0]);
  const parcaSira = [...v.parcalar].sort((a, b) => sirasi(a.ad) - sirasi(b.ad)), katman = (ad) => S.katman[SIRA.find((x) => esit(x, ad))];
  const boyu = (x) => { const l = katman(x.ad); return Math.max(surer(x) && x.bit ? 21 : 14.5, l ? (l.alt - l.ust) * ck + 5 : 0); };
  const parcaBoy = parcaSira.reduce((t, x) => t + boyu(x), 0), asamaBoy = v.asamalar.length * 16.6;
  const tekne = !toplam ? null : { b: (s) => 23 + Math.max(parcaBoy, asamaBoy) * s, ciz: (y, s) => {
    const f = 8.7 * Math.min(1.06, Math.max(0.94, s)), t0 = y + 23, boy = Math.max(parcaBoy, asamaBoy) * s, ikili = v.parcalar.length && v.asamalar.length;
    const durum = (x, yy, h, sag = false) => yaz(x, yy, Number(h) >= 1 ? 'Hazır' : Number(h) > 0 ? 'Yapılıyor' : 'Başlanmadı', f - 0.4, { kalin: Number(h) > 0, r: Number(h) >= 1 ? LAC : Number(h) > 0 ? ALTIN_YAZI : SOLUK, sag });
    const durumDairesi = (x, yy, d) => {
      p.daire(x, yy, 4.4, { dolgu: d >= 1 ? LAC : BEYAZ, cizgi: d >= 1 ? LAC : d > 0 ? ALTIN : '#B4BECA', kalinlik: d > 0 ? 1.8 : 1 });
      if (d >= 1) p.yol('M-2 0.1L-0.5 1.7L2.2 -1.6', { x, y: yy, cizgi: BEYAZ, kalinlik: 1.1 }); else if (d > 0) p.daire(x, yy, 1.7, { dolgu: ALTIN });
    };
    if (v.parcalar.length) {
      const en = ikili ? PARCA_EN : EN, n = adim(v.parcalar), yp = v.parcalar.filter(surer).length;
      baslik(K, y, en, 'Kabuk parçaları', n === v.parcalar.length ? 'hepsi hazır' : [n ? `${v.parcalar.length} parçanın ${ekSi(n)} hazır` : '', yp ? `${yp} parça yapılıyor` : ''].filter(Boolean).join(', '));
      let t = t0; const kat = boy / parcaBoy, cx = K + en - CIZ_EN;
      parcaSira.forEach((x) => {
        const h = boyu(x) * kat, m = t + h / 2, l = katman(x.ad), hz = Number(x.h) >= 1, sr = surer(x), iki = sr && x.bit ? 4 * Math.min(1, kat) : 0, yk = Math.min(1, kat);
        durumDairesi(K + 5, m, Number(x.h));
        yaz(K + 16, m + 3 - iki, x.ad, f, { kalin: hz || sr }); durum(cx - 9, m + 3 - iki, x.h, true);
        if (iki) yaz(K + 16, m + 3 + iki * 1.35, `tahmini bitiş ${gun(x.bit)}`, 7.4, { r: SOLUK });
        if (l) {
          const o = { x: cx - S.en[0] * ck, y: m - (l.ust + l.alt) / 2 * ck, k: ck };
          const rk = (hz || sr) && parcaRengi(v, x.ad); // başlanan parça müşterinin rengini alır; yapılanın çizgisi altın, bitenin lacivert
          p.yol(l.yol, { ...o, dolgu: rk || (hz ? LAC : sr ? '#F4E7CD' : '#FBFAF7'), cizgi: hz ? LAC : sr ? ALTIN : '#A9B4C0', kalinlik: (rk ? 1.1 : 0.7) * yk });
          for (const c of l.cam || []) p.yol(c, { ...o, dolgu: rk ? '#1E2B39' : hz ? ALTIN : '#E6E9EC' });
          for (const c of l.cizgi || []) p.yol(c, { ...o, cizgi: rk ? karis(rk, parlaklik(rk) < 0.5 ? '#FFFFFF' : '#14243A', 0.32) : hz ? '#6F86A3' : '#C6CED6', kalinlik: 0.45 });
        }
        t += h;
      });
    }
    if (v.asamalar.length) {
      const x = ikili ? K + PARCA_EN + 22 : K, en = EN - (x - K), n = adim(v.asamalar), sur = v.asamalar.filter((a) => Number(a.h) > 0 && Number(a.h) < 1).length, h = boy / v.asamalar.length;
      baslik(x, y, en, 'Yapım aşamaları', n === v.asamalar.length ? 'hepsi bitti' : [n ? `${n} bitti` : '', sur ? `${sur} yapılıyor` : ''].filter(Boolean).join(', '));
      v.asamalar.forEach((a, i) => {
        const m = t0 + h * (i + 0.5), d = Number(a.h) || 0, sonra = v.asamalar[i + 1], cx = x + 5;
        if (sonra) p.cizgi(cx, m, cx, m + h, d >= 1 ? LAC : CIZ, 1.6);
        durumDairesi(cx, m, d);
        const s2 = d >= 1 ? (a.gun ? tTarih(a.gun).slice(0, 5) : 'Bitti') : d > 0 ? (a.bit ? `Tahmini ${tTarih(a.bit).slice(0, 5)}` : 'Yapılıyor') : 'Başlanmadı', gen = en - 15 - p.en(s2, f - 0.4, d > 0) - 6;
        yaz(x + 15, m + 3, a.ad, p.sigan(a.ad, f, gen, d > 0), { kalin: d > 0, r: d > 0 ? YAZI : YAZI }); yaz(x + en, m + 3, s2, f - 0.4, { kalin: d > 0, r: d >= 1 ? LAC : d > 0 ? ALTIN_YAZI : SOLUK, sag: true });
      });
    }
  } };

  // ---------------------------------------------------------------- bu dönemde ve not: hangisi az yer tutuyorsa yan yana ya da alt alta
  const F = 8.8, SB = 11.8, donem = v.donem || [], not = (v.not || '').trim();
  const donemSatir = (w) => donem.flatMap((m) => p.satirlar(m, w - 10, F).map((s, i) => [s, !i])), notSatir = (w) => p.satirlar(not, w - 20, F);
  let notSinir = 14;
  const donemBoy = (w) => 18 + donemSatir(w).length * SB + 3, notBoy = (w) => 26.5 + Math.min(notSinir, notSatir(w).length) * SB;
  const donemCiz = (x, y, w) => { baslik(x, y, w, v.once ? 'Son bilgilendirmeden bu yana' : 'Bu dönemde', v.once ? gunYil(v.once) : ''); donemSatir(w).forEach(([m, ilk], i) => { const yy = y + 28.5 + i * SB; if (ilk) p.daire(x + 2.4, yy - 3, 1.5, { dolgu: ALTIN }); yaz(x + 10, yy, m, F); }); };
  const notCiz = (x, y, w, h) => { p.kutu(x, y, w, h, { dolgu: KUM, yaricap: 4 }); yaz(x + 10, y + 14.5, 'Not', 12.2, { yazi: 'baslik', r: LAC }); notSatir(w).slice(0, notSinir).forEach((m, i) => yaz(x + 10, y + 28.5 + i * SB, m, F)); };
  const bol = [0.5, 0.42, 0.36].map((o) => { const a = (EN - 21) * o, b = EN - 21 - a; return [a, b, () => Math.max(donemBoy(a), notBoy(b))]; }).reduce((a, b) => (b[2]() < a[2]() - 2 ? b : a));
  const yanYana = donem.length && not && bol[2]() <= donemBoy(EN) + notBoy(EN) + 4, notEn = () => (tekli ? tekli(0).w : yanYana ? bol[1] : EN);
  // ---------------------------------------------------------------- fotoğraflar: aynı boyda, kendi en-boy oranına yakın
  const foto = (v.foto || []).map((f, i) => ({ ...f, ad: `foto${i}`, r: p.resimler[`foto${i}`] })).filter((f) => f.r), altVar = foto.some((f) => f.alt);
  const fotoOlc = (enCok) => {
    const ara = 7, w = EN - ara * (foto.length - 1), o = foto.map((f) => Math.min(1.9, Math.max(0.72, f.r.en / f.r.boy))), t = o.reduce((a, b) => a + b, 0), h = Math.min(enCok, w / t), gen = Math.min(w / (h * t), foto.length === 1 ? 1.15 : 1.4);
    return { ara, h, en: o.map((x) => x * h * gen) };
  };
  // Tek fotoğraf, yazı varsa yanına oturur
  const tekli = foto.length === 1 && (donem.length || not) ? (ek) => {
    const o = Math.min(1.6, Math.max(0.72, foto[0].r.en / foto[0].r.boy)), sol = (w) => (donem.length ? donemBoy(w) : 0) + (donem.length && not ? 10 : 0) + (not ? notBoy(w) : 0);
    let h = 128, w = 0;
    for (let i = 0; i < 4; i++) { w = EN - Math.min(250, h * o) - 21; h = Math.min(200, Math.max(118, sol(w))); }
    h = Math.min(h + ek, 200); const fw = Math.min(250, h * o);
    return { w: EN - fw - 21, fw, h, boy: Math.max(sol(EN - fw - 21), h + (altVar ? 11 : 0)) };
  } : null;
  const resimler = !foto.length ? null : tekli ? { foto: true, b: (s, ek = 0) => tekli(ek).boy, ciz: (y, s, ek = 0) => {
    const o = tekli(ek), x = K + o.w + 21, d = donem.length ? donemBoy(o.w) + 10 : 0;
    if (donem.length) donemCiz(K, y, o.w);
    if (not) notCiz(K, y + d, o.w, notBoy(o.w));
    p.resimCiz('foto0', x, y, o.fw, o.h, { yaricap: 3 }); if (foto[0].alt) yaz(x, y + o.h + 9, foto[0].alt, p.sigan(foto[0].alt, 7.8, o.fw), { r: SOLUK });
  } } : { foto: true, b: (s, ek = 0) => fotoOlc(104 * s + ek).h + (altVar ? 11 : 0), ciz: (y, s, ek = 0) => {
    const o = fotoOlc(104 * s + ek); let x = K + (EN - o.en.reduce((a, b) => a + b, 0) - o.ara * (foto.length - 1)) / 2;
    foto.forEach((f, i) => { p.resimCiz(f.ad, x, y, o.en[i], o.h, { yaricap: 3 }); if (f.alt) yaz(x, y + o.h + 9, f.alt, p.sigan(f.alt, 7.8, o.en[i]), { r: SOLUK }); x += o.en[i] + o.ara; });
  } };

  const sozler = tekli || (!donem.length && !not) ? [] : yanYana ? [{ b: bol[2], ciz: (y) => { donemCiz(K, y, bol[0]); notCiz(K + bol[0] + 21, y, bol[1], bol[2]()); } }]
    : [...(donem.length ? [{ b: () => donemBoy(EN), ciz: (y) => donemCiz(K, y, EN) }] : []), ...(not ? [{ b: () => notBoy(EN), ciz: (y) => notCiz(K, y, EN, notBoy(EN)) }] : [])];

  // ---------------------------------------------------------------- alt şerit
  const altSerit = (no = 1) => {
    p.dolgu(0, A4.boy - ALT, A4.en, ALT, LAC); const y = A4.boy - 9, sag = sayfaSayisi > 1 ? A4.en - K - 24 : A4.en - K;
    yaz(K, y, 'Barbossa Marine & Yacht', 8.6, { kalin: true, r: BEYAZ });
    yaz(K + p.en('Barbossa Marine & Yacht', 8.6, true) + 10, y, v.iletisim, 8.6, { r: '#C3CEDA' });
    if (v.sonraki) yaz(sag, y, `Sonraki bilgilendirme ${gunYil(v.sonraki)}`, 8.6, { r: ACIK_ALTIN, sag: true });
    if (sayfaSayisi > 1) yaz(A4.en - K, y, `${no} / ${sayfaSayisi}`, 8.6, { kalin: true, r: BEYAZ, sag: true });
  };

  // ---------------------------------------------------------------- yerleştir: bütün bölümler sayfayı tam doldursun
  const bolum = [sayilar, takvim, hesap, tekne, ...sozler, resimler].filter(Boolean), araS = (s) => 12 * Math.min(1.35, s), yer = A4.boy - ALT - 120;
  const boyT = (s, ek = 0) => bolum.reduce((t, b) => t + (b.foto ? b.b(s, ek) : b.b(s)), 0) + araS(s) * (bolum.length + 1);
  while (boyT(0.8) > yer && notSinir > 2) notSinir--;
  let a = 0.8, b = 1.32;
  if (boyT(b) <= yer) a = b; else for (let i = 0; i < 24; i++) { const o = (a + b) / 2; if (boyT(o) <= yer) a = o; else b = o; }
  // Artan yer: önce fotoğraflar, sonra kapak, sonra aralıklar
  const s = a; let bos = Math.max(0, yer - boyT(s)), ek = 0;
  if (resimler) { ek = Math.min(50, bos); bos = Math.max(0, yer - boyT(s, ek)); }
  const H = 118 + Math.min(38, bos * 0.45); bos -= H - 118;
  const ara = araS(s) + Math.min(14, bos / (bolum.length + 1));
  p.sayfa(); kapak(H);
  let y = H + 2 + ara;
  for (const x of bolum) { x.ciz(y, s, ek); y += (x.foto ? x.b(s, ek) : x.b(s)) + ara; }
  altSerit();
  if (v.kisi) { p.sayfa(); kisiSayfasi(p, v, { yaz, baslik }); altSerit(2); }
  if (v.ops) { p.sayfa(); opsiyonSayfasi(p, v, { yaz, baslik }); altSerit(sayfaSayisi); }
  return { sigdi: boyT(s, ek) <= yer + 0.5, olcek: s, bos: Math.round(A4.boy - ALT - y + ara), notKesildi: !!not && notSatir(notEn()).length > notSinir };
}

// ------------------------------------------------------------------ arka sayfaların üst şeridi
function ustSerit(p, v, ad) {
  const H = 56;
  p.dolgu(0, 0, A4.en, H, LAC); p.dolgu(0, H, A4.en, 2, ALTIN);
  p.yol(LOGO, { x: K, y: 8, k: 40 / 1000, dolgu: BEYAZ, tek: true });
  p.yaz(K + 37, 29, ad, 19, { yazi: 'baslik', r: BEYAZ }); p.yaz(K + 37, 44, `${v.model}, ${v.ad}`, 9.4, { r: '#C3CEDA' });
  p.yaz(A4.en - K, 44, mektupGunu(v.gun), 9.4, { r: ACIK_ALTIN, sag: true });
  return H + 2;
}
// Aynı boyda, sayfa enini dolduran fotoğraf sırası; her biri kendi en-boy oranına yakın. boy: istenen, dönen: çizilen boy
const oran = (p, g) => { const r = p.resimler[`g:${g}`]; return Math.min(1.95, Math.max(0.95, r.en / r.boy)); };
const siraBoyu = (p, l, enCok) => Math.min(enCok, (EN - 8 * (l.length - 1)) / l.reduce((t, g) => t + oran(p, g), 0) * 1.12); // en çok sekizde biri kırpılır
function fotoSirasi(p, l, y, h) {
  const ara = 8, t = l.reduce((a, g) => a + oran(p, g), 0); let x = K;
  l.forEach((g) => { const w = (EN - ara * (l.length - 1)) * oran(p, g) / t; p.resimCiz(`g:${g}`, x, y, w, h, { yaricap: 4 }); numaralar(p, g, x, y, w, h); p.yaz(x, y + h + 9.5, GORUNUM[g][0], 7.8, { r: SOLUK }); x += w + ara; });
}
// Döşeme numaraları fotoğrafın üstünde: 1 havuzluk, 2 salon, 3 güneşlenme alanı; yer, fotoğrafın yüzdesi olarak
const NUMARA = { side: [['1', 0.2, 0.62], ['3', 0.71, 0.535]], top: [['3', 0.765, 0.37]], salon: [['2', 0.56, 0.5]], 'a8-cockpit': [['1', 0.62, 0.62]] };
function numaralar(p, g, x, y, w, h) {
  const r = p.resimler[`g:${g}`]; if (!r) return;
  const o = Math.max(w / r.en, h / r.boy), kx = (r.en * o - w) / 2, ky = (r.boy * o - h) / 2;
  for (const [no, a, b] of NUMARA[g] || []) { const cx = x + a * r.en * o - kx, cy = y + b * r.boy * o - ky; if (cx < x + 9 || cx > x + w - 9 || cy < y + 9 || cy > y + h - 9) continue; p.daire(cx, cy, 6.6, { dolgu: LAC, cizgi: BEYAZ, kalinlik: 1.2 }); p.yaz(cx, cy + 3, no, 8.4, { kalin: true, r: BEYAZ, orta: true }); }
}

// ------------------------------------------------------------------ kişiselleştirme: teknenin seçilen renklerdeki hâli ve seçim kartları
function kisiSayfasi(p, v, { yaz, baslik }) {
  const { l, f } = v.kisi, var_ = (f || []).filter((g) => p.resimler[`g:${g}`]), ana = var_[0], kucuk = var_.slice(1), alt = A4.boy - ALT - 12;
  let y = ustSerit(p, v, 'Kişiselleştirme') + 14;
  const SUTUN = 5, ara = 9, w = (EN - ara * (SUTUN - 1)) / SUTUN, satir = Math.ceil(l.length / SUTUN), bos = l.filter((x) => !x.d).length;
  const yazi = (x) => { const m = p.satirlar(x.d || 'Henüz seçilmedi', w, 8.8, true); return m.length > 2 ? [m[0], m.slice(1).join(' ')] : m; }, yaziBoy = Math.max(...l.map((x) => yazi(x).length)) * 10.4 + 26;
  // Yer paylaşımı: kartların resmi en az 46 punto; kalan yer fotoğrafların
  const sabit = 20 + satir * (yaziBoy + ara) + 16, kart0 = 62, bosluk = alt - y - sabit - satir * kart0, kucukB = kucuk.length ? siraBoyu(p, kucuk, 128) : 0;
  let anaB = ana ? Math.min(EN * 9 / 16, bosluk - (kucuk.length ? kucukB + 23 : 0) - 16) : 0;
  if (ana) { p.resimCiz(`g:${ana}`, K, y, EN, anaB, { yaricap: 5 }); numaralar(p, ana, K, y, EN, anaB); y += anaB + 9; }
  if (kucuk.length) { fotoSirasi(p, kucuk, y, kucukB); y += kucukB + 14 + 9; }
  if (ana) y += 4;
  baslik(K, y, EN, 'Seçimleriniz', bos ? `${bos} seçim bekleniyor` : 'hepsi seçildi', bos ? UYARI : SOLUK); y += 26;
  const kart = Math.min(96, (alt - 14 - y) / satir - yaziBoy - ara);
  l.forEach((x, i) => {
    const kx = K + (i % SUTUN) * (w + ara), ky = y + Math.floor(i / SUTUN) * (kart + yaziBoy + ara), g = x.g && p.resimler[`s:${x.g}`];
    if (g) p.resimCiz(`s:${x.g}`, kx, ky, w, kart, { yaricap: 4 });
    else if (x.renk) p.kutu(kx, ky, w, kart, { dolgu: x.renk, cizgi: parlaklik(x.renk) > 0.75 ? '#C9CED3' : x.renk, kalinlik: 0.7, yaricap: 4 });
    else { p.kutu(kx, ky, w, kart, { dolgu: '#FBFAF7', yaricap: 4 }); p.yol(kutuYolu(kx, ky, w, kart, 4), { cizgi: x.d ? CIZ : ALTIN, kalinlik: 0.9, kesik: x.d ? null : [3, 2.4] }); if (!x.d) yaz(kx + w / 2, ky + kart / 2 + 5, '?', 15, { yazi: 'baslik', r: ALTIN_YAZI, orta: true }); }
    if (x.no) { p.daire(kx + 10, ky + 10, 6.6, { dolgu: LAC, cizgi: BEYAZ, kalinlik: 1.2 }); yaz(kx + 10, ky + 13, String(x.no), 8.4, { kalin: true, r: BEYAZ, orta: true }); }
    const ad = x.ad.replace(/ \(.*\)$/, ''); let t = ky + kart + 10;
    yaz(kx, t, ad, p.sigan(ad, 7.8, w), { r: SOLUK });
    yazi(x).forEach((m) => { t += 10.4; yaz(kx, t, m, p.sigan(m, 8.8, w, true), { kalin: true, r: x.d ? YAZI : UYARI }); });
    const son = x.d ? x.kod : x.son ? `En geç ${gunYil(x.son)}` : '';
    if (son) yaz(kx, t + 9.6, son, p.sigan(son, 7.8, w), { r: x.d ? SOLUK : UYARI });
  });
  yaz(K, alt, 'Görseller seçimlerinizle hazırlanmıştır; ekranda ve baskıda renk tonu gerçeğinden farklı görünebilir.', 7.4, { r: SOLUK });
}

// ------------------------------------------------------------------ opsiyonlar: alınanlar, tekneye dahil olanlar, motor ve imzalı belgeler
function opsiyonSayfasi(p, v, { yaz, baslik }) {
  const alt = A4.boy - ALT - 12, y0 = ustSerit(p, v, 'Opsiyonlar') + 16, w = (EN - 24) / 2, foto = (v.kisi?.e || []).filter((g) => p.resimler[`g:${g}`]);
  // İki sütun, yukarıdan aşağı dolar; sütunların boyu birbirine yakın olsun
  const olc = (l, f, notlu) => l.map((x) => { const ad = p.satirlar(x.ad, w - 20, f, true), not = notlu && x.not ? p.satirlar(x.not, w - 20, f - 1) : []; return { x, ad, not, b: ad.length * (f + 2.6) + not.length * (f + 1.2) + (notlu ? 8 : 5) }; });
  const bol = (l) => { const top = l.reduce((t, x) => t + x.b, 0); let n = 0, t = 0; while (n < l.length && t + l[n].b / 2 <= top / 2) t += l[n++].b; n = Math.max(n, Math.min(1, l.length)); const s = [l.slice(0, n), l.slice(n)]; return { s, b: Math.max(...s.map((k) => k.reduce((a, x) => a + x.b, 0))) }; };
  const ciz = (l, y, f, isaret) => { const { s, b } = bol(l); s.forEach((k, i) => { let t = y; const x = K + i * (w + 24); for (const o of k) { isaret(x + 6, t + f * 0.62); o.ad.forEach((m, j) => yaz(x + 20, t + f + j * (f + 2.6), m, f, { kalin: true })); o.not.forEach((m, j) => yaz(x + 20, t + f + (o.ad.length - 1) * (f + 2.6) + (j + 1) * (f + 1.2), m, f - 1, { r: SOLUK })); t += o.b; } }); return y + b; };
  const kutular = [v.motor && ['Motor', v.motor], v.belge?.length && ['İmzaladığınız belgeler', v.belge.join(', ')]].filter(Boolean), kutuB = kutular.length ? 38 : 0;
  // Sığmazsa önce dahil olanların açıklaması kalkar, sonra yazı küçülür
  let f = 9.8, notlu = true, A, B;
  for (;;) { A = olc(v.ops.l, f, true); B = olc(v.ops.dahil, f - 1, notlu); if (y0 + 26 + bol(A).b + 16 + 26 + bol(B).b + 14 + kutuB <= alt || (f <= 7.4 && !notlu)) break; if (notlu) notlu = false; else f -= 0.3; }
  // Artan yer: önce fotoğraflara, sonra bölümlerin arasına
  const boyA = 26 + bol(A).b, boyB = v.ops.dahil.length ? 26 + bol(B).b : 0, dolu = boyA + (boyB ? 16 + boyB : 0) + (kutuB ? 14 + kutuB : 0), yer = alt - y0 - dolu - 16 - 13;
  const h = foto.length && yer >= 96 ? Math.min(yer, siraBoyu(p, foto, 250)) : 0, bosluk = Math.min(18, Math.max(0, alt - y0 - dolu - (h ? h + 29 : 0)) / 4);
  let y = y0;
  baslik(K, y, EN, 'Seçtiğiniz opsiyonlar', `${v.ops.l.length} opsiyon`);
  y = ciz(A, y + 26, f, (x, t) => { p.daire(x, t, 5.6, { dolgu: LAC }); p.yol('M-2.6 0.1L-0.7 2.1L2.8 -2', { x, y: t, cizgi: ACIK_ALTIN, kalinlik: 1.4 }); }) + 16 + bosluk;
  if (boyB) { baslik(K, y, EN, 'Teknenize dahil olanlar', 'ek ücret alınmaz'); y = ciz(B, y + 26, f - 1, (x, t) => p.daire(x, t, 2, { dolgu: ALTIN })) + 14 + bosluk; }
  if (kutuB) { const kw = (EN - 10 * (kutular.length - 1)) / kutular.length; kutular.forEach(([ad, m], i) => { const x = K + i * (kw + 10); p.kutu(x, y, kw, kutuB, { dolgu: KUM, yaricap: 4 }); yaz(x + 11, y + 14, ad, 7.8, { r: SOLUK }); yaz(x + 11, y + 28, m, p.sigan(m, 10.4, kw - 22, true), { kalin: true, r: LAC }); }); y += kutuB + 16 + bosluk; }
  if (h) fotoSirasi(p, foto, y, h);
}
const esit = (a, b) => a.toLocaleLowerCase('tr-TR').trim() === String(b).toLocaleLowerCase('tr-TR').trim();
const sirasi = (ad) => { const i = SIRA.findIndex((x) => esit(x, ad)); return i < 0 ? -1 : i; };
