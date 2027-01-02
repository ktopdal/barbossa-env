// Barbossa ERP - CRM > Mesajlar: WhatsApp, Instagram ve Facebook yazışmaları tek ekranda (#/crm/mesajlar)
// Bilgisayarda liste, yazışma ve kişi kartı yan yana; telefonda üç ayrı sayfa. Veri mesaj-veri.js'ten gelir: bağlı numara varsa gerçek, yoksa örnek.
import { $, $$, icerik, esc, baslik, bildir, modal, sade } from './ortak.js';
import { V, yukle } from './veri.js';
import { menuSay, mesajSay } from './app.js';
import { kaydirBagla, kaydirCikar, kaydirKapat, kaydirmaBitince } from './kaydir.js';
import { BEN, DIGERI, M, dinle, kur, gorusme, kisi, hal, sure, sonKayit, bekleyis, bekleyenSayi, bulunanTel, ozet, oneriler, topluGonder, yaziBol, yeniden, notYaz, kapat, yenidenAc, okundu, okunmadi, yildiz, etiketAc, etiketKaldir, bildirimAyari, yeniGorusme, gorusmeAcildi, gorusmeBul, hatti, musterisi, kaynakDegistir, kaynakSec, paketAra, paketDurdur, musteriYazsin, yazilariAl } from './mesaj-veri.js';
import { KANAL, im, av, rozetK, acilir, acilirKapat, bol, boyu, darEkran, goster, gunBaslik, ileriZaman, listeZaman, menuAc, metinHtml, saatSec, saatYaz, sn, sureYaz, tamZaman, uzanti, videoAc, yamala } from './mesaj-ortak.js';
import { dosyalar, dosyaSec, paketPenceresi } from './mesaj-paket.js';
import { etiketSec, hatirlatAc, kartHtml, kartIsleri, telKaydet } from './mesaj-kart.js';

const YOL = '#/crm/mesajlar';
const S = { id: null, hal: 'bekliyor', kanal: '', etiket: '', ara: '', sec: null, notta: false, cizgi: null, sayfa: 'liste', yol: [], taslak: new Map(), ek: [] };
const secilen = () => S.id && gorusme(S.id);
const farede = () => matchMedia('(hover: hover) and (pointer: fine)').matches;

// ------------------------------------------------------------------ sayfa
export async function gorMesajlar(id, kart) {
  const adres = location.hash;
  if (!M.hazir) await kaynakSec();
  if (id && !gorusme(id)) await gorusmeBul(id);
  if (location.hash !== adres) return; // beklerken başka yere geçilmiş
  if (!$('#mj')) kabuk();
  const dar = darEkran(), onceki = S.id;
  if (id && !gorusme(id)) { location.replace(YOL); return; }
  S.sayfa = !id ? 'liste' : kart ? 'kart' : 'gorusme';
  const h = location.hash;
  if (S.yol.at(-2) === h) S.yol.pop(); else if (S.yol.at(-1) !== h) S.yol.push(h);
  S.id = id || (dar ? null : gorusme(S.id)?.id || ilkGorusme());
  baslik('Mesajlar', { geri: false });
  $('#baslik').innerHTML = '<span class="mj-genis">CRM</span><span class="mj-dar">Mesajlar</span>';
  sekmeCiz();
  $('#mj').dataset.sayfa = S.sayfa;
  document.body.classList.toggle('mj-tam', S.sayfa !== 'liste');
  if (S.id && S.id !== onceki) ac(); else if (S.id) hepsiCiz(); else { M.acik = null; listeCiz(); bosOrta(); }
  boyAyarla();
}
// Bilgisayarda ilk açılışta ortada duran: örnekte isteği açık olan, gerçekte listenin başındaki
const ilkGorusme = () => (M.gercek ? suzulmus()[0]?.g || M.gorusmeler[0] : M.gorusmeler[0])?.id || null;
function bosOrta() { // görüşme yokken ortada ne yapılacağı yazar
  if (secilen() || !$('#mj')) return;
  const h = M.hatlar.find((x) => x.deneme) || M.hatlar[0];
  ['#mj-bas', '#mj-serit', '#mj-yaz', '#mj-sag'].forEach((x) => { $(x).innerHTML = ''; }); $('#mj-yaz')._a = null; $('#mj-asagi').hidden = true;
  $('#mj-akis-ic')._cizildi = false;
  $('#mj-akis-ic').innerHTML = `<div class="mj-bosorta">${M.hata ? `${im('uyari', 30)}<b>Yazışmalar açılamadı</b><p>${esc(M.hata)}</p><button type="button" class="btn" data-is="yenidenOku">Yeniden dene</button>`
    : M.gercek && h && !M.gorusmeler.length ? `${im('mesaj', 30)}<b>${h.deneme ? 'Deneme numarası hazır' : 'Numara bağlı'}</b><p>${h.deneme ? 'İzin verilen telefonlardan birinden WhatsApp’ta bu numaraya yaz. Mesaj birkaç saniye içinde burada görünür.' : 'Yeni mesajlar geldikçe burada görünür.'}</p><strong>${esc(h.numara)}</strong><a class="btn" href="https://wa.me/${h.numara.replace(/\D/g, '')}" target="_blank" rel="noopener">WhatsApp’ta aç</a>`
      : `${im('mesaj', 30)}<b>Soldan bir görüşme seç</b>`}</div>`;
}
// En üstteki şerit: örnek ekranda ve deneme numarasında nerede olunduğunu söyler
function ustSerit() {
  const k = $('#mj-ornek'), d = M.hatlar.find((x) => x.deneme), genis = (t) => `<span class="mj-genis">${t}</span>`;
  k.hidden = M.gercek && !d;
  k.classList.toggle('gercek', M.gercek);
  k.innerHTML = M.gercek ? `<span><b>Deneme numarası.</b> ${d ? esc(d.numara) : ''}${genis('. Mesajlar gerçekten gider, yalnız izin verilen telefonlarla yazışır.')}</span><button type="button" data-is="ornege">Örnekler</button>`
    : `<span><b>Örnek${genis(' ekran')}.</b> ${genis('Kişiler uydurma, paketlerdeki yazılar kendi hazır yazıların.')} Hiçbir mesaj kimseye gitmez.</span><button type="button" data-is="yazsin">Müşteri yazsın</button>${M.hatlar.length ? '<button type="button" data-is="gercege">Gerçek yazışmalar</button>' : '<button type="button" data-is="bastan" class="mj-genis">Baştan başlat</button>'}`;
}
function kabuk() {
  document.body.classList.add('mj-acik');
  icerik.innerHTML = `<div id="mj" data-sayfa="liste">
    <div class="mj-ornek" id="mj-ornek" role="note"></div>
    <section class="mj-sol" aria-label="Görüşmeler">
      <div class="mj-ara"><label>${im('ara', 17)}<input type="search" id="mj-q" placeholder="Ad, telefon, mesaj ara" aria-label="Görüşmelerde ara" autocomplete="off"></label><button type="button" class="cb" data-is="yeniYazisma" aria-label="Yeni yazışma" title="Yeni yazışma">${im('yazSimge', 19)}</button><button type="button" class="cb" data-is="secim" id="mj-secim-ac" aria-label="Birden çok görüşme seç" title="Birden çok seç" aria-pressed="false">${im('sec', 19)}</button></div>
      <div class="mj-hal" id="mj-hal" role="group" aria-label="Görüşmenin hâli"></div>
      <div class="mj-suz" id="mj-suz" role="group" aria-label="Kanal ve etiket"></div>
      <div class="mj-liste" id="mj-liste"></div>
      <div class="mj-toplu" id="mj-toplu" hidden></div>
    </section>
    <section class="mj-orta" aria-label="Yazışma"><div id="mj-bas"></div><div id="mj-serit"></div><div class="mj-akis" id="mj-akis" tabindex="-1"><div id="mj-akis-ic" role="log" aria-live="polite"></div></div><button type="button" class="mj-asagi" id="mj-asagi" data-is="asagi" hidden aria-label="En alta git">${im('asagi', 18)}</button><div class="mj-yaz" id="mj-yaz"></div></section>
    <aside class="mj-sag" id="mj-sag" aria-label="Kişi kartı"></aside></div>`;
  const nav = document.createElement('nav');
  nav.id = 'mj-sekme'; nav.setAttribute('aria-label', 'CRM');
  $('#baslik').after(nav);
  $('#zil').insertAdjacentHTML('afterend', `<button type="button" class="cb" id="mj-ayar" aria-label="Mesajlar ayarları" title="Mesajlar ayarları">${im('ayar', 20)}</button>`);
  $('#mj-ayar').onclick = ayarAc;
  ustSerit();
  const kok = $('#mj');
  kok.addEventListener('click', tikla);
  kok.addEventListener('change', (e) => { if (e.target.dataset.is === 'kampanya') kartIsleri.kampanya(e.target, secilen()); });
  $('#mj-q').oninput = (e) => { S.ara = e.target.value; listeCiz(); $('#mj-liste').scrollTop = 0; };
  $('#mj-akis').addEventListener('scroll', altMi, { passive: true }); akisBoyu.disconnect(); akisBoyu.observe($('#mj-akis')); akisBoyu.observe($('#mj-akis-ic'));
  const orta = $('.mj-orta', kok);
  orta.addEventListener('dragover', (e) => { if (!e.dataTransfer?.types.includes('Files')) return; e.preventDefault(); orta.classList.add('birak'); });
  orta.addEventListener('dragleave', (e) => { if (!orta.contains(e.relatedTarget)) orta.classList.remove('birak'); });
  orta.addEventListener('drop', (e) => { if (!e.dataTransfer?.files.length) return; e.preventDefault(); orta.classList.remove('birak'); ekEkle(dosyalar([...e.dataTransfer.files])); });
  yazilariAl();
  if (!V.h && navigator.onLine) yukle().then(() => { menuSay(); if ($('#mj')) hepsiYenile(); }).catch(() => {}); // program bu sayfadan açılınca da zil, menü sayıları ve müşteri bilgileri gelsin
}
// Başka sayfaya geçince kabuk toplanır
addEventListener('hashchange', () => {
  if (location.hash.startsWith(YOL)) return;
  acilirKapat(); haberKapat();
  document.body.classList.remove('mj-acik', 'mj-tam');
  ['#mj-sekme', '#mj-ayar', '#mj'].forEach((x) => $(x)?.remove());
  S.yol = []; S.sec = null; M.acik = null;
});
// Geri: geldiği yer oysa tarayıcının geçmişinde geri gider, değilse adresi değiştirir (telefonun geri tuşu aynı sırayla çalışsın)
const don = (h) => (S.yol.at(-2) === h ? history.back() : location.replace(h));

