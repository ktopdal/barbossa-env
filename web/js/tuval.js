// Barbossa ERP - pdf.js'teki çizim komutlarının ekran karşılığı: PDF'in aynısı, bir canvas üstünde (önizleme)
import { Yuzey, A4, cozumle, yolOku, kutuYolu } from './pdf.js';

// Aynı yazı tipleri tarayıcıya da bir kez yüklenir
const yuklenen = new Map();
export function yazilariYukle(yuzey) {
  return Promise.all(Object.entries(yuzey.yazilar).map(([k, y]) => {
    if (!yuklenen.has(k)) yuklenen.set(k, new FontFace(`Belge ${k}`, cozumle(y.ttf)).load().then((f) => { document.fonts.add(f); }));
    return yuklenen.get(k);
  }));
}
// yer: sayfaların dizileceği kutu; her sayfa kendi canvas'ına çizilir, artan eski sayfalar bitir() ile kalkar
export class Tuval extends Yuzey {
  constructor(yer, genislik, yazilar = {}) { super(yazilar); this.yer = yer; this.genislik = genislik; this.o = genislik / A4.en; this.no = 0; this.c = document.createElement('canvas').getContext('2d'); }
  sayfa() {
    const t = this.yer.children[this.no++] || this.yer.appendChild(document.createElement('canvas'));
    t.width = Math.round(this.genislik); t.height = Math.round(A4.boy * this.o);
    this.c = t.getContext('2d'); this.c.setTransform(this.o, 0, 0, this.o, 0, 0); this.c.fillStyle = '#FFFFFF'; this.c.fillRect(0, 0, A4.en, A4.boy); return this;
  }
  bitir() { while (this.yer.children.length > this.no) this.yer.lastElementChild.remove(); }
  resimEkle(ad, r) { this.resimler[ad] = r; }
  yaz(x, y, metin, boy, { kalin = false, yazi = kalin, r = '#14222E', sag = false, orta = false, aralik = 0 } = {}) {
    const g = this.harfDizi(metin, yazi), c = this.c;
    if (!g.length) return;
    const e = sag || orta ? this.en(metin, boy, yazi, aralik) : 0;
    c.font = `${boy}px "Belge ${typeof yazi === 'string' ? yazi : yazi ? 'kalin' : 'normal'}"`; c.fillStyle = r; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    let k = sag ? x - e : orta ? x - e / 2 : x;
    if (!aralik && !g.some((h) => h[3])) { c.fillText(g.map((h) => h[0]).join(''), k, y); return; }
    for (const h of g) { c.fillText(h[0], k, y); k += (h[2] + h[3]) * boy / 1000 + aralik; }
  }
  dolgu(x, y, en, boy, r) { this.c.fillStyle = r; this.c.fillRect(x, y, en, boy); }
  cerceve(x, y, en, boy, r, kalinlik = 0.6) { this.c.strokeStyle = r; this.c.lineWidth = kalinlik; this.c.strokeRect(x, y, en, boy); }
  izle(d, x, y, k) {
    const c = this.c, f = (n) => n.map((v, i) => (i % 2 ? y : x) + v * k);
    c.beginPath();
    for (const [h, n] of yolOku(d)) { if (h === 'Z') c.closePath(); else c[{ M: 'moveTo', L: 'lineTo', C: 'bezierCurveTo', Q: 'quadraticCurveTo' }[h]](...f(n)); }
  }
  yol(d, { x = 0, y = 0, k = 1, dolgu, cizgi, kalinlik = 0.6, kesik, tek = false } = {}) {
    const c = this.c;
    this.izle(d, x, y, k);
    if (dolgu) { c.fillStyle = dolgu; c.fill(tek ? 'evenodd' : 'nonzero'); }
    if (cizgi) { c.strokeStyle = cizgi; c.lineWidth = kalinlik; c.lineJoin = c.lineCap = 'round'; c.setLineDash(kesik || []); c.stroke(); c.setLineDash([]); }
  }
  resimCiz(ad, x, y, en, boy, { yaricap = 0 } = {}) {
    const r = this.resimler[ad], c = this.c;
    if (!r?.oge) return;
    const o = Math.max(en / r.en, boy / r.boy), w = r.en * o, h = r.boy * o;
    c.save(); this.izle(kutuYolu(x, y, en, boy, yaricap), 0, 0, 1); c.clip();
    c.imageSmoothingQuality = 'high'; c.drawImage(r.oge, x - (w - en) / 2, y - (h - boy) / 2, w, h); c.restore();
  }
}
