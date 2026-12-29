// Barbossa ERP - küçük PDF yazıcı: gömülü Barlow yazı tipi (Türkçe karakterler), çizgi, dolgu, eğri, JPEG
// Ölçüler punto, başlangıç noktası sayfanın sol üst köşesi. Aynı çizim komutları ekranda da çalışır (tuval.js).
import { YAZI } from './pdf-yazi.js';

export const A4 = { en: 595.28, boy: 841.89 };
// Yazı tipinde olmayan işaretler
const YERINE = { '⅓': '1/3', '⅔': '2/3', '→': '-', '←': '-', '\t': ' ', '\u00A0': ' ', '\u202F': ' ', '‑': '-', '‐': '-', '✓': '+' };
export const temiz = (s) => [...String(s ?? '').normalize('NFC')].map((c) => YERINE[c] ?? c).join('');
const say = (n) => String(Math.round(n * 100) / 100);
const renk = (r) => [1, 3, 5].map((i) => String(Math.round(parseInt(r.slice(i, i + 2), 16) / 255 * 1e4) / 1e4)).join(' ');
const hex4 = (n) => n.toString(16).padStart(4, '0');
export const cozumle = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
const yaziAdi = (k) => (typeof k === 'string' ? k : k ? 'kalin' : 'normal');

// Yol: M, L, C, Q, Z (mutlak). Okunan yol saklanır, sonuç [[harf, sayılar], …]
const yollar = new Map();
export function yolOku(d) {
  if (!yollar.has(d)) yollar.set(d, [...d.matchAll(/([MLCQZ])([^MLCQZ]*)/g)].map(([, h, s]) => [h, (s.match(/-?\d*\.?\d+/g) || []).map(Number)]));
  return yollar.get(d);
}
export function kutuYolu(x, y, en, boy, r) {
  r = Math.min(r, en / 2, boy / 2); const k = r * 0.5523, a = x + en, b = y + boy, f = (...n) => n.map((v) => Math.round(v * 1000) / 1000).join(' ');
  return r <= 0 ? `M${f(x, y)}L${f(a, y)}L${f(a, b)}L${f(x, b)}Z` : `M${f(x + r, y)}L${f(a - r, y)}C${f(a - r + k, y, a, y + r - k, a, y + r)}L${f(a, b - r)}C${f(a, b - r + k, a - r + k, b, a - r, b)}L${f(x + r, b)}C${f(x + r - k, b, x, b - r + k, x, b - r)}L${f(x, y + r)}C${f(x, y + r - k, x + r - k, y, x + r, y)}Z`;
}

// PDF ile ekran çiziminin ortak yanı: harf genişlikleri, satır bölme, hazır biçimler
export class Yuzey {
  constructor(yazilar = {}) {
    this.yazilar = { ...YAZI, ...yazilar }; this.resimler = {};
    this.harfler = Object.fromEntries(Object.entries(this.yazilar).map(([k, y]) => [k, new Map([...y.harf].map((h, i) => [h, [y.gid[i], y.en[i]]]))]));
    this.kern = Object.fromEntries(Object.entries(this.yazilar).filter(([, y]) => y.kern).map(([k, y]) => [k, new Map(y.kern.split(' ').map((x) => { const h = [...x]; return [h[0] + h[1], Number(h.slice(2).join(''))]; }))]));
  }
  // [[harf, sıra no, genişlik, sonraki harfe düzeltme], …]
  harfDizi(metin, yazi) {
    const a = yaziAdi(yazi), m = this.harfler[a], k = this.kern[a], l = [...temiz(metin)].map((c) => { const g = m.get(c); return g ? [c, ...g, 0] : c.codePointAt(0) > 0x2000 ? null : ['?', ...m.get('?'), 0]; }).filter(Boolean);
    if (k) for (let i = 0; i < l.length - 1; i++) l[i][3] = k.get(l[i][0] + l[i + 1][0]) || 0;
    return l;
  }
  glif(metin, yazi) { return this.harfDizi(metin, yazi).map((x) => [x[1], x[2]]); }
  en(metin, boy, yazi = false, aralik = 0) { const l = this.harfDizi(metin, yazi); return l.reduce((t, g) => t + g[2] + g[3], 0) * boy / 1000 + aralik * Math.max(0, l.length - 1); }
  // Genişliğe sığana kadar küçülen punto
  sigan(metin, boy, genislik, yazi = false, enAz = 5) { const e = this.en(metin, boy, yazi); return e <= genislik ? boy : Math.max(enAz, boy * genislik / e); }
  // Verilen genişliğe sığan satırlar; tek başına sığmayan kelime bölünür
  satirlar(metin, genislik, boy, yazi = false) {
    const l = [];
    for (const parca of temiz(metin).split('\n')) {
      let s = '';
      for (let k of parca.split(/ +/)) {
        if (s && this.en(`${s} ${k}`, boy, yazi) <= genislik) { s += ' ' + k; continue; }
        if (s) l.push(s);
        while (this.en(k, boy, yazi) > genislik && k.length > 1) {
          let n = k.length - 1;
          while (n > 1 && this.en(k.slice(0, n), boy, yazi) > genislik) n--;
          l.push(k.slice(0, n)); k = k.slice(n);
        }
        s = k;
      }
      l.push(s);
    }
    return l;
  }
  kutu(x, y, en, boy, { dolgu, cizgi, kalinlik = 0.6, yaricap = 0 } = {}) { this.yol(kutuYolu(x, y, en, boy, yaricap), { dolgu, cizgi, kalinlik }); }
  daire(x, y, r, o = {}) { this.kutu(x - r, y - r, 2 * r, 2 * r, { ...o, yaricap: r }); }
  cizgi(x1, y1, x2, y2, r, kalinlik = 0.6, kesik = null) { this.yol(`M${x1} ${y1}L${x2} ${y2}`, { cizgi: r, kalinlik, kesik }); }
}