// Telefonda ve tablette klavye açılınca yazma kutusu onun üstünde kalır. Parmakla büyütülen sayfada ölçü değiştirilmez
const vv = window.visualViewport;
function boyAyarla() {
  const k = $('#mj');
  if (!k || !vv || vv.scale > 1.01) return;
  const alttaydi = altta();
  k.style.setProperty('--mj-boy', `${vv.height}px`); k.style.setProperty('--mj-ust', `${vv.offsetTop}px`);
  k.classList.toggle('klavye', darEkran() && innerHeight - vv.height > 140);
  if (alttaydi) enAlta();
}
vv?.addEventListener('resize', boyAyarla); vv?.addEventListener('scroll', boyAyarla);

const sekmeCiz = () => { const n = bekleyenSayi(), k = $('#mj-sekme'); if (M.hazir && !M.hata) mesajSay(M.gercek ? n || (M.hatlar.every((h) => h.deneme) ? 'deneme' : 0) : 'örnek'); if (k) k.innerHTML = `<a href="${YOL}" aria-current="page">Mesajlar${n ? `<i>${n}</i>` : ''}</a><a href="#/musteriler">Müşteriler</a>`; };
function hepsiCiz() { listeCiz(); basCiz(); akisCiz(); yazCiz(); sagCiz(); }
// Görüşme açılınca: okunmamış yeri işaretlenir, en alta inilir
function ac() {
  const g = secilen();
  S.notta = false; S.ek = [];
  $('#mj').classList.remove('kart-acik');
  S.cizgi = g.yeni ? { g: g.id, r: g.kayitlar.filter((r) => r.yon === 'gelen').at(-g.yeni)?.id } : null;
  $('#mj-akis-ic').replaceChildren(); $('#mj-akis-ic')._cizildi = false;
  hepsiCiz(); enAlta();
  okundu(g); gorusmeAcildi(g);
  if (farede()) $('#mj-metin')?.focus({ preventScroll: true });
}

