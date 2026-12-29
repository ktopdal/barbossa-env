// Barbossa ERP - küçük PDF yazıcı: gömülü Barlow yazı tipi (Türkçe karakterler), çizgi, dolgu, tek JPEG
// Ölçüler punto, başlangıç noktası sayfanın sol üst köşesi.
import { YAZI } from './pdf-yazi.js';

export const A4 = { en: 595.28, boy: 841.89 };
const YAZ = { normal: 'F1', kalin: 'F2' };
const harfler = Object.fromEntries(Object.entries(YAZI).map(([k, y]) => [k, new Map([...y.harf].map((h, i) => [h, [y.gid[i], y.en[i]]]))]));
// Yazı tipinde olmayan işaretler
const YERINE = { '⅓': '1/3', '⅔': '2/3', '→': '-', '←': '-', '\t': ' ', '\u00A0': ' ', '\u202F': ' ', '‑': '-', '‐': '-', '✓': '+' };
const temiz = (s) => [...String(s ?? '').normalize('NFC')].map((c) => YERINE[c] ?? c).join('');
const say = (n) => String(Math.round(n * 100) / 100);
const renk = (r) => [1, 3, 5].map((i) => say(parseInt(r.slice(i, i + 2), 16) / 255)).join(' ');
const hex4 = (n) => n.toString(16).padStart(4, '0');
const cozumle = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0));

export class Pdf {
  constructor({ baslik = '', resim = null } = {}) { this.baslik = baslik; this.resim = resim; this.sayfalar = []; }
  sayfa() { this.s = []; this.sayfalar.push(this.s); return this; }
  glif(metin, kalin) { const m = harfler[kalin ? 'kalin' : 'normal']; return [...temiz(metin)].map((c) => m.get(c) || (c.codePointAt(0) > 0x2000 ? null : m.get('?'))).filter(Boolean); }
  en(metin, boy, kalin = false) { return this.glif(metin, kalin).reduce((t, g) => t + g[1], 0) * boy / 1000; }
  // y: yazının taban çizgisi; sag: x sağ kenardır
  yaz(x, y, metin, boy, { kalin = false, r = '#14222E', sag = false } = {}) {
    const g = this.glif(metin, kalin);
    if (g.length) this.s.push(`BT /${YAZ[kalin ? 'kalin' : 'normal']} ${say(boy)} Tf ${renk(r)} rg 1 0 0 1 ${say(sag ? x - this.en(metin, boy, kalin) : x)} ${say(A4.boy - y)} Tm <${g.map((k) => hex4(k[0])).join('')}> Tj ET`);
  }
  dolgu(x, y, en, boy, r) { this.s.push(`${renk(r)} rg ${say(x)} ${say(A4.boy - y - boy)} ${say(en)} ${say(boy)} re f`); }
  cerceve(x, y, en, boy, r, kalinlik = 0.6) { this.s.push(`${renk(r)} RG ${say(kalinlik)} w ${say(x)} ${say(A4.boy - y - boy)} ${say(en)} ${say(boy)} re S`); }
  resimKoy(x, y, en, boy) { if (this.resim) this.s.push(`q ${say(en)} 0 0 ${say(boy)} ${say(x)} ${say(A4.boy - y - boy)} cm /Im1 Do Q`); }
  // Verilen genişliğe sığan satırlar; tek başına sığmayan kelime bölünür
  satirlar(metin, genislik, boy, kalin = false) {
    const l = [];
    for (const parca of temiz(metin).split('\n')) {
      let s = '';
      for (let k of parca.split(/ +/)) {
        if (s && this.en(`${s} ${k}`, boy, kalin) <= genislik) { s += ' ' + k; continue; }
        if (s) l.push(s);
        while (this.en(k, boy, kalin) > genislik && k.length > 1) {
          let n = k.length - 1;
          while (n > 1 && this.en(k.slice(0, n), boy, kalin) > genislik) n--;
          l.push(k.slice(0, n)); k = k.slice(n);
        }
        s = k;
      }
      l.push(s);
    }
    return l;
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
    // 1 katalog, 2 sayfalar, 3 bilgi, 4 resim, 5-9 ve 10-14 yazı tipleri, sonra sayfa + içerik çiftleri
    const ilk = 15, sayfaNo = this.sayfalar.map((_, i) => ilk + i * 2);
    nesne(1, '<< /Type /Catalog /Pages 2 0 R /Lang (tr-TR) /ViewerPreferences << /DisplayDocTitle true >> >>');
    nesne(2, `<< /Type /Pages /Count ${sayfaNo.length} /Kids [${sayfaNo.map((s) => `${s} 0 R`).join(' ')}] >>`);
    const t = new Date(), iki = (x) => String(x).padStart(2, '0');
    nesne(3, `<< /Title <FEFF${[...this.baslik].map((c) => hex4(c.charCodeAt(0))).join('')}> /Creator (Barbossa ERP) /CreationDate (D:${t.getFullYear()}${iki(t.getMonth() + 1)}${iki(t.getDate())}${iki(t.getHours())}${iki(t.getMinutes())}${iki(t.getSeconds())}) >>`);
    if (this.resim) nesne(4, `/Type /XObject /Subtype /Image /Width ${this.resim.en} /Height ${this.resim.boy} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`, this.resim.veri);
    else nesne(4, 'null');
    Object.keys(YAZ).forEach((k, i) => {
      const y = YAZI[k], b = 5 + i * 5, ttf = cozumle(y.ttf);
      nesne(b, `<< /Type /Font /Subtype /Type0 /BaseFont /${y.ad} /Encoding /Identity-H /DescendantFonts [${b + 1} 0 R] /ToUnicode ${b + 4} 0 R >>`);
      nesne(b + 1, `<< /Type /Font /Subtype /CIDFontType2 /BaseFont /${y.ad} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${b + 2} 0 R /DW 500 /W [${y.gid.map((g, j) => `${g} [${y.en[j]}]`).join(' ')}] /CIDToGIDMap /Identity >>`);
      nesne(b + 2, `<< /Type /FontDescriptor /FontName /${y.ad} /Flags 32 /FontBBox [${y.kutu.join(' ')}] /ItalicAngle 0 /Ascent ${y.ust} /Descent ${y.alt} /CapHeight ${y.buyuk} /StemV ${y.kalinlik} /FontFile2 ${b + 3} 0 R >>`);
      nesne(b + 3, `/Length1 ${ttf.length}`, ttf);
      const cift = [...y.harf].map((h, j) => `<${hex4(y.gid[j])}> <${hex4(h.charCodeAt(0))}>`), obek = [];
      for (let j = 0; j < cift.length; j += 100) obek.push(`${Math.min(100, cift.length - j)} beginbfchar\n${cift.slice(j, j + 100).join('\n')}\nendbfchar`);
      nesne(b + 4, '', enc.encode(`/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n${obek.join('\n')}\nendcmap\nCMapName currentdict /CMap defineresource pop\nend\nend`));
    });
    this.sayfalar.forEach((s, i) => {
      nesne(ilk + i * 2, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4.en} ${A4.boy}] /Resources << /Font << /F1 5 0 R /F2 10 0 R >>${this.resim ? ' /XObject << /Im1 4 0 R >>' : ''} >> /Contents ${ilk + i * 2 + 1} 0 R >>`);
      nesne(ilk + i * 2 + 1, '', enc.encode(s.join('\n')));
    });
    const xref = n;
    ekle(`xref\n0 ${yer.length}\n0000000000 65535 f \n${yer.slice(1).map((y) => String(y).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${yer.length} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(parca, { type: 'application/pdf' });
  }
}
