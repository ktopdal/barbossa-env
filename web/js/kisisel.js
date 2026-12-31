// Barbossa ERP - kişiselleştirme: müşterinin seçtiği renk, ahşap, döşeme, tik ve zemin
// Kayıt: nakit_ayarlar 'kisisel:<sipariş>' { govde: { id: '3003', ust: 'beyaz' }, mobilya: { id: '4597' }, d1: { son: '2027-02-15' }, … }
//   id: sitedeki seçenek; ral: başka bir RAL kodu; elle: elle yazılan; yok: bu teknede yok; son: henüz seçilmediyse en geç hangi gün
import { V, kayitYaz } from './veri.js';
import { GOVDE, TEAK, ZEMIN, TEZGAH, AHSAP, KUMAS, RAL } from './secenek.js';
import { opsiyonlar, modelHarfi, KABIN } from './opsiyon.js';
import { veBagla } from './ortak.js';

export const YER = [
  { k: 'govde', ad: 'Gövde rengi', tur: 'govde' },
  { k: 'mobilya', ad: 'Mobilya', tur: 'ahsap' },
  { k: 'd1', no: 1, ad: 'Havuzluk oturma alanı', tur: 'kumas' },
  { k: 'd2', no: 2, ad: 'Salon oturma alanı', tur: 'kumas' },
  { k: 'd3', no: 3, ad: 'Güneşlenme alanı', tur: 'kumas' },
  { k: 'd4', no: 4, ad: 'Deri alanlar (cover’lar)', tur: 'kumas' },
  { k: 'teak', ad: 'Güverte tiki', tur: 'teak' },
  { k: 'zemin', ad: 'İç zemin', tur: 'zemin', m: 'sf' },
  { k: 'tezgah', ad: 'Mutfak tezgâhı', tur: 'tezgah' },
];
export const UST = { beyaz: 'Beyaz', ayni: 'Gövdeyle aynı renk' };
export const yerler = (model) => { const h = modelHarfi(model); return YER.filter((y) => !y.m || y.m.includes(h)); };
export const kisiselKaydi = (id) => { try { return JSON.parse(V.ayar[`kisisel:${id}`]?.deger || 'null') || {}; } catch { return {}; } };
export const kisiselYaz = (id, y) => kayitYaz('kisisel:', { ...y, _k: `kisisel:${id}` });
export const secildi = (d) => !!(d && (d.id || d.ral || d.elle));

// Seçimin okunur hâli: { ad, kod, renk, gorsel }; gorsel sitedeki numune fotoğrafının yolu
export function cozum(tur, d) {
  if (!secildi(d)) return null;
  if (d.elle) return { ad: d.elle, kod: '' };
  if (tur === 'govde') {
    if (d.ral) return { ad: `RAL ${d.ral}`, kod: '', renk: RAL.get(d.ral) || '#C9CED3' };
    const g = GOVDE.find((x) => x[0] === d.id); return g ? { ad: g[1], kod: RAL.has(g[0]) ? `RAL ${g[0]}` : '', renk: g[2] } : null;
  }
  if (tur === 'ahsap') { const w = AHSAP.find((x) => x[0] === d.id); return w ? { ad: w[1] || 'Ahşap desen', kod: /^\d/.test(w[0]) ? `GLM ${w[0]}` : '', gorsel: `wood/${w[0]}` } : null; }
  if (tur === 'kumas') { const f = KUMAS.find((x) => x[0] === d.id); return f ? { ad: f[1], kod: f[2], alt: f[4] === 'v' ? 'Vinil' : 'Parà Tempotest kumaş', gorsel: `fab/${f[0]}` } : null; }
  const [l, yol] = { teak: [TEAK, 'teak'], zemin: [ZEMIN, 'floor'], tezgah: [TEZGAH, 'counter'] }[tur], x = l.find((y) => y[0] === d.id);
  return x ? { ad: x[1], kod: /^Z-|^\d/.test(x[0]) ? x[0] : '', gorsel: `${yol}/${x[0]}` } : null;
}
export const govdeRengi = (r) => cozum('govde', r?.govde)?.renk || null;
export const ustRengi = (r) => (r?.govde?.ust === 'ayni' ? govdeRengi(r) : '#F1F2F0');

// Siparişin seçimleri, sayfada ve mektupta görünecek sırayla; teknede olmayanlar girmez. Üst bina, gövdenin hemen ardından ayrı satırdır
export function secimler(s, r = kisiselKaydi(s.id)) {
  const l = [];
  for (const y of yerler(s.model)) {
    const d = r[y.k] || {}, c = cozum(y.tur, d);
    if (d.yok) continue;
    l.push({ ...y, d, c, son: c ? '' : d.son || '' });
    if (y.k === 'govde') l.push({ k: 'ust', ad: 'Üst bina ve güverte', tur: 'ust', d, c: c && d.ust ? { ad: UST[d.ust], kod: '', renk: ustRengi(r) } : null, son: c && d.ust ? '' : d.son || '' });
  }
  return l;
}
export const girildi = (s) => Object.keys(kisiselKaydi(s.id)).some((k) => k !== '_k');

// Değişiklik geçmişinde: ne seçildi
const adlar = (r) => Object.fromEntries(YER.map((y) => [y.k, r?.[y.k]?.yok ? 'bu teknede yok' : [cozum(y.tur, r?.[y.k])?.ad, cozum(y.tur, r?.[y.k])?.kod].filter(Boolean).join(' ')]));
export function secimFarki(tur, o, s) {
  if (tur === 'belge') { const n = s.sayfalar?.length || 0; return n ? `${n} sayfa` : ''; }
  if (tur === 'opsiyon') {
    const ad = (r) => new Map(opsiyonlar({ id: 0 }, r).map((x) => [x.k, x.ad])), a = ad(o), b = ad(s), e = [...b].filter(([k]) => !a.has(k)).map(([, x]) => x), c = [...a].filter(([k]) => !b.has(k)).map(([, x]) => x);
    return [e.length ? `${veBagla(e)} eklendi` : '', c.length ? `${veBagla(c)} çıkarıldı` : '', o.kabin !== s.kabin && s.kabin ? KABIN[s.kabin] : ''].filter(Boolean).join(', ');
  }
  const a = adlar(o), b = adlar(s), l = YER.filter((y) => a[y.k] !== b[y.k]).map((y) => `${y.ad} ${b[y.k] || 'seçimi kaldırıldı'}`);
  if (o.govde?.ust !== s.govde?.ust && s.govde?.ust) l.push(`üst bina ${UST[s.govde.ust].toLocaleLowerCase('tr-TR')}`);
  const g = YER.filter((y) => (o[y.k]?.son || '') !== (s[y.k]?.son || '') && !b[y.k]).map((y) => `${y.ad} son seçim günü`);
  return [...l, ...g].join(', ');
}