// ------------------------------------------------------------------ liste
const HALLER = [['bekliyor', 'Bekliyor'], ['cevap', 'Cevaplandı'], ['kapali', 'Kapalı']];
function suzulmus() {
  const w = sade(S.ara).split(' ').filter(Boolean), uyar = (t) => { const y = sade(t); return w.every((x) => y.includes(x)); };
  const l = M.gorusmeler.filter((g) => sonKayit(g) && (!S.kanal || g.kanal === S.kanal) && (!S.etiket || kisi(g).etiket.includes(S.etiket)));
  const yeni = (a, b) => sonKayit(b).z - sonKayit(a).z;
  if (w.length) return l.map((g) => { const k = kisi(g), ad = uyar(`${k.ad} ${k.kadi || ''} ${k.tel || ''} ${(k.tel || '').replace(/\D/g, '')} ${k.etiket.join(' ')}`), r = g.kayitlar.findLast((x) => x.yon !== 'olay' && uyar(x.metin || x.ad || '')); return ad || r ? { g, bul: ad ? null : r } : null; }).filter(Boolean).sort((a, b) => yeni(a.g, b.g));
  if (S.hal === 'yildiz') return l.filter((g) => g.yildiz).sort(yeni).map((g) => ({ g }));
  if (S.hal !== 'bekliyor') return l.filter((g) => hal(g) === S.hal).sort(yeni).map((g) => ({ g }));
  const sira = { az: 0, acik: 1, doldu: 2 };
  return l.filter((g) => hal(g) === 'bekliyor').map((g) => ({ g, grup: sure(g).tur })).sort((a, b) => sira[a.grup] - sira[b.grup] || bekleyis(a.g) - bekleyis(b.g));
}
const GRUP = { az: ['Süresi bitiyor', 'saat'], acik: ['En uzun bekleyen üstte', ''], doldu: ['24 saati dolanlar', ''] };
function listeCiz() { kaydirmaBitince(listeYaz); }
function listeYaz() {
  const kok = $('#mj-liste');
  if (!kok) return;
  const sayi = Object.fromEntries(HALLER.map(([h]) => [h, M.gorusmeler.filter((g) => hal(g) === h && (!S.kanal || g.kanal === S.kanal) && (!S.etiket || kisi(g).etiket.includes(S.etiket))).length]));
  $('#mj-hal').innerHTML = `${HALLER.map(([h, ad]) => `<button type="button" data-is="hal" data-v="${h}" aria-pressed="${S.hal === h && !S.ara.trim()}">${ad}${h !== 'kapali' && sayi[h] ? `<b>${sayi[h]}</b>` : ''}</button>`).join('')}<button type="button" class="yildiz" data-is="hal" data-v="yildiz" aria-pressed="${S.hal === 'yildiz' && !S.ara.trim()}" aria-label="Yıldızlı" title="Yıldızlı">${im('yildiz', 17)}</button>`;
  $('#mj-suz').innerHTML = `${Object.entries(KANAL).map(([k, x]) => `<button type="button" data-is="kanal" data-v="${k}" aria-pressed="${S.kanal === k}">${x.ad}</button>`).join('')}<button type="button" data-is="etiketSuz" aria-pressed="${!!S.etiket}">${S.etiket ? esc(S.etiket) : 'Etiket'}${im(S.etiket ? 'kapat' : 'asagi', 12)}</button>`;
  sekmeCiz();
  const l = suzulmus(), gruplu = new Set(l.map((x) => x.grup)).size > 1, cikti = [];
  let grup = null;
  for (const x of l) {
    if (gruplu && x.grup !== grup) { grup = x.grup; const [ad, sim] = GRUP[grup]; cikti.push([`b:${grup}`, `<h3 class="mj-grup ${grup}">${sim ? im(sim, 13) : ''}${ad}</h3>`]); }
    cikti.push([x.g.id, satirHtml(x.g, x.bul)]);
  }
  if (!l.length && !M.hata) cikti.push(['bos', bosListe()]);
  yamala(kok, cikti, { kay: true, kur: (e) => { if (e.matches('.kaydir')) kaydirBagla(e, () => kaydirKapatma(e)); } });
  topluCiz(l);
}
const bosListe = () => `<div class="mj-bosliste">${S.ara.trim() ? `<b>“${esc(S.ara.trim())}” bulunamadı</b><span>Ad, telefon ve mesajların içinde arandı.</span>` : S.hal === 'bekliyor' ? `${im('kapa', 30)}<b>Bekleyen yok</b><span>Herkese cevap verildi.</span>` : S.hal === 'yildiz' ? `${im('yildiz', 28)}<b>Yıldızlı görüşme yok</b><span>Önemli görüşmeyi üstündeki yıldızla işaretle.</span>` : '<b>Burada görüşme yok</b>'}</div>`;
const TIK = { sirada: ['saat', 'Sırada'], gitti: ['tik', 'Gönderildi'], ulasti: ['ciftTik', 'Ulaştı'], okundu: ['ciftTik', 'Okundu'], gitmedi: ['uyari', 'Gitmedi'] };
const tik = (r, boy = 15) => `<span class="mj-tik ${r.durum}" title="${TIK[r.durum][1]}">${im(TIK[r.durum][0], boy)}<span class="mj-gizli">${TIK[r.durum][1]}</span></span>`;
// Aranan söz satırda işaretlenir; arama gibi işaret de Türkçe harf ayırmaz (donanim, donanım)
const KATLA = { ı: 'i', ş: 's', ç: 'c', ğ: 'g', ü: 'u', ö: 'o', â: 'a', î: 'i', û: 'u' };
const katla = (l) => l.map((c) => { const k = c.toLocaleLowerCase('tr')[0]; return KATLA[k] || k; }).join('');
function vurgula(t) {
  const w = S.ara.trim().split(/\s+/).filter(Boolean).map((x) => katla([...x]));
  if (!w.length) return esc(t);
  let l = [...t], k = katla(l);
  const ilk = Math.min(...w.map((x) => k.indexOf(x)).filter((x) => x >= 0));
  if (ilk > 24 && ilk < Infinity) { l = ['…', ...l.slice(ilk - 18)]; k = katla(l); }
  const im_ = new Set();
  for (const x of w) for (let i = k.indexOf(x); i >= 0; i = k.indexOf(x, i + x.length)) for (let n = 0; n < x.length; n++) im_.add(i + n);
  return l.map((c, i) => `${im_.has(i) && !im_.has(i - 1) ? '<mark>' : ''}${esc(c)}${im_.has(i) && !im_.has(i + 1) ? '</mark>' : ''}`).join('');
}
function satirHtml(g, bul) {
  const k = kisi(g), h = hal(g), s = sure(g), r = bul || sonKayit(g), [sim, yazi] = ozet(r), son = sonKayit(g), cip = [], taslak = !bul && g.id !== S.id && S.taslak.get(g.id)?.trim();
  if (S.ara.trim()) cip.push(`<span class="mj-cip">${HALLER.find(([x]) => x === h)[1]}</span>`);
  if (g.gonderim) cip.push(`<span class="mj-cip mav">Gidiyor ${g.gonderim.giden} / ${g.gonderim.top}</span>`);
  if (son.durum === 'gitmedi') cip.push(`<span class="mj-cip kir">${im('uyari', 12)}Gitmedi</span>`);
  if (h === 'bekliyor' && s.tur === 'az') cip.push(`<span class="mj-cip tur">${sureYaz(s.kalan)} kaldı</span>`);
  if (g.acan) cip.push(`<span class="mj-cip ulk">${esc(g.acan)} bakıyor</span>`);
  if (g.hatirlat) cip.push(`<span class="mj-cip ${g.hatirlat < Date.now() ? 'tur' : ''}">${im('zil', 12)}${g.hatirlat < Date.now() ? 'Hatırlatma zamanı geldi' : ileriZaman(g.hatirlat)}</span>`);
  if (k.yeniIstek && h !== 'kapali') cip.push('<span class="mj-cip mav">Yeni istek</span>');
  const mus = musterisi(k); if (mus) cip.push(`<span class="mj-cip yes">${esc(mus.asama)}</span>`);
  k.etiket.forEach((e) => cip.push(`<span class="mj-cip">${esc(e)}</span>`));
  const sec = S.sec, secili = sec ? sec.has(g.id) : g.id === S.id && !darEkran();
  const metin = taslak ? `<em class="taslak">Taslak:</em> ${esc(taslak)}` : `${r.yon === 'giden' ? `${tik(r, 14)}<em>${esc(r.kim)}:</em> ` : r.yon === 'not' ? '<em>Not:</em> ' : ''}${sim ? im(sim, 14) : ''}${vurgula(yazi)}`;
  const satir = `<a class="mj-sat ${g.yeni ? 'yeni' : ''} ${secili ? 'secili' : ''}" href="${YOL}/${g.id}" draggable="false" ${secili && !sec ? 'aria-current="true"' : ''} ${sec ? `data-sec="${g.id}" role="checkbox" aria-checked="${secili}"` : `data-ac="${g.id}"${bul ? ` data-bul="${bul.id}"` : ''}`}>${sec ? `<span class="mj-onay ${secili ? 'var' : ''}">${im('tik', 16)}</span>` : av(k.ad, g.kanal)}<span class="mj-sat-ic"><span class="mj-sat-ust"><b>${S.ara.trim() ? vurgula(k.ad) : esc(k.ad)}</b>${g.yildiz ? im('yildiz', 13) : ''}<time${h === 'bekliyor' && !bul ? ` title="Cevap bekleyen ilk mesaj">${listeZaman(bekleyis(g))}` : `>${listeZaman((bul || son).z)}`}</time></span><span class="mj-sat-oz"><span>${metin}</span>${g.yeni ? `<i>${g.yeni}</i>` : ''}</span>${cip.length ? `<span class="mj-cipler tek">${cip.join('')}</span>` : ''}</span></a>`;
  return `<div class="mj-kay ${h === 'kapali' || sec ? '' : 'kaydir'}">${h === 'kapali' || sec ? '' : `<button type="button" class="kaydir-dugme" tabindex="-1" aria-hidden="true"><span>${im('kapa', 20)}Kapat</span></button>`}${satir}${!sec && farede() && h !== 'kapali' ? `<button type="button" class="mj-sat-kapa" data-is="satirKapat" data-v="${g.id}" aria-label="Cevaplandı, kapat" title="Cevaplandı, kapat">${im('kapa', 18)}</button>` : ''}</div>`;
}
// Kapatma: geri alınabilir, açık duran görüşmede sıradakine geçilir
function kapatYap(l) {
  const geri = kapat(l), sirada = secilen() && l.includes(secilen()) && !darEkran();
  if (sirada) { const y = S.hal === 'bekliyor' && suzulmus()[0]?.g; if (y) location.hash = `${YOL}/${y.id}`; }
  bildir(l.length > 1 ? `${l.length} görüşme kapatıldı` : `${kisi(l[0]).ad} kapatıldı`, false, { ad: 'Geri al', yap: () => { geri(); if (secilen()) hepsiCiz(); } });
}
async function kaydirKapatma(e) { const g = gorusme(e._k); await kaydirCikar(e); kaydirKapat(e); kapatYap([g]); }
// Birden çok seçme
function topluCiz(l = suzulmus()) {
  const t = $('#mj-toplu');
  t.hidden = !S.sec; $('#mj-secim-ac').setAttribute('aria-pressed', !!S.sec);
  if (!S.sec) return;
  const n = S.sec.size, hepsi = l.length && l.every((x) => S.sec.has(x.g.id));
  t.innerHTML = `<div><b>${n ? `${n} görüşme seçildi` : 'Görüşme seç'}</b><button type="button" class="metin-btn ic" data-is="hepsiniSec">${hepsi ? 'Seçimi kaldır' : `Hepsini seç, ${l.length}`}</button></div><div><button type="button" class="btn" data-is="topluKapat" ${n ? '' : 'disabled'}>${im('kapa', 17)}Cevaplandı, kapat</button><button type="button" class="btn ikincil" data-is="topluEtiket" ${n ? '' : 'disabled'}>Etiketle</button><button type="button" class="btn ikincil" data-is="secim">Vazgeç</button></div>`;
}

// ------------------------------------------------------------------ yazışmanın başlığı
const halka = (s) => { const c = 2 * Math.PI * 7, o = Math.min(1, s.kalan / 864e5); return `<svg viewBox="0 0 18 18" width="17" height="17" aria-hidden="true"><circle cx="9" cy="9" r="7"/><circle cx="9" cy="9" r="7" class="ok" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${(c * (1 - o)).toFixed(2)}" transform="rotate(-90 9 9)"/></svg>`; };
function basCiz() {
  const g = secilen();
  if (!g) return;
  const k = kisi(g), s = sure(g), h = hal(g), kapali = h === 'kapali';
  $('#mj-bas').innerHTML = `<header class="mj-bas"><button type="button" class="cb mj-dar" data-is="geri" aria-label="Görüşmelere dön">${im('geri', 23)}</button>
    <button type="button" class="mj-kim" data-is="kart" aria-label="${esc(k.ad)}, kişi kartı">${av(k.ad, g.kanal)}<span><b>${esc(k.ad)}</b><small>${KANAL[g.kanal].ad}${g.kanal === 'wa' && k.tel ? `<span class="mj-genis">, ${esc(k.tel)}</span>` : k.kadi && g.kanal === 'ig' && k.kadi !== k.ad ? `<span class="mj-genis">, @${esc(k.kadi)}</span>` : ''}</small></span></button>
    ${sonKayit(g) ? `<button type="button" class="mj-sure ${s.tur}" data-is="sure" aria-label="Cevap süresi">${s.tur === 'doldu' ? im('saat', 15) : halka(s)}<span>${s.tur === 'doldu' ? 'Süre doldu' : sureYaz(s.kalan, darEkran() && s.tur === 'acik')}</span></button>` : ''}
    <button type="button" class="cb mj-yildiz" data-is="yildiz" aria-pressed="${!!g.yildiz}" aria-label="Yıldız" title="Yıldız">${im('yildiz', 19)}</button>
    ${kapali ? '<button type="button" class="btn ikincil mj-genis" data-is="yenidenAc">Yeniden aç</button>' : `<button type="button" class="btn ikincil mj-kapa" data-is="kapat" title="Kısayol: E">${im('kapa', 17)}<span>Cevaplandı, kapat</span></button>`}
    <button type="button" class="cb mj-kart-ac" data-is="kart" aria-label="Kişi kartı" title="Kişi kartı">${im('kisi', 20)}</button>
    <button type="button" class="cb" data-is="dahasi" aria-label="Diğer işler" title="Diğer işler">${im('daha', 20)}</button></header>`;
  $('#mj-serit').innerHTML = g.acan ? `<div class="mj-serit ulk">${av(`${g.acan} H`, '', 'mini')}<span><b>${esc(g.acan)} Hanım</b> da bu görüşmeyi açtı. Aynı anda yazmamak için haberleşin.</span></div>`
    : kapali ? `<div class="mj-serit">${im('kapa', 16)}<span>Kapalı. Müşteri yazınca kendiliğinden açılır.</span><button type="button" class="metin-btn ic" data-is="yenidenAc">Yeniden aç</button></div>`
      : g.hatirlat ? `<div class="mj-serit">${im('zil', 16)}<span>Hatırlatma: ${ileriZaman(g.hatirlat)}</span><button type="button" class="metin-btn ic" data-is="hatirSil">Kaldır</button></div>` : '';
}