export class Pdf extends Yuzey {
  constructor({ baslik = '', resim = null, yazilar = {} } = {}) { super(yazilar); this.baslik = baslik; this.sayfalar = []; this.resim = resim; if (resim) this.resimEkle('resim', resim); }
  sayfa() { this.s = []; this.sayfalar.push(this.s); return this; }
  resimEkle(ad, r) { this.resimler[ad] = r; }
  // y: yazının taban çizgisi; sag: x sağ kenardır, orta: x ortadır
  yaz(x, y, metin, boy, { kalin = false, yazi = kalin, r = '#14222E', sag = false, orta = false, aralik = 0 } = {}) {
    const g = this.harfDizi(metin, yazi), a = yaziAdi(yazi);
    if (!g.length) return;
    const e = sag || orta ? this.en(metin, boy, yazi, aralik) : 0, kern = g.some((k) => k[3]);
    const govde = kern ? `[${g.map((k) => `<${hex4(k[1])}>${k[3] ? ` ${-k[3]} ` : ''}`).join('')}] TJ` : `<${g.map((k) => hex4(k[1])).join('')}> Tj`;
    this.s.push(`BT /F${1 + Object.keys(this.yazilar).indexOf(a)} ${say(boy)} Tf ${aralik ? `${say(aralik)} Tc ` : ''}${renk(r)} rg 1 0 0 1 ${say(sag ? x - e : orta ? x - e / 2 : x)} ${say(A4.boy - y)} Tm ${govde}${aralik ? ' 0 Tc' : ''} ET`);
  }
  dolgu(x, y, en, boy, r) { this.s.push(`${renk(r)} rg ${say(x)} ${say(A4.boy - y - boy)} ${say(en)} ${say(boy)} re f`); }
  cerceve(x, y, en, boy, r, kalinlik = 0.6) { this.s.push(`${renk(r)} RG ${say(kalinlik)} w ${say(x)} ${say(A4.boy - y - boy)} ${say(en)} ${say(boy)} re S`); }
  yolMetni(d, x, y, k) {
    const X = (v) => say(x + v * k), Y = (v) => say(A4.boy - y - v * k);
    let px = 0, py = 0;
    return yolOku(d).map(([h, n]) => {
      if (h === 'Z') return 'h';
      if (h === 'Q') { const [a, b, c, e] = n, r = `${X(px + (a - px) * 2 / 3)} ${Y(py + (b - py) * 2 / 3)} ${X(c + (a - c) * 2 / 3)} ${Y(e + (b - e) * 2 / 3)} ${X(c)} ${Y(e)} c`; px = c; py = e; return r; }
      px = n[n.length - 2]; py = n[n.length - 1];
      return h === 'C' ? `${X(n[0])} ${Y(n[1])} ${X(n[2])} ${Y(n[3])} ${X(n[4])} ${Y(n[5])} c` : `${X(n[0])} ${Y(n[1])} ${h === 'M' ? 'm' : 'l'}`;
    }).join(' ');
  }
  // x, y, k: yolun yeri ve ölçeği; tek: iç içe yollarda delik (tek-çift kuralı)
  yol(d, { x = 0, y = 0, k = 1, dolgu, cizgi, kalinlik = 0.6, kesik, tek = false } = {}) {
    const bitir = dolgu && cizgi ? (tek ? 'B*' : 'B') : dolgu ? (tek ? 'f*' : 'f') : 'S';
    this.s.push(`${dolgu ? `${renk(dolgu)} rg ` : ''}${cizgi ? `${renk(cizgi)} RG ${say(kalinlik)} w 1 j 1 J ${kesik ? `[${kesik.join(' ')}] 0 d ` : ''}` : ''}${this.yolMetni(d, x, y, k)} ${bitir}${cizgi && kesik ? ' [] 0 d' : ''}`);
  }
  resimKoy(x, y, en, boy) { if (this.resim) this.resimCiz('resim', x, y, en, boy); }
  // Kutuyu bütünüyle kaplar; taşan kenar kırpılır
  resimCiz(ad, x, y, en, boy, { yaricap = 0 } = {}) {
    const r = this.resimler[ad], no = 1 + Object.keys(this.resimler).indexOf(ad);
    if (!r) return;
    const o = Math.max(en / r.en, boy / r.boy), w = r.en * o, h = r.boy * o, kirp = yaricap || Math.abs(w - en) > 0.3 || Math.abs(h - boy) > 0.3;
    this.s.push(`q ${kirp ? `${this.yolMetni(kutuYolu(x, y, en, boy, yaricap), 0, 0, 1)} W n ` : ''}${say(w)} 0 0 ${say(h)} ${say(x - (w - en) / 2)} ${say(A4.boy - y - boy - (h - boy) / 2)} cm /Im${no} Do Q`);
  }

