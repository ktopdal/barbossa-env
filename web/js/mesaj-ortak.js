// Barbossa ERP - Mesajlar'ın ortak parçaları: simgeler, kanallar, zaman yazımı, metin biçimi, küçük pencereler, çizim yardımcısı
import { $, esc, ikon, modal, sade } from './ortak.js';
import { AYLAR } from './veri.js';

// ------------------------------------------------------------------ simgeler (ikon.js ile aynı el: 24 x 24, çizgi)
const Y = {
  yildiz: '<path d="M12 3.9l2.5 5.1 5.6.8-4 4 .9 5.6-5-2.7-5 2.7.9-5.6-4-4 5.6-.8z"/>',
  saat: '<circle cx="12" cy="12" r="8"/><path d="M12 7.6V12l3 2"/>',
  mikrofon: '<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0"/><path d="M12 18v2.7"/>',
  atac: '<path d="M19.3 11.4l-7.6 7.6a4.6 4.6 0 0 1-6.5-6.5l8.2-8.2a3.1 3.1 0 0 1 4.4 4.4l-8.2 8.2a1.5 1.5 0 0 1-2.2-2.1l7.1-7.2"/>',
  oynat: '<path d="M8.5 5.6L18.8 12 8.5 18.4z" fill="currentColor"/>',
  durdur: '<path d="M8.7 6.3v11.4M15.3 6.3v11.4" stroke-width="3.2"/>',
  konum: '<path d="M12 20.7s6.4-5.8 6.4-10.9a6.4 6.4 0 0 0-12.8 0c0 5.1 6.4 10.9 6.4 10.9z"/><circle cx="12" cy="9.8" r="2.3"/>',
  tik: '<path d="M6 12.8l4 4L18.5 8"/>',
  ciftTik: '<path d="M2.6 12.9l4 4 8.5-8.8"/><path d="M11.2 16.2l.7.7 8.5-8.8"/>',
  etiket: '<path d="M4 5.5v5.8a1.6 1.6 0 0 0 .5 1.1l7.9 7.9a1.6 1.6 0 0 0 2.3 0l5.6-5.6a1.6 1.6 0 0 0 0-2.3l-7.9-7.9A1.6 1.6 0 0 0 11.3 4H5.5A1.5 1.5 0 0 0 4 5.5z"/><path d="M8.3 8.3h.01" stroke-width="2.8"/>',
  paket: '<path d="M13.2 3.5L5.6 13.4h5.6l-1 7.1 7.8-10.3h-5.7z"/>',
  sablon: '<path d="M6 3.5h8l4.5 4.5v12.5H6z"/><path d="M14 3.5V8h4.5"/><path d="M9 14.2l2.2 2.2 4-4.3"/>',
  not: '<path d="M5.8 4.5h12.4a1.3 1.3 0 0 1 1.3 1.3V14L14 19.5H5.8a1.3 1.3 0 0 1-1.3-1.3V5.8a1.3 1.3 0 0 1 1.3-1.3z"/><path d="M19.3 14h-4a1.3 1.3 0 0 0-1.3 1.3v4"/><path d="M8.2 9h7.6M8.2 12.5h4"/>',
  sec: '<path d="M3.8 6.8l1.6 1.6L8.6 5M3.8 16.3l1.6 1.6 3.2-3.4"/><path d="M12.5 7h8M12.5 16.5h8"/>',
  suz: '<path d="M4 6.5h16M7 12h10M10 17.5h4"/>',
  daha: '<path d="M6 12h.01M12 12h.01M18 12h.01" stroke-width="2.9"/>',
  kapa: '<circle cx="12" cy="12" r="8.3"/><path d="M8.2 12.3l2.7 2.7 5-5.3"/>',
  bag: '<path d="M10 13.8a3.9 3.9 0 0 0 5.6 0l3-3A3.9 3.9 0 0 0 13 5.2l-1 1"/><path d="M14 10.2a3.9 3.9 0 0 0-5.6 0l-3 3a3.9 3.9 0 0 0 5.6 5.6l1-1"/>',
  gulen: '<circle cx="12" cy="12" r="8.3"/><path d="M8.3 14.2c.9 1.3 2.2 1.9 3.7 1.9s2.8-.6 3.7-1.9"/><path d="M9.2 9.8h.01M14.8 9.8h.01" stroke-width="2.6"/>',
  reklam: '<path d="M4 10.2v3.6a1.2 1.2 0 0 0 1.2 1.2h2.5l7.3 3.8V5.2L7.7 9H5.2A1.2 1.2 0 0 0 4 10.2z"/><path d="M18.2 9.3a4 4 0 0 1 0 5.4"/><path d="M8 15v4.2h2.4v-2.9"/>',
  tut: '<path d="M9 6.5h.01M15 6.5h.01M9 12h.01M15 12h.01M9 17.5h.01M15 17.5h.01" stroke-width="2.7"/>',
  video: '<rect x="3.3" y="6" width="12.4" height="12" rx="2"/><path d="M15.7 10.6l5-2.9v8.6l-5-2.9z"/>',
  yazi: '<path d="M5 6.5h14M5 11h14M5 15.5h8.5"/>',
  kisiArti: '<circle cx="10" cy="8" r="3.4"/><path d="M3.8 19.5c.2-3.3 2.8-5.4 6.2-5.4 1.3 0 2.5.3 3.5.9"/><path d="M17.6 14.3v6.2M14.5 17.4h6.2"/>',
  kisi: '<circle cx="12" cy="8.2" r="3.6"/><path d="M5 20c.3-3.6 3.1-5.8 7-5.8s6.7 2.2 7 5.8"/>',
  yanit: '<path d="M9.3 6L4.5 10.8l4.8 4.8"/><path d="M4.5 10.8H14a5.5 5.5 0 0 1 5.5 5.5V18"/>',
  yazSimge: '<path d="M12 20h8"/><path d="M4.5 19.5l1-4L15.6 5.4a2 2 0 0 1 2.9 2.9L8.5 18.5z"/>',
  sessiz: '<path d="M6 16.5V11a6 6 0 0 1 9.4-4.9M18 11v5.5l1.8 1.8H8"/><path d="M12 5V3.3M9.8 20.7h4.4M4 4l16 16"/>',
  yuru: '<path d="M4 12h15M13.5 6.5L19 12l-5.5 5.5"/>',
};
export const im = (ad, boy = 18) => (Y[ad] ? `<svg class="ik" viewBox="0 0 24 24" width="${boy}" height="${boy}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${Y[ad]}</svg>` : ikon(ad, boy));