// ------------------------------------------------------------------ mesajlar
const YALNIZ_SIMGE = /^(?:\p{Extended_Pictographic}[\uFE0F\u200D\p{Emoji_Modifier}]*\s*){1,3}$/u;
const dalga = (id) => { let x = [...id].reduce((a, c) => a * 33 + c.charCodeAt(0), 5381) >>> 0; return Array.from({ length: 36 }, (_, i) => { x = (x * 1103515245 + 12345) >>> 0; return Math.round(18 + (x / 4294967296) * 62 * (0.45 + 0.55 * Math.abs(Math.sin(i / 3.1)))); }); };
const HARITA = '<svg viewBox="0 0 260 112" aria-hidden="true"><path fill="#CFE5EA" d="M0 0h260v112H0z"/><path fill="#F1EFE4" d="M0 66c26-14 42 12 74 4s44-36 78-26 52 42 108 16v52H0z"/><path fill="none" stroke="#E0DCCB" stroke-width="1.5" d="M0 82c40-10 70 8 120-2s90 14 140-4M52 112c6-18 20-26 24-44M176 112c-4-20 10-34 2-60"/><path fill="none" stroke="#fff" stroke-width="5" d="M0 96c70-16 130 10 260-10"/><path fill="none" stroke="#B9D6DD" stroke-width="1.3" d="M18 24c14-7 28 7 42 0M150 18c12-6 24 6 36 0M92 34c10-5 20 5 30 0"/><path fill="#0B6A70" d="M130 74s15-13.400 15-25a15 15 0 1 0-30 0c0 11.600 15 25 15 25z"/><circle cx="130" cy="48.500" r="5.500" fill="#fff"/></svg>';
function album(r) {
  const n = r.dosya.length, gitti = r.giden ?? n;
  return `<div class="mj-album a${Math.min(n, 6)}">${r.dosya.slice(0, 6).map((x, i) => `<button type="button" data-is="foto" data-r="${r.id}" data-v="${i}" class="${i >= gitti ? 'bekler' : ''}" aria-label="${i + 1}. fotoğraf"><img src="${esc(x)}" alt="" loading="lazy" draggable="false">${i === 5 && n > 6 ? `<span>+${n - 6}</span>` : ''}</button>`).join('')}</div>`;
}
// Yanıtlanan mesaj balonun üstünde kısaca görünür
function alinti(g, r) {
  const a = r.yanit && g.kayitlar.find((x) => x.dis === r.yanit);
  if (!a) return '';
  const [sim, t] = ozet(a);
  return `<div class="mj-alinti"><b>${a.yon === 'giden' ? esc(a.kim) : esc(kisi(g).ad)}</b><span>${sim ? im(sim, 13) : ''}<em>${esc(t)}</em></span></div>`;
}
function kayitHtml(g, k, r, ard, paketSonu) {
  if (r.tur === 'istek') { const i = k.istek; return `<div class="mj-olaykart istek"><img src="${i.foto}" alt=""><span><b>${esc(r.metin)}</b><small>${esc(i.satir.map(([, d], n) => (n ? d[0].toLocaleLowerCase('tr') + d.slice(1) : d)).join(', '))}</small></span><button type="button" class="btn kucuk acik" data-is="teklif">Teklif hazırla</button></div>`; }
  if (r.tur === 'reklam') return `<div class="mj-olaykart"><img src="${r.foto}" alt=""><span><small>${im('reklam', 14)}Reklamdan geldi</small><b>${esc(r.metin)}</b></span></div>`;
  if (r.yon === 'olay') return `<div class="mj-olay"><span>${esc(r.metin)}, ${saatYaz(r.z)}</span></div>`;
  if (r.yon === 'not') return `<div class="mj-not">${im('not', 16)}<p>${metinHtml(r.metin)}<small>${esc(r.kim)}, ${saatYaz(r.z)}. Müşteri görmez.</small></p></div>`;
  const biz = r.yon === 'giden', zaman = `${biz ? `${esc(r.kim)} ` : ''}${saatYaz(r.z)}${biz ? tik(r) : ''}`, zamanli = (h) => `${h}<span class="mj-zy" aria-hidden="true">${zaman}</span><span class="mj-z">${zaman}</span>`;
  const metin = r.metin ? `<span class="mj-metin">${metinHtml(r.metin)}</span>` : '', balon = (sinif, h) => `<div class="mj-bl ${sinif}">${h}</div>`, medya = (ic) => balon(`medya${metin ? '' : ' ciplak'}`, `${ic}${metin ? `<div class="mj-alt">${zamanli(metin)}</div>` : `<span class="mj-z">${zaman}</span>`}`);
  let ic;
  if (r.tur === 'silindi') ic = balon('silindi', zamanli(`<span class="mj-metin">${im('geriAl', 14)}Müşteri bu mesajı geri çekti</span>`));
  else if (r.iniyor && r.tur !== 'ses') ic = balon('', zamanli(`<span class="mj-metin mj-iniyor">${im({ foto: 'resim', video: 'video', cikartma: 'gulen' }[r.tur] || 'dosya', 16)}${esc(r.ad || { foto: 'Fotoğraf', video: 'Video', cikartma: 'Çıkartma' }[r.tur] || 'Dosya')}<small>${esc(r.iniyor)}</small></span>${metin}`));
  else if (r.tur === 'foto') ic = medya(album(r));
  else if (r.tur === 'cikartma') ic = `<div class="mj-buyuk cikartma"><img src="${esc(r.adres)}" alt="Çıkartma"><small>${zaman}</small></div>`;
  else if (r.tur === 'bilinmeyen') ic = balon('silindi', zamanli(`<span class="mj-metin">${im('uyari', 14)}WhatsApp bu mesajın içeriğini iletmiyor (anket gibi desteklenmeyen bir tür).</span>`));
  else if (r.tur === 'kisi') ic = balon('', zamanli(r.kisiler.map((x) => `<span class="mj-dosya"><span class="mj-pdf kisi">${im('kisi', 18)}</span><span><b>${esc(x.ad || 'Adsız')}</b><small>${esc((x.tel || []).join(', '))}</small></span></span>`).join('')));
  else if (r.tur === 'video') ic = medya(`<button type="button" class="mj-video" data-is="video" data-r="${r.id}" aria-label="Videoyu aç">${r.kapak ? `<img src="${esc(r.kapak)}" alt="">` : r.adres ? `<video src="${esc(r.adres)}#t=0.1" preload="metadata" muted playsinline tabindex="-1"></video>` : ''}<span>${im('oynat', 24)}</span>${r.sure ? `<em>${sn(r.sure)}</em>` : ''}</button>`);
  else if (r.tur === 'konum') ic = medya(`<a class="mj-konum" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(r.nokta || `${r.yer} ${r.alt}`)}" target="_blank" rel="noopener">${HARITA}<span><b>${esc(r.yer)}</b><small>${esc(r.alt)}</small></span></a>`).replace('ciplak', 'duz');
  else if (r.tur === 'ses') ic = balon('', `<div class="mj-ses" data-sure="${r.sure}" data-adres="${esc(r.adres || '')}"><button type="button" data-is="oynat" aria-label="Ses kaydını dinle">${im('oynat', 18)}</button><span class="mj-dalga">${dalga(r.id).map((y) => `<i style="height:${y}%"></i>`).join('')}</span></div><div class="mj-sesalt"><em>${r.iniyor ? esc(r.iniyor) : r.sure ? sn(r.sure) : 'Ses kaydı'}</em><span>${zaman}</span></div>`);
  else if (r.tur === 'dosya') ic = balon('', `<${r.adres ? `a href="${esc(r.adres)}" target="_blank" rel="noopener"` : 'button type="button" data-is="dosyaAc"'} class="mj-dosya"><span class="mj-pdf">${esc(uzanti(r.ad))}</span><span><b>${esc(r.ad)}</b><small>${esc(r.boy || '')}</small></span></${r.adres ? 'a' : 'button'}>${metin}<div class="mj-sesalt"><span></span><span>${zaman}</span></div>`);
  else if (r.tur === 'sablon') ic = balon('', `${zamanli(metin)}`) + `<div class="mj-sbd">${(r.dugme || []).map((d) => `<span>${im('yanit', 13)}${esc(d)}</span>`).join('')}</div>`;
  else if (YALNIZ_SIMGE.test(r.metin)) ic = `<div class="mj-buyuk">${esc(r.metin)}<small>${zaman}</small></div>`;
  else ic = balon('', zamanli(metin));
  const tel = bulunanTel(r, k);
  return `<div class="mj-ms ${biz ? 'biz' : 'o'} ${ard ? 'ard' : ''}" data-kid="${r.id}">${r.hikaye ? `<div class="mj-hikaye"><img src="${r.hikaye}" alt=""><span>Hikâyeye cevap verdi</span></div>` : ''}${alinti(g, r)}${ic}${r.tepki ? `<span class="mj-tepki" title="Müşterinin tepkisi">${esc(r.tepki)}</span>` : ''}
    ${r.ardi ? `<div class="mj-gitmedi"><span>Bu da gitmedi</span></div>` : r.durum === 'gitmedi' ? `<div class="mj-gitmedi">${im('uyari', 15)}<span>Gitmedi. ${esc(r.neden || '')}</span><button type="button" class="metin-btn ic" data-is="yeniden" data-v="${r.id}">${r.kalan ? 'Hepsini yeniden gönder' : 'Yeniden gönder'}</button></div>` : ''}
    ${tel ? `<div class="mj-telbul"><button type="button" data-is="telKarta" data-v="${esc(tel)}">${im('kisiArti', 15)}Telefonu karta yaz</button>${g.kanal !== 'wa' ? `<button type="button" data-is="wadan" data-v="${esc(tel)}">${rozetK('wa')}WhatsApp’tan yaz</button>` : ''}</div>` : ''}
    ${paketSonu ? `<small class="mj-paketadi">${im('paket', 12)}${esc(r.paket)}</small>` : ''}${r.sablon ? `<small class="mj-paketadi">${im('sablon', 12)}Şablon: ${esc(r.sablon)}</small>` : ''}</div>`;
}
function akisCiz() {
  const g = secilen();
  if (!g) return;
  const k = kisi(g), gunler = [], x = g.kayitlar;
  let gun = '', l = [];
  x.forEach((r, i) => {
    const b = gunBaslik(r.z), o = x[i - 1], yeniGun = b !== gun;
    if (yeniGun) { gunler.push([b, l = []]); gun = b; }
    if (S.cizgi?.g === g.id && S.cizgi.r === r.id) l.push(['cizgi', '<div class="mj-cizgi"><span>Yeni</span></div>']);
    l.push([r.id, kayitHtml(g, k, r, !yeniGun && o?.yon === r.yon && o.kim === r.kim && r.z - o.z < 3e5, r.paket && x[i + 1]?.paket !== r.paket && g.gonderim?.ad !== r.paket)]);
  });
  const kok = $('#mj-akis-ic');
  if (!x.length) { yamala(kok, [['bos', '<div class="mj-olay"><span>Henüz mesaj yok. İlk mesaj WhatsApp’ta onaylı şablonla gider.</span></div>']]); return; }
  // Her gün kendi kutusunda durur: yukarıda asılı kalan gün adını sıradaki gün iter
  yamala(kok, gunler.map(([b]) => [`gun:${b}`, `<section class="mj-gunluk"><div class="mj-gun"><span>${b}</span></div><div></div></section>`]));
  gunler.forEach(([, y], i) => yamala(kok.children[i].lastElementChild, y));
}
const altta = () => { const a = $('#mj-akis'); return a && a.scrollHeight - a.scrollTop - a.clientHeight < 90; };
const enAlta = (yumusak) => { const a = $('#mj-akis'); if (!a) return; S.dipte = true; if (yumusak && farede()) { S.inis = Date.now() + 700; setTimeout(() => { if (S.dipte && Date.now() >= S.inis) enAlta(); }, 720); } a.scrollTo({ top: a.scrollHeight, behavior: yumusak && farede() ? 'smooth' : 'auto' }); };
let kayma = null;
function altMi() {
  const a = $('#mj-akis'), d = $('#mj-asagi');
  if (!a) return;
  if (!(Date.now() < S.inis)) S.dipte = altta(); // en alta kayarken ara yerler sayılmaz
  if (d && (d.hidden = S.dipte)) d.dataset.n = 0;
  // Üstte asılı kalan gün adı yalnız kaydırırken görünür, durunca altındaki yazıyı örtmez
  const ust = a.getBoundingClientRect().top;
  $$('.mj-gunluk', a).forEach((x) => x.classList.toggle('asili', x.getBoundingClientRect().top + 8 < ust));
  a.classList.add('kayiyor'); clearTimeout(kayma); kayma = setTimeout(() => a.classList.remove('kayiyor'), 1200);
}
// Yazma kutusu büyüyünce ya da fotoğraf sonradan yüklenince son mesaj görünür kalır
const akisBoyu = new ResizeObserver(() => { if (S.dipte && !(Date.now() < S.inis)) enAlta(); });

