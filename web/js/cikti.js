// Barbossa ERP - belgenin adının yanındaki iki tuş: yazdır ve paylaş; bir de sayfasını gösteren pencere.
// Belge: { ad, dosya, ciz(yuzey), baslik?, logo?, resimler?, yazilar? }. dosya: gün ve saat yazılmamış dosya adı.
// Aynı çizim hem PDF'e (paylaşma, indirme) hem kâğıda (yazdırma) hem ekrana (önizleme) gider; PDF ve ekran aynı komutları bilir (pdf.js, tuval.js).
import { $, $$, esc, ikon, bildir, modal, indir } from './ortak.js';
import { bugun } from './veri.js';

const ELMA = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const dokunmatik = () => matchMedia('(pointer: coarse)').matches;

// ------------------------------------------------------------------ çizim araçları bir kez iner; paylaşma menüsü dokunur dokunmaz açılsın diye önceden çağrılır
let B = null, sozu = null;
async function logoAl() {
  try {
    const r = await fetch('icons/logo-siparis.jpg');
    if (!r.ok) return null;
    const b = await r.blob(), oge = new Image();
    oge.src = URL.createObjectURL(b); await oge.decode();
    return { en: 270, boy: 477, veri: new Uint8Array(await b.arrayBuffer()), oge };
  } catch { return null; } // logosuz da olur
}
export const belgeKur = () => (sozu ||= (async () => {
  const [a, b, logo] = await Promise.all([import('./pdf.js'), import('./tuval.js'), logoAl()]);
  await b.yazilariYukle(new b.Tuval(document.createElement('div'), 10));
  return (B = { ...a, ...b, logo });
})().catch((e) => { sozu = null; throw e; }));

const resimle = (b, p) => { if (b.logo && B.logo) p.resimEkle('logo', B.logo); for (const [k, r] of Object.entries(b.resimler || {})) p.resimEkle(k, r); return p; };
export function tuvaleCiz(b, yer, genislik) { const t = resimle(b, new B.Tuval(yer, genislik, b.yazilar)); b.ciz(t); t.bitir(); return t.no; }
export const sayfaSayisi = (ciz) => { const p = new B.Pdf(); ciz(p); return p.sayfalar.length; };
const iki = (n) => String(n).padStart(2, '0'), tamAd = (b) => { const t = new Date(); return `${b.dosya}_${bugun()}_${iki(t.getHours())}${iki(t.getMinutes())}`; };
export function pdfDosyasi(b) {
  const p = resimle(b, new B.Pdf({ baslik: b.baslik || b.ad, yazilar: b.yazilar }));
  b.ciz(p);
  const x = p.blob();
  return new File([x], `${tamAd(b)}.pdf`, { type: x.type });
}

// ------------------------------------------------------------------ paylaş
const paylasilir = (d) => { try { return !!navigator.share && !!navigator.canShare?.({ files: [d] }); } catch { return false; } };
async function gonder(d) {
  try { await navigator.share({ files: [d] }); return true; } catch (e) {
    if (e.name === 'AbortError') return false;
    if (e.name === 'NotAllowedError') return yenidenSor(d);
    indir(d); bildir('PDF indi'); return true;
  }
}
// Hazırlanması uzun süren belgede (yüklenmiş sayfalar) telefon bir dokunuş daha ister
const yenidenSor = (d) => new Promise((ok) => modal(`<h2>Belge hazır</h2><p class="soluk" style="margin:0">${esc(d.name.replace(/_/g, ' ').replace(/\.pdf$/, ''))}</p>
  <div class="dugmeler"><button type="button" class="btn" data-ver>${ikon('paylas', 17)}Aç</button><button type="button" class="btn ikincil" data-kapat>Vazgeç</button></div>`, (m, kapat) => { $('[data-ver]', m).onclick = () => { kapat(); gonder(d).then(ok); }; }, 'dar'));
export async function paylas(b) {
  await belgeKur();
  const d = pdfDosyasi(b);
  if (paylasilir(d)) return gonder(d);
  indir(d); bildir('PDF indi. WhatsApp\'ta mesaja dosya olarak ekle.'); return true;
}
export async function pdfIndir(b) { await belgeKur(); indir(pdfDosyasi(b)); bildir('PDF indi'); return true; }