  blob() {
    const enc = new TextEncoder(), parca = [], yer = [];
    let n = 0;
    const ekle = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; parca.push(b); n += b.length; };
    const nesne = (no, govde, akis) => {
      yer[no] = n;
      if (akis) { ekle(`${no} 0 obj\n<< ${govde} /Length ${akis.length} >>\nstream\n`); ekle(akis); ekle('\nendstream\nendobj\n'); } else ekle(`${no} 0 obj\n${govde}\nendobj\n`);
    };
    ekle('%PDF-1.7\n'); ekle(Uint8Array.of(37, 226, 227, 207, 211, 10));
    // 1 katalog, 2 sayfalar, 3 bilgi; her yazı tipine beş nesne, resimler, sonra sayfa + içerik çiftleri
    const yazilar = Object.values(this.yazilar), resimler = Object.values(this.resimler), resimNo = 4 + yazilar.length * 5, ilk = resimNo + resimler.length, sayfaNo = this.sayfalar.map((_, i) => ilk + i * 2);
    nesne(1, '<< /Type /Catalog /Pages 2 0 R /Lang (tr-TR) /ViewerPreferences << /DisplayDocTitle true >> >>');
    nesne(2, `<< /Type /Pages /Count ${sayfaNo.length} /Kids [${sayfaNo.map((s) => `${s} 0 R`).join(' ')}] >>`);
    const t = new Date(), iki = (x) => String(x).padStart(2, '0');
    nesne(3, `<< /Title <FEFF${[...this.baslik].map((c) => hex4(c.charCodeAt(0))).join('')}> /Creator (Barbossa ERP) /CreationDate (D:${t.getFullYear()}${iki(t.getMonth() + 1)}${iki(t.getDate())}${iki(t.getHours())}${iki(t.getMinutes())}${iki(t.getSeconds())}) >>`);
    yazilar.forEach((y, i) => {
      const b = 4 + i * 5, ttf = cozumle(y.ttf);
      nesne(b, `<< /Type /Font /Subtype /Type0 /BaseFont /${y.ad} /Encoding /Identity-H /DescendantFonts [${b + 1} 0 R] /ToUnicode ${b + 4} 0 R >>`);
      nesne(b + 1, `<< /Type /Font /Subtype /CIDFontType2 /BaseFont /${y.ad} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${b + 2} 0 R /DW 500 /W [${y.gid.map((g, j) => `${g} [${y.en[j]}]`).join(' ')}] /CIDToGIDMap /Identity >>`);
      nesne(b + 2, `<< /Type /FontDescriptor /FontName /${y.ad} /Flags 32 /FontBBox [${y.kutu.join(' ')}] /ItalicAngle 0 /Ascent ${y.ust} /Descent ${y.alt} /CapHeight ${y.buyuk} /StemV ${y.kalinlik} /FontFile2 ${b + 3} 0 R >>`);
      nesne(b + 3, `/Length1 ${ttf.length}`, ttf);
      const cift = [...y.harf].map((h, j) => `<${hex4(y.gid[j])}> <${hex4(h.charCodeAt(0))}>`), obek = [];
      for (let j = 0; j < cift.length; j += 100) obek.push(`${Math.min(100, cift.length - j)} beginbfchar\n${cift.slice(j, j + 100).join('\n')}\nendbfchar`);
      nesne(b + 4, '', enc.encode(`/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n${obek.join('\n')}\nendcmap\nCMapName currentdict /CMap defineresource pop\nend\nend`));
    });
    resimler.forEach((r, i) => nesne(resimNo + i, `/Type /XObject /Subtype /Image /Width ${r.en} /Height ${r.boy} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`, r.veri));
    const kaynak = `/Font << ${yazilar.map((_, i) => `/F${i + 1} ${4 + i * 5} 0 R`).join(' ')} >>${resimler.length ? ` /XObject << ${resimler.map((_, i) => `/Im${i + 1} ${resimNo + i} 0 R`).join(' ')} >>` : ''}`;
    this.sayfalar.forEach((s, i) => {
      nesne(ilk + i * 2, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4.en} ${A4.boy}] /Resources << ${kaynak} >> /Contents ${ilk + i * 2 + 1} 0 R >>`);
      nesne(ilk + i * 2 + 1, '', enc.encode(s.join('\n')));
    });
    const xref = n;
    ekle(`xref\n0 ${yer.length}\n0000000000 65535 f \n${yer.slice(1).map((y) => String(y).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${yer.length} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(parca, { type: 'application/pdf' });
  }
}