// ------------------------------------------------------------------ yazma yeri
const simge = (is, sim, ad, sinif = '', ek = '') => `<button type="button" class="mj-arac ${sinif}" data-is="${is}" ${ek}>${im(sim, 17)}<span>${ad}</span></button>`;
function yazCiz() {
  const g = secilen(), kok = $('#mj-yaz');
  if (!g || !kok) return;
  const k = kisi(g), kommo = M.gercek && !hatti(g)?.cevap && !S.notta, dolu = !kommo && sure(g).tur === 'doldu' && !S.notta, anahtar = `${g.id}|${kommo}|${dolu}|${S.notta}|${!!k.tel}|${hal(g) === 'kapali'}`;
  if (kok._a !== anahtar) {
    kok._a = anahtar;
    kok.classList.toggle('notta', S.notta);
    const araclar = `<div class="mj-araclar">${S.notta ? '' : dolu ? '' : simge('paket', 'paket', 'Hazır paket', 'ana')}${S.notta || dolu || hal(g) === 'kapali' ? '' : simge('kapat', 'kapa', 'Kapat', 'mj-dar')}${!S.notta && g.kanal === 'wa' && !dolu ? simge('sablon', 'sablon', 'Şablon') : ''}${S.notta || dolu ? '' : simge('dosya', 'atac', 'Dosya')}${dolu ? '' : simge('not', 'not', S.notta ? 'Mesaja dön' : 'Not')}${S.notta || dolu ? '' : simge('hatirlat', 'zil', 'Hatırlat')}</div>`;
    kok.innerHTML = `<div class="mj-yaz-ic"><div id="mj-gonderim"></div>${kommo ? `<div class="mj-doldu">${im('bag', 20)}<p><b>Cevap şimdilik Kommo’dan</b><span>Bu numaranın mesajları burada yalnız görünür.</span></p><div><button type="button" class="btn ikincil" data-is="not">Not yaz</button></div></div>` : dolu ? `<div class="mj-doldu">${im('saat', 20)}<p><b>24 saat doldu</b><span>${g.kanal === 'wa' ? 'Müşteri yeniden yazana kadar yalnız onaylı şablon gider.' : `Müşteri yeniden yazınca ${KANAL[g.kanal].ad} açılır.`}</span></p><div>${g.kanal === 'wa' ? `<button type="button" class="btn" data-is="sablon">${im('sablon', 17)}Şablon seç</button>` : k.tel ? `<button type="button" class="btn" data-is="wadan" data-v="${esc(k.tel)}">WhatsApp’tan yaz</button>` : ''}<button type="button" class="btn ikincil" data-is="not">Not yaz</button>${hal(g) === 'kapali' ? '' : '<button type="button" class="btn ikincil mj-dar" data-is="kapat">Kapat</button>'}</div></div>`
      : `<div id="mj-oneri"></div>${araclar}<div id="mj-ekler"></div><div class="mj-kutu"><textarea id="mj-metin" rows="1" aria-label="${S.notta ? 'Not' : 'Mesaj'}" placeholder="${S.notta ? 'Not yaz, müşteri görmez' : farede() ? 'Mesaj yaz, paket seçmek için / yaz' : 'Mesaj yaz'}" enterkeyhint="${farede() ? 'send' : 'enter'}"></textarea>${farede() ? `<button type="button" class="cb" data-is="gulen" aria-label="Yüz ifadesi" title="Yüz ifadesi">${im('gulen', 20)}</button>` : ''}</div><button type="button" class="btn mj-yolla" data-is="yolla" aria-label="${S.notta ? 'Notu kaydet' : 'Gönder'}">${im(S.notta ? 'tamam' : 'gonder', 19)}<span>${S.notta ? 'Kaydet' : 'Gönder'}</span></button><div class="mj-ipucu" id="mj-ipucu"></div><div id="mj-hizli" hidden></div>`}</div>`;
    const t = $('#mj-metin');
    if (t) {
      t.value = S.notta ? '' : S.taslak.get(g.id) || ''; boyla(t);
      t.oninput = () => { if (!S.notta) S.taslak.set(g.id, t.value); boyla(t); ipucu(); hizliCiz(); };
      t.onkeydown = yazTus;
      t.onpaste = (e) => { const f = [...(e.clipboardData?.files || [])]; if (!f.length || S.notta) return; e.preventDefault(); ekEkle(dosyalar(f)); };
      t.onfocus = () => { if (darEkran()) setTimeout(() => enAlta(), 250); };
    }
  }
  const d = g.gonderim, on = S.notta || d || !$('#mj-oneri') ? [] : oneriler(g);
  $('#mj-gonderim').innerHTML = d ? `<div class="mj-gidiyor"><span><b>${esc(d.ad)}</b> gidiyor, ${d.giden} / ${d.top}</span><i><em style="width:${(100 * d.giden) / d.top}%"></em></i><button type="button" class="metin-btn ic" data-is="durdur">Durdur</button></div>` : '';
  if ($('#mj-oneri')) $('#mj-oneri').innerHTML = on.length ? `<div class="mj-oneri"><span>Öneri</span>${on.map((p) => `<button type="button" data-is="paketAc" data-v="${p.id}">${im('paket', 14)}${esc(p.ad)}</button>`).join('')}</div>` : '';
  ekCiz(); ipucu();
}
const boyla = (t) => { t.style.height = 'auto'; t.style.height = `${Math.min(t.scrollHeight + 2, darEkran() ? 132 : 190)}px`; };
function ipucu() {
  const g = secilen(), i = $('#mj-ipucu'), t = $('#mj-metin');
  if (!i || !t) return;
  const b = boyu(t.value.trim(), g.kanal), s = KANAL[g.kanal].sinir, n = b > s ? bol(t.value.trim(), g.kanal).length : 1;
  i.classList.toggle('uyar', b > s && !S.notta);
  i.textContent = !S.notta && b > s ? `${KANAL[g.kanal].ad} tek mesajda ${s.toLocaleString('tr-TR')} karakter alıyor, ${n} parça gider` : '';
  $('.mj-yolla').disabled = !t.value.trim() && !S.ek.length;
}
function yazTus(e) {
  const h = $('#mj-hizli'), l = h && !h.hidden ? $$('button', h) : [];
  if (l.length && /^(ArrowDown|ArrowUp|Enter|Tab)$/.test(e.key)) {
    e.preventDefault();
    const i = l.findIndex((x) => x.classList.contains('uzeri'));
    if (e.key === 'Enter' || e.key === 'Tab') { l[Math.max(0, i)].click(); return; }
    l[i]?.classList.remove('uzeri'); const y = l[(i + (e.key === 'ArrowDown' ? 1 : l.length - 1)) % l.length]; y.classList.add('uzeri'); y.scrollIntoView({ block: 'nearest' }); return;
  }
  if (e.key === 'Escape') { if (l.length) { h.hidden = true; e.stopPropagation(); } else e.target.blur(); return; }
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && farede()) { e.preventDefault(); yolla(); }
}
// "/" yazınca paketler klavyeden seçilir
function hizliCiz() {
  const g = secilen(), h = $('#mj-hizli'), t = $('#mj-metin').value;
  const l = t[0] === '/' && !t.includes('\n') && !S.notta ? paketAra(t.slice(1), g.kanal).slice(0, 7) : [];
  h.hidden = !l.length;
  h.innerHTML = l.map((p, i) => `<button type="button" data-is="paketAc" data-v="${p.id}" class="${i ? '' : 'uzeri'}">${im(p.simge || 'resim', 16)}${esc(p.ad)}</button>`).join('');
}
function ekEkle(l) { if (!secilen() || sure(secilen()).tur === 'doldu') return; if (S.notta) { S.notta = false; yazCiz(); } S.ek.push(...l); ekCiz(); ipucu(); $('#mj-metin')?.focus(); }
function ekCiz() { const e = $('#mj-ekler'); if (e) e.innerHTML = S.ek.length ? `<div class="mj-ekler">${S.ek.map((x, i) => `<span>${x.tur === 'foto' ? `<img src="${esc(x.adres)}" alt="">` : `<span class="mj-pdf">${x.tur === 'video' ? im('video', 16) : esc(uzanti(x.ad))}</span><small>${esc(x.ad)}</small>`}<button type="button" data-is="ekSil" data-v="${i}" aria-label="${esc(x.ad)} çıkar">${im('kapat', 12)}</button></span>`).join('')}</div>` : ''; }
function yolla() {
  const g = secilen(), t = $('#mj-metin'), v = t.value.trim();
  if (S.notta) { if (!v) return; notYaz(g, v); S.notta = false; yazCiz(); enAlta(true); return; }
  if (!v && !S.ek.length) return;
  const foto = S.ek.filter((x) => x.tur === 'foto'), baska = S.ek.filter((x) => x.tur !== 'foto');
  t.value = ''; S.taslak.delete(g.id); S.ek = []; boyla(t);
  topluGonder(g, [...(foto.length ? [{ tur: 'foto', dosya: foto.map((x) => x.adres) }] : []),
    ...baska.map((x) => (x.tur === 'video' ? { tur: 'video', ad: x.ad, adres: x.adres, kapak: M.gercek ? '' : 'img/hazir/sky-4.jpg' } : { tur: 'dosya', ad: x.ad, boy: x.boy, adres: x.adres })), ...(v ? yaziBol(g, v) : [])]);
  yazCiz(); hizliCiz(); t.focus();
}
const YUZ = '😊 👍 🙏 👏 ❤️ 😍 😄 😉 🤝 💪 🎉 ✨ ⚓ 🚤 🛥️ 🌊 ☀️ 🏖️ 🐟 🎣 📸 🎥 📄 📍 📞 💬 ✅ ⏰ 📅 💶 🎁 🔧'.split(' ');