// ------------------------------------------------------------------ kanallar
// sinir: tek mesaja sığan yazı. Instagram harf değil bayt sayar (ş, ğ, ı ikişer bayttır)
export const KANAL = {
  wa: { ad: 'WhatsApp', kisa: 'WA', sinir: 4096 },
  ig: { ad: 'Instagram', kisa: 'IG', sinir: 1000, bayt: true },
  fb: { ad: 'Facebook', kisa: 'FB', sinir: 2000 },
};
export const rozetK = (k) => `<i class="mj-k ${k}" aria-label="${KANAL[k].ad}">${KANAL[k].kisa}</i>`;

// ------------------------------------------------------------------ kişi simgesi
const harfler = (ad) => { const p = String(ad).replace(/^@/, '').split(/[\s._-]+/).map((x) => x.replace(/[^\p{L}]/gu, '')).filter(Boolean); return ((p[0]?.[0] || '?') + (p[1]?.[0] || (p.length < 2 ? p[0]?.[1] || '' : ''))).toLocaleUpperCase('tr-TR'); };
const ton = (ad) => [...sade(ad)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % 6;
export const av = (ad, kanal = '', sinif = '') => `<span class="mj-av t${ton(ad)} ${sinif}" aria-hidden="true">${harfler(ad)}${kanal ? rozetK(kanal) : ''}</span>`;

// ------------------------------------------------------------------ zaman
const GUNLER = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const iki = (n) => String(n).padStart(2, '0');
export const saatYaz = (z) => { const d = new Date(z); return `${iki(d.getHours())}:${iki(d.getMinutes())}`; };
const gunFarki = (z, s = Date.now()) => { const g = (x) => { const d = new Date(x); d.setHours(0, 0, 0, 0); return d; }; return Math.round((g(s) - g(z)) / 864e5); };
const gunAdi = (z) => { const d = new Date(z); return `${d.getDate()} ${AYLAR[d.getMonth()]}${Math.abs(Date.now() - z) < 2e10 ? '' : ' ' + d.getFullYear()}`; };
export const listeZaman = (z) => { const f = gunFarki(z); return f === 0 ? saatYaz(z) : f === 1 ? `dün ${saatYaz(z)}` : f < 7 ? GUNLER[new Date(z).getDay()] : gunAdi(z); };
export const gunBaslik = (z) => { const f = gunFarki(z); return f === 0 ? 'Bugün' : f === 1 ? 'Dün' : `${gunAdi(z)}${f < 7 ? ', ' + GUNLER[new Date(z).getDay()] : ''}`; };
// İleri bir zaman: bugün 18:00, yarın 09:00, 5 Ocak 09:00
// Saat kutusu: tarayıcının dili İngilizceyse kendi kutusu "10:00 PM" yazıyor, bu hep 24 saatlik
export const saatSec = (deger, adim, ek = '') => `<select ${ek}>${Array.from({ length: 1440 / adim }, (_, i) => `${iki(Math.floor((i * adim) / 60))}:${iki((i * adim) % 60)}`).map((s) => `<option${s === deger ? ' selected' : ''}>${s}</option>`).join('')}</select>`;
export const ileriZaman = (z) => { const f = -gunFarki(z); return `${f === 0 ? 'bugün' : f === 1 ? 'yarın' : gunAdi(z)} ${saatYaz(z)}`; };
export const tamZaman = (z) => `${gunBaslik(z)} ${saatYaz(z)}`;
export const sureYaz = (ms, kisa) => { const d = Math.max(0, Math.floor(ms / 6e4)), s = Math.floor(d / 60), g = Math.floor(s / 24); return g >= 2 ? `${g} gün` : s ? `${s} sa${d % 60 && !kisa ? ` ${d % 60} dk` : ''}` : `${d} dk`; };
export const uzanti = (ad) => (/\.([a-z0-9]{2,5})$/i.exec(ad || '')?.[1] || 'dosya').toLocaleUpperCase('en');
export const sn = (n) => `${Math.floor(n / 60)}:${iki(Math.floor(n % 60))}`;

// ------------------------------------------------------------------ yazı
const KALIN = /\*(?=\S)([^*\n]*?\S)\*/g, CIZIK = /~(?=\S)([^~\n]*?\S)~/g, EGIK = /(^|[\s(])_(?=\S)([^_\n]*?\S)_(?=$|[\s.,;:!?)])/gm;
// Instagram ve Facebook *kalın* yazıyı bilmez, yıldızlar olduğu gibi görünür: gönderilmeden temizlenir
export const kanalMetni = (t, k) => (k === 'wa' ? t : t.replace(KALIN, '$1').replace(CIZIK, '$1').replace(/^\s*\*\s+/gm, '• ').replace(/^\*(?=\S)/gm, '').replace(/(\S)\*(?=[\s.,;:!?]|$)/gm, '$1'));
export const metinHtml = (t) => esc(t).replace(KALIN, '<b>$1</b>').replace(CIZIK, '<s>$1</s>').replace(EGIK, '$1<i>$2</i>').replace(/^\s*[*-]\s+/gm, '• ')
  .replace(/(^|[\s(])((?:https?:\/\/|www\.)[^\s<]+|barbossa\.com\.tr\/[^\s<]+)/g, (_, o, u) => `${o}<a href="${/^https?:/.test(u) ? u : 'https://' + u}" target="_blank" rel="noopener">${u.replace(/^https?:\/\//, '')}</a>`);
export const duzMetin = (t) => kanalMetni(t || '', 'ig').replace(/\s+/g, ' ').trim();
const bayt = (s) => new TextEncoder().encode(s).length;
export const boyu = (t, k) => (KANAL[k].bayt ? bayt(t) : t.length);
// Uzun yazı kanalın sınırına göre, satır ve cümle bölünmeden parçalanır
export function bol(metin, k) {
  const { sinir } = KANAL[k], sigar = (s) => boyu(s, k) <= sinir;
  if (sigar(metin)) return [metin];
  const cikti = [];
  let p = '';
  const ekle = (parca, ara) => { const y = p ? p + ara + parca : parca; if (sigar(y)) { p = y; return; } if (p.trim()) cikti.push(p.trim()); p = parca; };
  for (const s of metin.split('\n')) {
    if (sigar(s)) { ekle(s, '\n'); continue; }
    s.split(/([.!?]\s+)/).reduce((l, x, i) => { if (i % 2) l[l.length - 1] += x.trimEnd(); else l.push(x); return l; }, []).forEach((c, i) => { if (sigar(c)) ekle(c, i ? ' ' : '\n'); else c.split(' ').forEach((w) => ekle(w, ' ')); });
  }
  if (p.trim()) cikti.push(p.trim());
  return cikti;
}
export const TEL = /(?:\+?90[\s.-]?|0)?5\d{2}[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}(?!\d)/;

// ------------------------------------------------------------------ çizim
export const darEkran = () => matchMedia('(max-width: 959px)').matches;
const sakin = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// Yalnız değişen parça yeniden çizilir: fotoğraf titremez, yarım yazı ve kaydırma yeri bozulmaz. l: [anahtar, html]
// kay: yeri değişen satır yeni yerine kayarak gider; kur: yeni çizilen parçaya bir kez uygulanır
export function yamala(kok, l, { kay = false, kur } = {}) {
  const eski = new Map([...kok.children].map((e) => [e._k, e])), ilk = !kok._cizildi, once = kay && !ilk && !sakin() ? new Map([...kok.children].map((e) => [e._k, e.getBoundingClientRect().top])) : null;
  kok._cizildi = true;
  let sonraki = kok.firstElementChild;
  for (const [k, h] of l) {
    let e = eski.get(k);
    if (!e || e._h !== h) {
      const t = document.createElement('template');
      t.innerHTML = h.trim();
      const y = t.content.firstElementChild;
      y._k = k; y._h = h;
      if (e) { if (sonraki === e) sonraki = y; e.replaceWith(y); } else if (!ilk) y.classList.add('mj-yeni');
      kur?.(y, k);
      e = y;
    }
    eski.delete(k);
    if (e === sonraki) sonraki = e.nextElementSibling; else kok.insertBefore(e, sonraki);
  }
  eski.forEach((e) => e.remove());
  if (once) for (const e of kok.children) { const d = once.get(e._k); if (d == null) continue; const f = d - e.getBoundingClientRect().top; if (Math.abs(f) > 1) e.animate([{ transform: `translateY(${f}px)` }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2,.7,.3,1)' }); }
}

// ------------------------------------------------------------------ küçük pencere: bilgisayarda düğmenin yanında, telefonda alttan
let acikAcilir = null;
export const acilirKapat = () => { acikAcilir?.(); };
export function acilir(dugme, html, hazir, sinif = '') {
  acilirKapat();
  if (darEkran()) return modal(html, hazir, `mj-alttan ${sinif}`);
  const p = document.createElement('div');
  p.className = `mj-acilir ${sinif}`;
  p.setAttribute('role', 'dialog');
  p.innerHTML = html;
  document.body.append(p);
  const r = dugme.getBoundingClientRect();
  const yerlestir = () => { // altına sığmazsa üstüne
    const g = p.offsetWidth, y = p.offsetHeight;
    p.style.left = `${Math.max(8, Math.min(innerWidth - g - 8, r.left + r.width / 2 > innerWidth / 2 ? r.right - g : r.left))}px`;
    p.style.top = `${r.bottom + 6 + y < innerHeight - 8 ? r.bottom + 6 : r.top - y - 6 >= 8 ? r.top - y - 6 : Math.max(8, innerHeight - y - 8)}px`;
  };
  const boyut = new ResizeObserver(yerlestir);
  const kapat = () => { if (acikAcilir !== kapat) return; acikAcilir = null; boyut.disconnect(); p.remove(); dugme.setAttribute?.('aria-expanded', 'false'); removeEventListener('pointerdown', dis, true); removeEventListener('keydown', tus, true); removeEventListener('resize', kapat); removeEventListener('hashchange', kapat); };
  const dis = (e) => { if (!p.contains(e.target) && !dugme.contains(e.target)) kapat(); };
  const tus = (e) => { if (e.key === 'Escape') { e.stopPropagation(); kapat(); dugme.focus?.(); } };
  addEventListener('pointerdown', dis, true); addEventListener('keydown', tus, true); addEventListener('resize', kapat); addEventListener('hashchange', kapat);
  p.addEventListener('click', (e) => { if (e.target.closest('[data-kapat]')) kapat(); });
  acikAcilir = kapat;
  dugme.setAttribute?.('aria-expanded', 'true');
  hazir?.(p, kapat);
  yerlestir(); boyut.observe(p);
  return kapat;
}
// Menü satırları: [iş, simge, ad, alt yazı, seçili]
export const menuHtml = (l, baslikMetni = '') => `${baslikMetni ? `<h2 class="mj-menu-bas">${esc(baslikMetni)}</h2>` : ''}<div class="mj-menu">${l.map(([is, sim, ad, alt, sec]) => `<button type="button" data-m="${esc(is)}" ${sec ? 'aria-pressed="true"' : ''}>${sim ? im(sim, 18) : ''}<span>${esc(ad)}${alt ? `<small>${esc(alt)}</small>` : ''}</span>${sec ? im('tik', 16) : ''}</button>`).join('')}</div>`;
export const menuAc = (dugme, l, sec, baslikMetni) => acilir(dugme, menuHtml(l, darEkran() ? baslikMetni : ''), (m, kapat) => { m.onclick = (e) => { const b = e.target.closest('[data-m]'); if (!b) return; kapat(); sec(b.dataset.m); }; });

export const videoAc = (adres, alt = '') => modal(`<div class="mj-gs-ust"><span><b>${esc(alt)}</b></span><button type="button" class="cb" data-kapat aria-label="Kapat">${im('kapat', 22)}</button></div><div class="mj-gs"><figure><video src="${esc(adres)}" controls autoplay playsinline></video></figure></div>`, null, 'mj-goster');
// ------------------------------------------------------------------ fotoğraf penceresi: yana kaydırılır
export function goster(liste, i = 0, alt = '') {
  modal(`<div class="mj-gs-ust"><span><b>${esc(alt)}</b><em></em></span><button type="button" class="cb" data-kapat aria-label="Kapat">${im('kapat', 22)}</button></div>
    <div class="mj-gs">${liste.map((x) => `<figure><img src="${esc(x)}" alt="" draggable="false"></figure>`).join('')}</div>
    ${liste.length > 1 ? `<button type="button" class="mj-gs-ok sol" aria-label="Önceki">${im('geri', 26)}</button><button type="button" class="mj-gs-ok sag" aria-label="Sonraki">${im('ileri', 26)}</button>` : ''}`, (m, kapat) => {
    const k = $('.mj-gs', m), nerede = () => Math.round(k.scrollLeft / k.clientWidth), git = (n) => k.scrollTo({ left: n * k.clientWidth, behavior: sakin() ? 'auto' : 'smooth' });
    const yaz = () => { $('em', m).textContent = liste.length > 1 ? `${nerede() + 1} / ${liste.length}` : ''; };
    k.scrollLeft = i * k.clientWidth; yaz();
    k.onscroll = yaz;
    k.onclick = (e) => { if (e.target.tagName !== 'IMG') kapat(); };
    $('.sol', m)?.addEventListener('click', () => git(nerede() - 1)); $('.sag', m)?.addEventListener('click', () => git(nerede() + 1));
    m.onkeydown = (e) => { if (e.key === 'ArrowLeft') git(nerede() - 1); if (e.key === 'ArrowRight') git(nerede() + 1); };
    m.focus({ preventScroll: true });
  }, 'mj-goster');
}
