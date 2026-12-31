// Barbossa ERP - müşterinin teknesi, seçtiği renk ve malzemelerle: sitemizdeki Tasarla sayfasının fotoğraf katmanları canvas üstünde birleşir
// Sıra: temel fotoğraf (gövde rengi), ahşap, zemin, tezgâh, döşeme, tik, cam. Fotoğraflar sitemizden okunur; internet yoksa null döner.
import { GOVDE, KATMAN, RAL } from './secenek.js';
import { modelHarfi } from './opsiyon.js';

const SITE = 'https://barbossa.com.tr/assets/configure/';
export const numune = (gorsel, buyuk = false) => `${SITE}sw/${buyuk ? gorsel.replace('/', '/l/') : gorsel}.webp`;
export const kucukResim = (g) => `${SITE}thumb/${g}.webp`;
// Görünümler: ad, içinde görünen seçimler
export const GORUNUM = {
  side: ['Yandan', ['govde', 'teak', 'd1', 'd3']], aft: ['Kıçtan', ['govde', 'mobilya', 'zemin', 'd1', 'teak']], top: ['Tepeden', ['govde', 'd3', 'teak']], salon: ['Salon', ['mobilya', 'zemin', 'd2']], galley: ['Mutfak', ['mobilya', 'zemin', 'tezgah', 'd2']], cabin: ['Kamara', ['mobilya']], bath: ['Banyo', ['mobilya']],
  fly: ['Yandan', ['govde']],
  alya: ['Yandan', ['govde']], 'a8-cockpit': ['Havuzluk', ['mobilya', 'd1', 'teak']], 'a8-interior': ['İç mekân', ['mobilya', 'tezgah', 'd2', 'teak']], 'a8-galley': ['Mutfak', ['mobilya', 'tezgah', 'teak']], 'a8-helm': ['Kaptan koltuğu', ['mobilya', 'd2', 'teak']], 'a8-bath': ['Banyo', ['mobilya', 'tezgah', 'teak']],
};
export const gorunumler = (model) => ({ s: ['side', 'aft', 'top', 'salon', 'galley', 'cabin', 'bath'], f: ['fly', 'salon', 'galley', 'cabin', 'bath'], a: ['alya', 'a8-cockpit', 'a8-interior', 'a8-galley', 'a8-helm', 'a8-bath'] }[modelHarfi(model)] || []);
const DISTAN = ['side', 'aft', 'top', 'fly', 'alya'];
// Seçilmeyenin yerine sitedeki standart görünür
const STANDART = { govde: '9016', mobilya: '4597', kumas: '50963-9', teak: 'cl', zemin: 'Z-01', tezgah: 'black' };
const DOSEME = { aft: 'd1', top: 'd3', salon: 'd2', galley: 'd2', 'a8-cockpit': 'd1', 'a8-interior': 'd2', 'a8-helm': 'd2' };