// ------------------------------------------------------------------ yazdır
export async function yazdir(b) {
  await belgeKur();
  // iPhone ve iPad'de ana ekrandan açılan programda yazdırma penceresi açılmayabiliyor; paylaşma menüsündeki Yazdır her zaman çalışır
  if (ELMA) { const d = pdfDosyasi(b); if (paylasilir(d)) { bildir('Açılan menüde Yazdır\'a dokun'); return gonder(d); } }
  $('#cikti')?.remove();
  const yer = document.createElement('div'), kutu = document.createElement('div'), ad = document.title;
  kutu.id = 'cikti'; kutu.innerHTML = '<style>@page { size: A4 portrait; margin: 0; }</style>';
  tuvaleCiz(b, yer, dokunmatik() ? 1900 : 2480); // kâğıtta 230 ve 300 nokta
  for (const c of [...yer.children]) {
    const i = new Image(); i.alt = '';
    i.src = URL.createObjectURL(await new Promise((ok) => c.toBlob(ok, 'image/png'))); await i.decode();
    c.width = c.height = 0; kutu.append(i);
  }
  document.body.append(kutu); document.body.classList.add('yazdiriyor'); document.title = tamAd(b); // "PDF olarak kaydet" denirse dosyanın adı
  addEventListener('afterprint', () => { document.title = ad; setTimeout(() => { $$('img', kutu).forEach((i) => URL.revokeObjectURL(i.src)); kutu.remove(); document.body.classList.remove('yazdiriyor'); }, 1500); }, { once: true });
  window.print();
  return true;
}

// ------------------------------------------------------------------ adın yanındaki tuşlar. bul(k): belgeyi verir; null dönerse iş başka pencerede sürer. on: yalnız bu harflerle başlayan tuşlar
export const ikiTus = (k, ad) => `<span class="iki-tus"><button type="button" data-yzd="${esc(k)}" aria-label="${esc(ad)}, yazdır" title="Yazdır">${ikon('yazici', 17)}</button><button type="button" data-pyl="${esc(k)}" aria-label="${esc(ad)}, paylaş" title="Paylaş">${ikon('paylas', 17)}</button></span>`;
async function calistir(b, is) {
  b.disabled = true;
  try { return await is(); } catch (h) { console.error(h); bildir('Belge hazırlanamadı. İnterneti kontrol edip yeniden dene.', true); return false; } finally { b.disabled = false; }
}
export function ikiTusBagla(kok, bul, on = '') {
  const l = $$('[data-yzd], [data-pyl]', kok).filter((b) => (b.dataset.yzd ?? b.dataset.pyl).startsWith(on));
  if (l.length) belgeKur().catch(() => {});
  l.forEach((b) => (b.onclick = (e) => {
    e.stopPropagation(); e.preventDefault();
    const yz = b.dataset.yzd != null;
    calistir(b, async () => { const x = await bul(yz ? b.dataset.yzd : b.dataset.pyl, yz ? 'yazdir' : 'paylas'); return x && (yz ? yazdir(x) : paylas(x)); });
  }));
}

// ------------------------------------------------------------------ belge penceresi: adı, tuşları, varsa doldurulacak alanlar ve sayfanın kendisi
// bul(): o anki belge. alanlar: soldaki form (html). bagla(pencere, ciz): formu bağlar. verildi(): yazdırıldı, paylaşıldı ya da indirildi. kapandi(): pencere kapandı
export function belgePenceresi(ad, bul, { alanlar = '', bagla, verildi, kapandi } = {}) {
  return modal(`<div class="belge-bas"><h2>${esc(ad)}</h2><div class="belge-tus"><button type="button" class="btn ikincil kucuk" data-is="yazdir">${ikon('yazici', 17)}Yazdır</button><button type="button" class="btn kucuk" data-is="paylas">${ikon('paylas', 17)}Paylaş</button><button type="button" class="btn ikincil kucuk" data-is="indir" aria-label="PDF indir" title="PDF indir">${ikon('indir', 17)}</button></div></div>
    <div class="belge-ic ${alanlar ? 'formlu' : ''}">${alanlar ? `<div class="belge-form">${alanlar}</div>` : ''}<button type="button" class="belge-kagit" aria-label="Sayfayı büyüt ya da küçült"></button></div>
    <div class="dugmeler"><button type="button" class="btn ikincil" data-kapat>Kapat</button></div>`, (m) => {
    const kagit = $('.belge-kagit', m);
    let bekler = 0;
    const ciz = () => { if (B && kagit.isConnected) tuvaleCiz(bul(), kagit, Math.min(1900, Math.max(900, kagit.clientWidth * (devicePixelRatio || 1)))); };
    belgeKur().then(ciz).catch(() => { kagit.textContent = 'Açılamadı. İnterneti kontrol edip yeniden aç.'; });
    kagit.onclick = () => { kagit.classList.toggle('buyuk'); ciz(); };
    $$('[data-is]', m).forEach((b) => (b.onclick = () => calistir(b, async () => { if (await { yazdir, paylas, indir: pdfIndir }[b.dataset.is](bul())) await verildi?.(); })));
    bagla?.(m, () => { clearTimeout(bekler); bekler = setTimeout(ciz, 120); });
    if (kapandi) m.parentElement.addEventListener('kapandi', kapandi, { once: true });
  }, 'belge-pencere');
}