// ------------------------------------------------------------------ kişi kartı
function sagCiz() { const g = secilen(), k = $('#mj-sag'); if (g && k) { const y = k.scrollTop; k.innerHTML = kartHtml(g); k.scrollTop = y; } }

// ------------------------------------------------------------------ dokunuşlar
let calan = null;
function sesDurdur() { if (!calan) return; clearInterval(calan.t); calan.a?.pause(); $('button', calan.k).innerHTML = im('oynat', 18); $$('i', calan.k).forEach((x) => x.classList.remove('gecti')); calan.e.textContent = sn(calan.s); calan = null; }
const ISLER = {
  ...kartIsleri,
  hal: (b) => { S.hal = b.dataset.v; if (S.ara) { S.ara = ''; $('#mj-q').value = ''; } S.sec?.clear(); listeCiz(); $('#mj-liste').scrollTop = 0; },
  kanal: (b) => { S.kanal = S.kanal === b.dataset.v ? '' : b.dataset.v; listeCiz(); },
  etiketSuz: (b) => { if (S.etiket) { S.etiket = ''; listeCiz(); return; } const l = M.etiketler.filter((e) => [...M.kisiler.values()].some((k) => k.etiket.includes(e))); menuAc(b, l.map((e) => [e, 'etiket', e]), (e) => { S.etiket = e; listeCiz(); }, 'Hangi etiket?'); },
  secim: () => { S.sec = S.sec ? null : new Set(); listeCiz(); },
  hepsiniSec: () => { const l = suzulmus().map((x) => x.g.id), hepsi = l.every((x) => S.sec.has(x)); S.sec = new Set(hepsi ? [] : l); listeCiz(); },
  topluKapat: () => { const l = [...S.sec].map(gorusme).filter((g) => hal(g) !== 'kapali'); S.sec = null; if (l.length) kapatYap(l); else listeCiz(); },
  topluEtiket: (b) => { const l = [...S.sec].map((x) => kisi(gorusme(x))); menuAc(b, M.etiketler.map((e) => [e, 'etiket', e]), (e) => { l.forEach((k) => { if (!k.etiket.includes(e)) etiketAc(k, e); }); S.sec = null; listeCiz(); bildir(`${l.length} kişiye ${e} etiketi eklendi`); }, 'Hangi etiket?'); },
  satirKapat: (b) => kapatYap([gorusme(b.dataset.v)]),
  geri: () => don(YOL), karttan: () => don(`${YOL}/${S.id}`),
  kart: () => { if (darEkran()) { location.hash = `${YOL}/${S.id}/kart`; return; } $('#mj').classList.toggle('kart-acik'); },
  yildiz: (b, g) => yildiz(g),
  kapat: (b, g) => { kapatYap([g]); if (darEkran()) ISLER.geri(); },
  yenidenAc: (b, g) => yenidenAc(g),
  sure: (b, g) => { const s = sure(g), wa = g.kanal === 'wa'; acilir(b, `<div class="mj-aciklama"><b>${s.tur === 'doldu' ? '24 saat doldu' : `${sureYaz(s.kalan)} kaldı`}</b><p>Müşterinin son mesajı: ${tamZaman(s.z).replace(/^(Bugün|Dün)/, (x) => x.toLocaleLowerCase('tr'))}. ${s.tur === 'doldu' ? '' : `${ileriZaman(s.bitis)} olana kadar istediğini yazabilirsin. `.replace(/^./, (c) => c.toLocaleUpperCase('tr'))}${wa ? 'Süre dolunca yalnız onaylı şablon gider.' : 'Süre dolunca müşteri yeniden yazana kadar mesaj gitmez.'} Kural Meta’nın, her yeni mesajda 24 saat baştan başlar.</p></div>`); },
  dahasi: (b, g) => menuAc(b, [...(darEkran() ? [['yildiz', 'yildiz', g.yildiz ? 'Yıldızı kaldır' : 'Yıldızla'], ['kart', 'kisi', 'Kişi kartı']] : []), ['hatirlat', 'zil', 'Hatırlat'], ['etiket', 'etiket', 'Etiketle'], ['okunmadi', 'mesaj', 'Okunmadı yap'], ...(hal(g) === 'kapali' ? [['yenidenAc', 'yenile', 'Yeniden aç']] : []), ...(M.gercek ? [] : [['yazsin', 'yanit', 'Müşteri yazsın', 'Yalnız bu örnek ekranda']])], (x) => {
    if (x === 'okunmadi') { okunmadi(g); if (darEkran()) ISLER.geri(); else bildir('Okunmadı olarak işaretlendi'); } else if (x === 'etiket') etiketSec(b, kisi(g)); else if (x === 'hatirlat') hatirlatAc(b, g); else ISLER[x](b, g);
  }, kisi(g).ad),
  asagi: () => enAlta(true),
  paket: (b, g) => paketPenceresi(g), sablon: (b, g) => paketPenceresi(g, { sablon: true }),
  paketAc: (b, g) => { const t = $('#mj-metin'); if (t?.value[0] === '/') { t.value = ''; S.taslak.delete(g.id); hizliCiz(); } paketPenceresi(g, { id: b.dataset.v }); },
  durdur: (b, g) => paketDurdur(g),
  dosya: (b) => menuAc(b, [['foto', 'resim', 'Fotoğraf ya da video'], ['pdf', 'dosya', 'PDF']], async (x) => ekEkle(await dosyaSec(x === 'pdf' ? 'application/pdf' : 'image/*,video/*')), 'Ne gönderilecek?'),
  ekSil: (b) => { S.ek.splice(Number(b.dataset.v), 1); ekCiz(); ipucu(); },
  not: () => { S.notta = !S.notta; yazCiz(); $('#mj-metin')?.focus(); },
  gulen: (b) => acilir(b, `<div class="mj-yuz">${YUZ.map((y) => `<button type="button">${y}</button>`).join('')}</div>`, (m) => { m.onclick = (e) => { const y = e.target.closest('button'), t = $('#mj-metin'); if (!y) return; t.setRangeText(y.textContent, t.selectionStart, t.selectionEnd, 'end'); t.dispatchEvent(new Event('input')); t.focus(); }; }),
  yolla,
  foto: (b, g) => { const r = g.kayitlar.find((x) => x.id === b.dataset.r); goster(r.dosya, Number(b.dataset.v), kisi(g).ad); },
  video: (b, g) => { const r = g.kayitlar.find((x) => x.id === b.dataset.r); if (r.adres) { videoAc(r.adres, kisi(g).ad); return; } goster([r.kapak], 0, r.ad); bildir('Örnekte video yok, yalnız kapağı görünür'); },
  dosyaAc: () => bildir(M.gercek ? 'Dosya henüz inmedi' : 'Örnek dosya, içi boş'),
  oynat: (b) => {
    const k = b.closest('.mj-ses'), ayni = calan?.k === k;
    sesDurdur(); if (ayni) return;
    const s = Number(k.dataset.sure), c = $$('i', k), e = $('em', k.parentElement), bas = Date.now(), adres = k.dataset.adres;
    if (!adres && M.gercek) { bildir('Ses kaydı henüz inmedi'); return; }
    b.innerHTML = im('durdur', 18);
    if (adres) {
      const a = new Audio(adres), sureli = () => (Number.isFinite(a.duration) ? a.duration : s || 1);
      calan = { k, get s() { return Math.round(sureli()); }, e, a, t: setInterval(() => { if (!k.isConnected) { sesDurdur(); return; } e.textContent = sn(a.currentTime); c.forEach((x, i) => x.classList.toggle('gecti', i / c.length <= a.currentTime / sureli())); }, 120) };
      a.onended = sesDurdur; a.onerror = () => { sesDurdur(); bildir('Ses kaydı çalınamadı', true); };
      a.play().catch(() => {});
      return;
    }
    bildir('Örnek kayıt, sesi yok');
    calan = { k, s, e, t: setInterval(() => { const g = (Date.now() - bas) / 1000; if (g >= s || !k.isConnected) { sesDurdur(); return; } e.textContent = sn(g); c.forEach((x, i) => x.classList.toggle('gecti', i / c.length <= g / s)); }, 120) };
  },
  yeniden: (b, g) => yeniden(g, b.dataset.v),
  telKarta: (b, g) => telKaydet(g, b.dataset.v),
  wadan: (b, g) => { const k = kisi(g); if (!k.tel) telKaydet(g, b.dataset.v); yeniAc(b.dataset.v, kisi(g).ad); },
  yenidenOku: async () => { await kaynakSec(); ustSerit(); if (M.hata) { bildir(M.hata, true); bosOrta(); } else gorMesajlar(); },
  ornege: () => kaynakDegistir('ornek'), gercege: () => kaynakDegistir('gercek'),
  yeniYazisma: () => modal(`<h2>Yeni yazışma</h2><p class="soluk" style="margin:3px 0 0">Bize yazmamış birine ilk mesaj yalnız WhatsApp’tan ve onaylı şablonla gider.</p><form id="mj-yy"><label for="mj-yy-tel">Telefon</label><input id="mj-yy-tel" type="tel" placeholder="0532 …" autocomplete="off" required><label for="mj-yy-ad">Ad</label><input id="mj-yy-ad" autocomplete="off"><div class="dugmeler" style="margin-top:14px"><button class="btn">${im('sablon', 17)}Şablon seç</button><button type="button" class="btn ikincil" data-kapat>Vazgeç</button></div></form>`, (m, kapatM) => {
    $('input', m).focus();
    $('#mj-yy', m).onsubmit = (e) => { e.preventDefault(); const t = $('#mj-yy-tel', m).value.trim(); if (t.replace(/\D/g, '').length < 10) { bildir('Telefon eksik görünüyor', true); return; } const ad = $('#mj-yy-ad', m).value.trim(); kapatM(); yeniAc(t, ad); };
  }),
  yazsin: () => { const l = M.gorusmeler.filter((g) => hal(g) !== 'bekliyor' || !g.yeni), g = (S.sayfa !== 'liste' || !darEkran()) && secilen() ? secilen() : l[Math.floor(Math.random() * l.length)] || M.gorusmeler[0]; musteriYazsin(g); },
  bastan: () => { S.taslak.clear(); S.ek = []; S.sec = null; kur(); bildir('Örnekler başa alındı'); },
};
// Yeni yazışma açılır; süresi dolu ya da hiç yazmamışsa doğrudan şablonlar gelir
async function yeniAc(tel, ad) {
  try { const y = await yeniGorusme(tel, ad); S.hal = hal(y); location.hash = `${YOL}/${y.id}`; if (sure(y).tur === 'doldu') setTimeout(() => paketPenceresi(y, { sablon: true }), 120); } catch (e) { bildir(e.message, true); }
}
let sonSecilen = null;
function tikla(e) {
  const sat = e.target.closest('a.mj-sat');
  if (sat?.dataset.sec) { // seçme açıkken satıra dokunmak işaretler; Shift ile aralık
    e.preventDefault();
    const l = $$('a[data-sec]', $('#mj-liste')).map((x) => x.dataset.sec), y = sat.dataset.sec, var_ = S.sec.has(y);
    const arasi = e.shiftKey && sonSecilen && l.includes(sonSecilen) ? l.slice(...[l.indexOf(sonSecilen), l.indexOf(y)].sort((a, b) => a - b).map((n, i) => n + i)) : [y];
    arasi.forEach((x) => (var_ ? S.sec.delete(x) : S.sec.add(x))); sonSecilen = y; listeCiz(); return;
  }
  if (sat?.dataset.bul) { const r = sat.dataset.bul; setTimeout(() => { const m = $(`[data-kid="${r}"]`); m?.scrollIntoView({ block: 'center' }); m?.classList.add('bulundu'); setTimeout(() => m?.classList.remove('bulundu'), 1800); }, 80); }
  const b = e.target.closest('[data-is]');
  if (!b || b.matches('input')) return;
  e.stopPropagation();
  ISLER[b.dataset.is]?.(b, secilen());
}
// Klavye: ↑ ↓ görüşme değiştirir, E kapatır, R cevap kutusuna, N nota geçer
addEventListener('keydown', (e) => {
  if (!$('#mj') || $('.modal-arka') || $('.mj-acilir') || e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input, textarea, select, [contenteditable]')) return;
  const g = secilen(), t = e.key.toLowerCase();
  if (t === 'escape' && S.sec) { S.sec = null; listeCiz(); return; }
  if (t === 'arrowdown' || t === 'arrowup') { const l = suzulmus().map((x) => x.g.id), i = l.indexOf(S.id), y = l[i < 0 ? 0 : i + (t === 'arrowdown' ? 1 : -1)]; if (y && !e.target.closest('.mj-akis')) { e.preventDefault(); location.hash = `${YOL}/${y}`; setTimeout(() => { $('#mj-metin')?.blur(); $('.mj-sat.secili')?.scrollIntoView({ block: 'nearest' }); }, 30); } return; }
  if (!g) return;
  if (t === 'e' && hal(g) !== 'kapali') { e.preventDefault(); kapatYap([g]); } else if (t === 'r') { e.preventDefault(); if (S.notta) ISLER.not(); $('#mj-metin')?.focus(); } else if (t === 'n') { e.preventDefault(); if (!S.notta) ISLER.not(); }
});

// ------------------------------------------------------------------ haberler
let haberSaat;
function haberKapat() { clearTimeout(haberSaat); $('#mj-haber')?.remove(); }
function haberVer(g, r) {
  haberKapat();
  const k = kisi(g), a = document.createElement('a');
  a.id = 'mj-haber'; a.href = `${YOL}/${g.id}`;
  a.innerHTML = `${av(k.ad, g.kanal)}<span><b>${esc(k.ad)}</b><small>${esc(ozet(r)[1])}</small></span>`;
  a.onclick = () => haberKapat();
  document.body.append(a);
  haberSaat = setTimeout(haberKapat, 5000);
}
dinle((tur, g, r) => {
  if (!$('#mj')) return;
  const acik = g && g.id === S.id && S.sayfa !== 'kart' && (S.sayfa === 'gorusme' || !darEkran()), alttaydi = S.dipte || altta();
  if (tur === 'hata') { bildir(r, true); return; }
  if (tur === 'gitmedi') { if (!acik) bildir(`${kisi(g).ad}: mesaj gitmedi. ${r}`, true); return; } // açık yazışmada nedeni mesajın altında yazar
  if (tur === 'hepsi') { S.cizgi = null; S.sec = null; ustSerit(); if (darEkran()) { if (S.id) { location.hash = YOL; } else listeCiz(); } else { S.id = null; if (location.hash === YOL) gorMesajlar(); else location.hash = YOL; } return; }
  if (tur === 'tam') { if (g.id === S.id) { akisCiz(); sagCiz(); if (alttaydi) enAlta(); } return; }
  if (tur === 'paket') { if (secilen()) yazCiz(); return; }
  if (tur === 'geldi') { if (acik && document.visibilityState === 'visible') okundu(g); else haberVer(g, r); }
  listeCiz();
  if (!S.id && !darEkran()) { gorMesajlar(); return; } // ilk mesaj gelince ortada açılır
  if (tur === 'paketBitti' && r.hata && !acik) bildir(`${kisi(g).ad}: ${r.ad === 'Mesajlar' ? 'mesajlar' : r.ad} yarıda kaldı`, true);
  if (tur === 'liste' && secilen()) { basCiz(); akisCiz(); yazCiz(); sagCiz(); return; }
  if (tur === 'kart' && secilen()) { basCiz(); akisCiz(); yazCiz(); sagCiz(); return; }
  if (!g || g.id !== S.id) return;
  basCiz(); akisCiz(); yazCiz();
  if (tur !== 'kayit' || r) sagCiz(); else if (g.kayitlar.at(-1)?.yon === 'not') sagCiz();
  if (tur === 'gonderildi' || (alttaydi && acik)) enAlta(true);
  else if (tur === 'geldi') { const d = $('#mj-asagi'), n = Number(d.dataset.n || 0) + 1; d.dataset.n = n; d.hidden = false; }
  const d = $('#mj-asagi'); d.innerHTML = `${im('asagi', 18)}${Number(d.dataset.n) ? `<b>${d.dataset.n} yeni</b>` : ''}`;
  if (tur === 'paketBitti' && !r.hata && (r.dur || r.ad !== 'Mesajlar')) bildir(r.dur ? `${r.ad} durduruldu, ${r.giden} mesaj gitti` : `${r.ad} gönderildi`); // yarıda kalanın nedeni mesajın altında yazar
});
// Süre saatleri kendiliğinden işler
setInterval(() => { if (!$('#mj') || document.visibilityState !== 'visible') return; listeCiz(); if (secilen()) { basCiz(); yazCiz(); } }, 30000);
addEventListener('resize', () => { if (!$('#mj')) return; boyAyarla(); if (!S.id && !darEkran()) gorMesajlar(); else listeCiz(); });

// ------------------------------------------------------------------ ayarlar
function ayarAc() {
  const bag = [...M.hatlar.map((h) => [h.kanal, h.numara || h.ad, `${h.deneme ? 'Deneme numarası. ' : ''}${h.cevap ? 'Bağlı.' : 'Bağlı, cevap Kommo’dan.'}`]), ...(M.hatlar.some((h) => h.kanal === 'wa' && !h.deneme) ? [] : [['wa', '0534 085 66 06', 'Kommo’da. Deneme bitince buraya da düşecek.']]), ['ig', '@barbossamarineyacht', 'Kommo’da. Meta onayından sonra taşınacak.'], ['fb', 'Barbossa Marine & Yacht', 'Kommo’da. Instagram’dan sonra taşınacak.']];
  modal(`<h2>Mesajlar ayarları</h2>
    <h3>Bağlantılar</h3><div class="mj-bagl">${bag.map(([k, hesap, d]) => `<div>${rozetK(k)}<span><b>${KANAL[k].ad}</b><small>${esc(hesap)}</small></span><em>${d}</em></div>`).join('')}</div><button type="button" class="btn kucuk ikincil" id="mj-bag-ac" style="margin-top:10px">${im('bag', 15)}WhatsApp bağlantısı</button>
    <h3>Telefona bildirim</h3><div class="mj-ayar-satir"><label class="mj-anahtar"><span><b>Sessiz saatler</b><small>Bu saatlerde gelenler sabah tek bildirimde toplanır.</small></span><input type="checkbox" id="mj-sessiz" ${M.sessiz.acik ? 'checked' : ''}><i></i></label><div class="mj-saatler" ${M.sessiz.acik ? '' : 'hidden'}>${saatSec(M.sessiz.bas, 30, 'id="mj-s1" aria-label="Başlangıç"')}<span>ile</span>${saatSec(M.sessiz.bit, 30, 'id="mj-s2" aria-label="Bitiş"')}<span>arası</span></div></div>
    <div class="mj-ayar-satir"><label class="mj-anahtar"><span><b>Bir kişinin mesajları tek bildirim olsun</b><small>Üst üste yazınca telefon her mesajda çalmaz.</small></span><input type="checkbox" id="mj-tek" ${M.tekBildirim ? 'checked' : ''}><i></i></label></div>
    <h3>Cevap yazanlar</h3><div class="mj-yazan">${[BEN, `${DIGERI} Hanım`].map((x, i) => `<span>${av(`${x} ${i ? 'H' : 'T'}`, '', 'kucuk')}<b>${x}</b><small>${i ? 'Yalnız Mesajlar’ı görecek' : 'Yönetici'}</small></span>`).join('')}</div>
    <h3>Etiketler</h3><div class="mj-cipler" id="mj-etl"></div>
    <div class="dugmeler"><button type="button" class="btn" data-kapat>Tamam</button><button type="button" class="btn ikincil" id="mj-pkd">Hazır paketleri düzenle</button></div>`, (m, kapatM) => {
    const et = () => { $('#mj-etl', m).innerHTML = M.etiketler.map((e) => `<span class="mj-cip">${esc(e)}<button type="button" data-e="${esc(e)}" aria-label="${esc(e)} etiketini sil">${im('kapat', 11)}</button></span>`).join(''); };
    et();
    $('#mj-etl', m).onclick = (e) => { const b = e.target.closest('[data-e]'); if (!b) return; const ad = b.dataset.e, geri = etiketKaldir(ad); et(); hepsiYenile(); bildir(`${ad} silindi`, false, { ad: 'Geri al', yap: () => { geri(); if (m.isConnected) et(); hepsiYenile(); } }); };
    $('#mj-sessiz', m).onchange = (e) => { M.sessiz.acik = e.target.checked; $('.mj-saatler', m).hidden = !e.target.checked; bildirimAyari(); };
    $('#mj-s1', m).onchange = (e) => { M.sessiz.bas = e.target.value; bildirimAyari(); }; $('#mj-s2', m).onchange = (e) => { M.sessiz.bit = e.target.value; bildirimAyari(); };
    $('#mj-tek', m).onchange = (e) => { M.tekBildirim = e.target.checked; bildirimAyari(); };
    $('#mj-bag-ac', m)?.addEventListener('click', async () => { kapatM(); (await import('./mesaj-bagla.js')).baglantiAc(); });
    $('#mj-pkd', m)?.addEventListener('click', () => { kapatM(); paketPenceresi(secilen() || M.gorusmeler[0], { duzenle: true }); });
  });
}
const hepsiYenile = () => { if (secilen()) hepsiCiz(); else listeCiz(); };