const resim = async (yol) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.src = SITE + yol; await i.decode(); return i; };
const dene = (yol) => resim(yol).catch(() => null);
const tuval = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const isik = (v) => (v <= 10.31 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4), goz = (l) => Math.round(255 * Math.min(1, l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055));
// Sitede fotoğrafı olmayan RAL rengi: beyaz gövdenin ışığı ve gölgesi o renkle çarpılır. Boyalı yer, iki renkli fotoğrafın beyazdan farkıyla bulunur
function boya(beyaz, ornekler, renk, w, h) {
  const oku = (i) => { const c = tuval(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0, w, h); return [c, x, x.getImageData(0, 0, w, h)]; };
  const [c, x, B] = oku(beyaz), R = ornekler.map((i) => oku(i)[2].data), d = B.data, z = rgb('#F1F2F0'), T = rgb(renk).map((v, k) => Uint8Array.from({ length: 256 }, (_, i) => goz(isik(i) * isik(v) / isik(z[k]))));
  for (let i = 0; i < d.length; i += 4) {
    let f = 0;
    for (const r of R) f = Math.max(f, Math.abs(r[i] - d[i]), Math.abs(r[i + 1] - d[i + 1]), Math.abs(r[i + 2] - d[i + 2]));
    if (f < 5) continue;
    const a = Math.min(1, f / 60);
    for (let k = 0; k < 3; k++) d[i + k] += (T[k][d[i + k]] - d[i + k]) * a;
  }
  x.putImageData(B, 0, 0);
  return c;
}
// g: görünüm, r: kişiselleştirme kaydı, en: çıkacak resmin genişliği. Dönen: canvas ya da null
export async function tekneResmi(g, r = {}, en = 960) {
  const ek = en <= 960 ? '-m' : '', P = KATMAN[g] || {}, dis = DISTAN.includes(g), v = (k, sta) => (r[k]?.id || sta);
  const ust = g === 'alya' ? 1 : r.govde?.ust === 'ayni' ? 2 : 1, ral = r.govde?.ral && RAL.has(r.govde.ral) ? r.govde.ral : '', kod = !ral && GOVDE.some((x) => x[0] === r.govde?.id) ? r.govde.id : STANDART.govde;
  const kat = [['wood', 'mobilya', `wood/${g}/${v('mobilya', STANDART.mobilya)}`], ['floor', 'zemin', `floor/${g}-${v('zemin', STANDART.zemin)}`], ['counter', 'tezgah', g.startsWith('a8-') ? (v('tezgah', 'black') === 'black' ? '' : `counter/${g}-${r.tezgah.id}`) : `counter/${v('tezgah', STANDART.tezgah)}`],
    ...(g === 'side' ? [['uph', 'd1', `uph/side/${v('d1', STANDART.kumas)}`, 0], ['uph', 'd3', `uph/side/${v('d3', STANDART.kumas)}`, 1]] : [['uph', DOSEME[g], `uph/${g}/${v(DOSEME[g], STANDART.kumas)}`]]),
    ['teak', 'teak', v('teak', 'cl') === 'cl' ? '' : `teak/${g}-${r.teak.id}`], ['glass', '', `glass/${g}`]].filter(([ad, , yol]) => P[ad] && yol);
  const temel = !dis ? [`${g}${ek}`] : ral ? [`${g}/9016${ek}`, `${g}/3003-${ust}${ek}`, `${g}/5018-${ust}${ek}`] : [`${g}/${kod === '9016' ? kod : `${kod}-${ust}`}${ek}`];
  const [T, K] = await Promise.all([Promise.all(temel.map((y) => dene(`${y}.webp`))), Promise.all(kat.map(([, , yol]) => dene(`${yol}.webp`)))]);
  if (T.some((x) => !x)) return null;
  const w = Math.min(en, T[0].naturalWidth), h = Math.round(w * T[0].naturalHeight / T[0].naturalWidth), c = ral ? boya(T[0], T.slice(1), RAL.get(ral), w, h) : tuval(w, h), x = c.getContext('2d');
  x.imageSmoothingQuality = 'high';
  if (!ral) x.drawImage(T[0], 0, 0, w, h);
  kat.forEach(([ad, , , yari], i) => {
    if (!K[i]) return;
    const [a, b, e, y] = P[ad], yer = [w * a / 100, h * b / 100, w * e / 100, h * y / 100];
    x.save();
    if (yari != null) { x.beginPath(); x.rect(yari ? w / 2 : 0, 0, w / 2, h); x.clip(); } // yandan görünüşte solda havuzluk, sağda güneşlenme alanı
    x.drawImage(K[i], ...yer); x.restore();
  });
  return c;
}
// PDF'e girecek biçim: { oge, en, boy, veri (JPEG) }
export async function jpeg(c, kalite = 0.86) {
  const b = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', kalite));
  return { oge: c, en: c.width, boy: c.height, veri: new Uint8Array(await b.arrayBuffer()) };
}
// Numune fotoğrafı; kutuya göre küçültülür
export async function numuneResmi(gorsel, en = 380) {
  const i = (gorsel.startsWith('teak/') ? null : await dene(`sw/${gorsel.replace('/', '/l/')}.webp`)) || await dene(`sw/${gorsel}.webp`); // tik tonlarının büyüğü yok
  if (!i) return null;
  const w = Math.min(en, i.naturalWidth), c = tuval(w, Math.round(w * i.naturalHeight / i.naturalWidth)), x = c.getContext('2d');
  x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height);
  return jpeg(c, 0.88);
}
// Mektubun kapağı: soldan laciverde karışan şerit, sağda müşterinin kendi teknesi. Tekne bütünüyle sığar
export function kapakYap(yan, model) {
  const c = tuval(1654, 440), x = c.getContext('2d'), [w, orta] = { f: [800, 0.52], a: [860, 0.56] }[modelHarfi(model)] || [880, 0.547], h = w * yan.height / yan.width, sol = 1654 - w;
  x.fillStyle = '#0E2340'; x.fillRect(0, 0, 1654, 440);
  x.imageSmoothingQuality = 'high'; x.drawImage(yan, sol, 220 - h * orta, w, h);
  const y = x.createLinearGradient(sol, 0, sol + 380, 0);
  [[0, 1], [0.22, 0.86], [0.55, 0.36], [1, 0]].forEach(([k, a]) => y.addColorStop(k, `rgba(14,35,64,${a})`));
  x.fillStyle = y; x.fillRect(sol - 1, 0, 382, 440); x.fillStyle = 'rgba(14,35,64,.08)'; x.fillRect(sol, 0, w, 440);
  return c;
}
