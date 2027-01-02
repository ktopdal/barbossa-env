// Barbossa ERP - Mesajlar: hazır paket ve WhatsApp şablonu penceresi
// Solda paketler, sağda gidecek olanın kendisi. Yazı, fotoğraf ve sıra göndermeden değiştirilir; "Gönder"e basılmadan hiçbir şey gitmez.
import { $, $$, esc, bildir, modal } from './ortak.js';
import { M, kisi, sure, oneriler, modelAdi, mesajSayisi, paketAra, paketGonder, paketKaydet, paketSil, gonder } from './mesaj-veri.js';
import { KANAL, im, av, bol, boyu, darEkran, kanalMetni, menuAc, metinHtml, sn, uzanti } from './mesaj-ortak.js';

const TUR = { yazi: 'Yazı', foto: 'Fotoğraf', video: 'Video', dosya: 'Dosya' };
const icinde = (p) => p.adim.map((a) => (a.tur === 'foto' ? `${a.dosya.length} fotoğraf` : a.tur === 'dosya' ? uzanti(a.ad) : TUR[a.tur].toLocaleLowerCase('tr'))).reduce((l, x) => { const s = l.at(-1); if (s?.[0] === x) s[1]++; else l.push([x, 1]); return l; }, []).map(([x, n]) => (n > 1 ? `${n} ${x}` : x)).join(', ') || 'Boş paket';
const HAZIR = { '11 metre fotoğrafları': [1, 5, 2, 3, 7, 4, 9, 6, 8].map((n) => `img/hazir/sky-${n}.jpg`), '8 metre fotoğrafları': [3, 1, 2, 6, 4, 5].map((n) => `img/hazir/alya-${n}.jpg`) };
// Yazıda kendiliğinden dolan yerler: hitap (karttan) ve fiyat (fiyat listesinden)
const doldur = (t, k) => t.replace(/^(\s*Merhaba)\s*,/, k.hitap ? `$1 ${k.hitap},` : '$1,').replace(/\{fiyat\}/g, '… €');
const isaretli = (t, k) => { let h = metinHtml(t); if (k.hitap) h = h.replace(`Merhaba ${esc(k.hitap)},`, `Merhaba <mark>${esc(k.hitap)}</mark>,`); return h.replace(/(\d{1,3}(?:\.\d{3})+|…)(\s?(?:€(?:uro)?|euro))/gi, '<mark>$1$2</mark>'); };

// duzenle: ayarlardan açılınca kimseye gitmez, paketin kendisi değişir
export function paketPenceresi(g, { id = '', sablon = false, duzenle = false } = {}) {
  g ||= { kanal: 'wa', kayitlar: [] }; // henüz hiç yazışma yokken paketler ayarlardan düzenlenir
  const k = kisi(g) || { ad: '', hitap: '', etiket: [] }, dolu = () => sure(g).tur === 'doldu';
  const acikYazi = new WeakSet(); // tamamı açılan uzun yazılar
  let T = null, S = null, duzen = -1, ara = '', sek = !duzenle && (sablon || (dolu() && g.kanal === 'wa')) ? 'sablon' : 'paket';
  const sec = (p) => { T = p && { ...structuredClone(p), degisti: false }; duzen = -1; if (T && !duzenle) T.adim.forEach((a) => { if (a.tur === 'yazi') a.metin = doldur(a.metin, k); }); };
  const sablonSec = (s) => { S = s && { ...s, deger: s.alan.map(([, v]) => (v === 'hitap' ? k.hitap || '' : v === 'model' ? modelAdi(g) : v)) }; };
  if (id) sec(M.paketler.find((p) => p.id === id)); else if (!darEkran()) sec((!duzenle && oneriler(g)[0]) || M.paketler[0]);
  if (!darEkran() || sablon) sablonSec(M.sablonlar[0]);

  modal(`<div class="mj-pk" data-gor="${id || (sek === 'sablon' && S) ? 'on' : 'liste'}">
    <header class="mj-pk-ust"><button type="button" class="cb mj-pk-geri" data-p="geri" aria-label="Paketlere dön">${im('geri', 22)}</button><div class="mj-pk-sek" role="tablist"></div><button type="button" class="cb" data-kapat aria-label="Kapat">${im('kapat', 20)}</button></header>
    <div class="mj-pk-sol"></div><div class="mj-pk-sag"></div></div>`, (m, kapat) => {
    const kok = $('.mj-pk', m), sol = $('.mj-pk-sol', m), sag = $('.mj-pk-sag', m), gor = (x) => { kok.dataset.gor = x; kisalt(); };
    // Uzun yazı ilk bakışta sıradaki adımları örtmesin: kısalır, "Tamamını gör" açar
    const kisalt = () => { if (sek === 'paket' && T?.adim.length > 1) $$('.mj-adim-yazi:not(.uzun)', sag).forEach((x) => { if (x.offsetHeight > 190 && !acikYazi.has(T.adim[x.dataset.duzen])) { x.classList.add('uzun'); x.nextElementSibling.hidden = false; } }); };

    // ---------------------------------------------------------------- sol: paketler ya da şablonlar
    const satir = (p) => `<button type="button" class="mj-pk-satir" data-paket="${p.id}" ${T?.id === p.id ? 'aria-current="true"' : ''}>${p.kapak ? `<img src="${p.kapak}" alt="" width="40" height="40">` : `<span class="mj-pk-sim">${im(p.simge || 'paket', 20)}</span>`}<span><b>${esc(p.ad)}</b><small>${esc(icinde(p))}</small></span></button>`;
    const solCiz = () => {
      $('.mj-pk-sek', m).innerHTML = [['paket', 'Hazır paketler'], ...(g.kanal === 'wa' && !duzenle ? [['sablon', 'WhatsApp şablonları']] : [])].map(([x, ad]) => `<button type="button" role="tab" data-sek="${x}" aria-selected="${sek === x}">${ad}</button>`).join('');
      if (sek === 'sablon') {
        sol.innerHTML = `<div class="mj-pk-liste"><p class="mj-pk-not">Şablonu WhatsApp onaylar; 24 saat dolsa da gider.${M.gercek ? M.sablonlar.length ? '' : ' Bu numarada onaylı şablon yok.' : ' Bunlar örnek, bağlantı kurulunca onaylı şablonların gelecek.'}</p>${M.sablonlar.map((s) => `<button type="button" class="mj-pk-satir" data-sablon="${s.id}" ${S?.id === s.id ? 'aria-current="true"' : ''}><span class="mj-pk-sim">${im('sablon', 20)}</span><span><b>${esc(s.ad)}</b><small>${s.tur === 'Pazarlama' ? 'Pazarlama, ücretli' : 'Hizmet'}</small></span></button>`).join('')}</div>`;
        return;
      }
      const on = ara.trim() || duzenle ? [] : oneriler(g), uyan = paketAra(ara, duzenle ? '' : g.kanal).filter((p) => !on.some((x) => x.id === p.id));
      const liste = `${on.length ? `<h3>Önerilen</h3>${on.map((p) => satir(p)).join('')}<h3>Öteki paketler</h3>` : ''}${uyan.map((p) => satir(p)).join('') || '<p class="mj-pk-not">Bu adda paket yok.</p>'}`;
      if ($('.mj-pk-liste', sol)) { $('.mj-pk-liste', sol).innerHTML = liste; return; }
      sol.innerHTML = `<label class="mj-pk-ara">${im('ara', 16)}<input type="search" placeholder="Paket ara" aria-label="Paket ara" autocomplete="off" value="${esc(ara)}"></label><div class="mj-pk-liste">${liste}</div><button type="button" class="mj-pk-yeni" data-p="yeni">${im('arti', 17)}Yeni paket</button>`;
      $('input', sol).oninput = (e) => { ara = e.target.value; solCiz(); };
    };

    // ---------------------------------------------------------------- sağ: gidecek olan
    const kime = duzenle ? '<div class="mj-pk-kime">Değişiklik bundan sonraki bütün gönderimlerde geçerli olur</div>' : `<div class="mj-pk-kime">Kime ${av(k.ad, '', 'kucuk')}<b>${esc(k.ad)}</b><span class="mj-k-ad ${g.kanal}">${KANAL[g.kanal].ad}</span></div>`;
    const giden = () => T.adim.map((a) => (a.tur === 'foto' ? { ...a, dosya: a.dosya.filter((x) => !a.haric?.includes(x)) } : a)).filter((a) => (a.tur === 'foto' ? a.dosya.length : a.tur !== 'yazi' || a.metin.trim()));
    const temiz = (adim) => { const { degisti: _, kaydet: __, yeni: ___, ...p } = T; return { ...p, adim }; };
    const ic = (a, i) => {
      if (a.tur === 'yazi') {
        const t = duzenle ? a.metin : kanalMetni(a.metin, g.kanal), n = duzenle ? 1 : bol(t, g.kanal).length;
        if (duzen === i) return `<textarea aria-label="Yazı" data-metin="${i}">${esc(a.metin)}</textarea><div class="mj-adim-alt"><small data-boy="${i}">${boyYaz(a.metin)}</small><button type="button" class="btn kucuk" data-p="tamam">Tamam</button></div>`;
        return `<button type="button" class="mj-adim-yazi" data-duzen="${i}" title="Değiştirmek için dokun">${t.trim() ? isaretli(t, k) : '<i>Yazı ekle</i>'}</button><button type="button" class="metin-btn mj-tamami" data-p="tamami" hidden>Tamamını gör</button>${n > 1 ? `<small>${n} parça gider, ${KANAL[g.kanal].ad} tek mesajda ${KANAL[g.kanal].sinir.toLocaleString('tr-TR')} karakter alıyor</small>` : ''}`;
      }
      if (a.tur === 'foto') { const n = a.dosya.length - (a.haric?.length || 0); return `<div class="mj-adim-foto">${a.dosya.map((x, j) => `<button type="button" data-foto="${i}.${j}" aria-pressed="${!a.haric?.includes(x)}" aria-label="${j + 1}. fotoğraf"><img src="${esc(x)}" alt="" loading="lazy">${im('tik', 13)}</button>`).join('')}</div><small>${n === a.dosya.length ? `${n} fotoğraf` : `${a.dosya.length} fotoğraftan ${n} tanesi`}. Çıkarmak için fotoğrafa dokun.</small>`; }
      if (a.tur === 'video') return `<div class="mj-adim-dosya"><span class="mj-kapak">${a.kapak ? `<img src="${esc(a.kapak)}" alt="">` : `<video src="${esc(a.adres)}#t=0.1" preload="metadata" muted playsinline></video>`}${im('oynat', 16)}</span><span><b>${esc(a.ad)}</b><small>Video${a.sure ? `, ${sn(a.sure)}` : a.boy ? `, ${esc(a.boy)}` : ''}</small></span></div>`;
      return `<div class="mj-adim-dosya"><span class="mj-pdf">${esc(uzanti(a.ad))}</span><span><b>${esc(a.ad)}</b><small>${esc(a.boy || '')}</small></span>${a.adres ? `<a href="${esc(a.adres)}" target="_blank" rel="noopener" class="metin-btn">Aç</a>` : ''}</div>`;
    };
    const boyYaz = (t) => { const b = boyu(kanalMetni(t, g.kanal), g.kanal), s = KANAL[g.kanal].sinir; return `${b.toLocaleString('tr-TR')} / ${s.toLocaleString('tr-TR')}${b > s ? `, ${bol(kanalMetni(t, g.kanal), g.kanal).length} parça gider` : ''}`; };
    const altYazi = () => (!dolu() || duzenle ? '' : g.kanal === 'wa' ? `<p class="mj-pk-uyari">${im('saat', 16)}24 saat doldu; WhatsApp’ta yalnız onaylı şablon gider.<button type="button" class="metin-btn" data-sek="sablon">Şablonlar</button></p>` : `<p class="mj-pk-uyari">${im('saat', 16)}24 saat doldu. Müşteri yeniden yazmadan ${KANAL[g.kanal].ad} mesajı gitmez.</p>`);
    const sagCiz = () => {
      if (sek === 'sablon') return sablonCiz();
      if (!T) { sag.innerHTML = '<div class="mj-pk-bos">Soldan bir paket seç.</div>'; return; }
      const n = mesajSayisi(giden(), g.kanal), isaret = T.adim.some((a) => a.tur === 'yazi' && /<mark>/.test(isaretli(a.metin, k)));
      sag.innerHTML = `<div class="mj-pk-bas"><input class="mj-pk-ad" value="${esc(T.ad)}" aria-label="Paketin adı" spellcheck="false">${kime}${!duzenle || T.yeni ? '' : `<button type="button" class="cb" data-p="sil" aria-label="Paketi sil" title="Paketi sil">${im('cop', 18)}</button>`}</div>
        <ol class="mj-adimlar">${T.adim.map((a, i) => `<li data-i="${i}"><span class="mj-adim-no">${i + 1}</span><div class="mj-adim-ic">${ic(a, i)}</div><span class="mj-adim-is"><button type="button" class="mj-tut" data-i="${i}" aria-label="Sırasını değiştir, yukarı ve aşağı oklarıyla da taşınır" title="Tutup taşı">${im('tut', 18)}</button><button type="button" data-cikar="${i}" aria-label="Bu adımı çıkar" title="Çıkar">${im('kapat', 15)}</button></span></li>`).join('')}</ol>
        <div class="mj-pk-ekle"><button type="button" data-p="yazi">${im('yazi', 16)}Yazı</button><button type="button" data-p="foto">${im('resim', 16)}Fotoğraf</button><button type="button" data-p="dosya">${im('atac', 16)}Dosya</button>${isaret ? '<span>İşaretli yerler kendiliğinden dolar.</span>' : ''}</div>
        <footer class="mj-pk-alt">${altYazi()}<span class="mj-pk-say">${n ? `<b>${n} mesaj</b>${n > 1 ? ' bu sırayla gider' : ' gider'}` : 'Gidecek bir şey yok'}</span>
          <label class="mj-pk-kaydet" ${(T.degisti || T.yeni) && !duzenle ? '' : 'hidden'}><input type="checkbox" ${T.kaydet || T.yeni ? 'checked' : ''}>${T.yeni ? 'Paketi sakla' : 'Pakete de kaydet'}</label>
          ${duzenle ? `<button type="button" class="btn" data-p="kaydet" ${n && (T.degisti || T.yeni) ? '' : 'disabled'}>${im('tik', 18)}Kaydet</button>` : `<button type="button" class="btn" data-p="gonder" ${n && !dolu() ? '' : 'disabled'}>${im('gonder', 17)}Gönder</button>`}</footer>`;
      // Ad yazılırken sayfa yeniden çizilmez: yoksa addan sonra basılan ilk düğme boşa gider
      $('.mj-pk-ad', sag).oninput = (e) => { T.ad = e.target.value.trim() || 'Adsız paket'; T.degisti = true; $('.mj-pk-kaydet', sag).hidden = duzenle; const b = $('[data-p="kaydet"]', sag); if (b) b.disabled = !mesajSayisi(giden(), g.kanal); };
      $('.mj-pk-kaydet input', sag).onchange = (e) => { T.kaydet = e.target.checked; };
      const y = $('textarea', sag);
      if (y) { const boyla = () => { y.style.height = 'auto'; y.style.height = `${y.scrollHeight + 2}px`; }; boyla(); y.focus({ preventScroll: true }); y.oninput = () => { T.adim[duzen].metin = y.value; T.adim[duzen].degisti = true; $(`[data-boy="${duzen}"]`, sag).textContent = boyYaz(y.value); boyla(); }; }
      kisalt();
      surukle($('.mj-adimlar', sag), tasi);
    };
    const degisti = () => { T.degisti = true; const e = sag.scrollTop, a = $('.mj-adimlar', sag)?.scrollTop || 0; sagCiz(); sag.scrollTop = e; if ($('.mj-adimlar', sag)) $('.mj-adimlar', sag).scrollTop = a; };
    const tasi = (i, j) => { const [a] = T.adim.splice(i, 1); T.adim.splice(j, 0, a); duzen = -1; degisti(); $$('.mj-tut', sag)[j]?.focus({ preventScroll: true }); };
    const adimEkle = (a) => { T.adim.push(a); duzen = a.tur === 'yazi' ? T.adim.length - 1 : -1; degisti(); $('.mj-adimlar', sag).lastElementChild?.scrollIntoView({ block: 'nearest' }); };
    const cihazdan = (tur) => dosyaSec(tur === 'foto' ? 'image/*' : 'application/pdf,video/*', tur === 'foto').then((l) => { if (l.length) adimEkle(tur === 'foto' ? { tur: 'foto', dosya: l.map((x) => x.adres) } : l[0]); });

    // ---------------------------------------------------------------- şablon
    const sablonMetni = (h) => (h ? metinHtml(S.metin) : S.metin).replace(/\{(\d+)\}/g, (_, n) => { const v = S.deger[n - 1]?.trim(); return h ? `<mark ${v ? '' : 'class="mj-bos"'}>${esc(v || S.alan[n - 1][0])}</mark>` : v; });
    const sablonCiz = () => {
      if (!S) { sag.innerHTML = '<div class="mj-pk-bos">Soldan bir şablon seç.</div>'; return; }
      const eksik = S.deger.some((v) => !v.trim()), istemez = (k.kampanyasiz && S.tur === 'Pazarlama') || S.olmaz;
      sag.innerHTML = `<div class="mj-pk-bas"><h2>${esc(S.ad)}</h2>${kime}</div>
        <div class="mj-sb"><div class="mj-sb-ms">${sablonMetni(true).replace(/\n/g, '<br>')}${S.dugme.map((d) => `<span>${im('yanit', 14)}${esc(d)}</span>`).join('')}</div>
          <div class="mj-sb-alan">${S.alan.map(([ad], i) => `<label>${esc(ad)}<input data-alan="${i}" value="${esc(S.deger[i])}" autocomplete="off"></label>`).join('')}</div></div>
        <footer class="mj-pk-alt"><span class="mj-pk-say">${S.olmaz ? esc(S.olmaz) : istemez ? `${esc(k.ad)} kampanya mesajı istemiyor` : eksik ? 'Boş yerleri doldur' : S.tur === 'Pazarlama' ? 'Pazarlama şablonu, yaklaşık 0,01 $' : 'Hizmet şablonu'}</span><button type="button" class="btn" data-p="sablon" ${eksik || istemez ? 'disabled' : ''}>${im('gonder', 17)}Gönder</button></footer>`;
      $$('[data-alan]', sag).forEach((x) => (x.oninput = () => { S.deger[x.dataset.alan] = x.value; const s = x.selectionStart, a = x.dataset.alan; sablonCiz(); const y = $(`[data-alan="${a}"]`, sag); y.focus(); y.setSelectionRange(s, s); }));
    };

    m.addEventListener('click', (e) => {
      const b = e.target.closest('button'), d = b?.dataset;
      if (!b) return;
      if (d.sek) { sek = d.sek; sol.innerHTML = ''; solCiz(); sagCiz(); gor('liste'); }
      else if (d.paket) { sec(M.paketler.find((p) => p.id === d.paket)); solCiz(); sagCiz(); $('.mj-adimlar', sag).scrollTop = 0; gor('on'); }
      else if (d.sablon) { sablonSec(M.sablonlar.find((s) => s.id === d.sablon)); solCiz(); sagCiz(); gor('on'); }
      else if (d.duzen) { duzen = Number(d.duzen); sagCiz(); }
      else if (d.cikar) { const [a] = T.adim.splice(Number(d.cikar), 1), i = Number(d.cikar); duzen = -1; degisti(); bildir(`${TUR[a.tur]} çıkarıldı`, false, { ad: 'Geri al', yap: () => { T.adim.splice(i, 0, a); degisti(); } }); }
      else if (d.foto) { const [i, j] = d.foto.split('.').map(Number), a = T.adim[i], x = a.dosya[j]; a.haric = a.haric?.includes(x) ? a.haric.filter((y) => y !== x) : [...(a.haric || []), x]; degisti(); }
      else if (d.p === 'geri') gor('liste');
      else if (d.p === 'tamami') { const x = b.previousElementSibling; acikYazi.add(T.adim[x.dataset.duzen]); x.classList.remove('uzun'); b.hidden = true; }
      else if (d.p === 'tamam') { duzen = -1; degisti(); }
      else if (d.p === 'yeni') { T = { id: `p${Date.now()}`, ad: 'Yeni paket', adim: [], simge: 'paket', yeni: true, degisti: true }; duzen = -1; solCiz(); sagCiz(); gor('on'); const y = $('.mj-pk-ad', sag); y.focus(); y.select(); }
      else if (d.p === 'yazi') adimEkle({ tur: 'yazi', metin: '' });
      else if (d.p === 'foto') menuAc(b, [...Object.keys(HAZIR).map((ad) => [ad, 'resim', ad]), ['cihaz', 'yukle', 'Cihazdan seç']], (x) => (x === 'cihaz' ? cihazdan('foto') : adimEkle({ tur: 'foto', dosya: HAZIR[x] })), 'Fotoğraf ekle');
      else if (d.p === 'dosya') { const l = [...new Map(M.paketler.flatMap((p) => p.adim).filter((a) => a.tur === 'dosya').map((a) => [a.ad, a])).values()]; menuAc(b, [...l.map((a) => [a.ad, 'dosya', a.ad, a.boy]), ['cihaz', 'yukle', 'Cihazdan seç', 'PDF ya da video']], (x) => (x === 'cihaz' ? cihazdan('dosya') : adimEkle(structuredClone(l.find((a) => a.ad === x)))), 'Dosya ekle'); }
      else if (d.p === 'sil') { const p = M.paketler.find((x) => x.id === T.id); paketSil(T.id); sec(M.paketler[0]); solCiz(); sagCiz(); gor('liste'); bildir(`${p.ad} silindi`, false, { ad: 'Geri al', yap: () => { paketKaydet(p); sec(p); solCiz(); sagCiz(); } }); }
      else if (d.p === 'gonder') {
        const l = giden();
        if (T.kaydet || (T.yeni && $('.mj-pk-kaydet input', sag).checked)) paketKaydet(temiz(l));
        kapat(); paketGonder(g, T.ad, l);
      } else if (d.p === 'kaydet') {
        const p = temiz(giden()); paketKaydet(p); sec(p); solCiz(); sagCiz(); bildir(`${p.ad} kaydedildi`);
      } else if (d.p === 'sablon') { kapat(); gonder(g, { tur: 'sablon', metin: sablonMetni(false), dugme: S.dugme, sablon: S.kod ? { ad: S.kod, dil: S.dil, tur: S.cins, parca: S.deger.length ? [{ type: 'body', parameters: S.deger.map((v, i) => ({ type: 'text', text: v.trim(), ...(S.adli ? { parameter_name: S.adlar[i] } : {}) })) }] : [] } : S.ad }); }
    });
    solCiz(); sagCiz();
    if (!darEkran() && sek === 'paket') $('.mj-pk-alt .btn:not(:disabled)', sag)?.focus({ preventScroll: true });
  }, 'mj-pencere');
}

// Cihazdan dosya seçtirir: [{ ad, boy, adres, tur }]
export function dosyaSec(kabul, cok = true) {
  return new Promise((ok) => {
    const i = Object.assign(document.createElement('input'), { type: 'file', accept: kabul, multiple: cok });
    i.onchange = () => ok(dosyalar([...i.files]));
    i.addEventListener('cancel', () => ok([]));
    i.click();
  });
}
export const dosyalar = (l) => l.map((f) => ({ ad: f.name, boy: f.size > 1e6 ? `${(f.size / 1e6).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(f.size / 1e3))} KB`, adres: URL.createObjectURL(f), tur: f.type.startsWith('image/') ? 'foto' : f.type === 'video/mp4' && f.size <= 16e6 ? 'video' : 'dosya' })); // WhatsApp yalnız MP4 videoyu, en çok 16 MB alır; gerisi dosya olarak gider

// Adımın tutamağından parmakla ya da fareyle sırası değişir; öteki adımlar yer açar
function surukle(ul, bitti) {
  ul.onkeydown = (e) => { const t = e.target.closest('.mj-tut'); if (!t || !/^Arrow(Up|Down)$/.test(e.key)) return; e.preventDefault(); const i = Number(t.dataset.i), j = i + (e.key === 'ArrowUp' ? -1 : 1); if (j >= 0 && j < ul.children.length) bitti(i, j); };
  ul.onpointerdown = (e) => {
    const t = e.target.closest('.mj-tut');
    if (!t || e.button) return;
    e.preventDefault(); t.setPointerCapture(e.pointerId);
    const l = [...ul.children], i0 = Number(t.dataset.i), li = l[i0], b = l.map((x) => x.getBoundingClientRect()), y0 = e.clientY, s0 = ul.scrollTop, bosluk = l.length > 1 ? b[1].top - b[0].bottom : 0;
    let j = i0;
    li.classList.add('suruk'); ul.classList.add('surukluyor');
    t.onpointermove = (ev) => {
      const kenar = ul.getBoundingClientRect();
      if (ev.clientY < kenar.top + 30) ul.scrollTop -= 8; else if (ev.clientY > kenar.bottom - 30) ul.scrollTop += 8;
      const dy = ev.clientY - y0 + ul.scrollTop - s0, orta = b[i0].top + b[i0].height / 2 + dy;
      li.style.transform = `translateY(${dy}px)`;
      j = l.reduce((n, _, x) => n + (x !== i0 && b[x].top + b[x].height / 2 < orta ? 1 : 0), 0);
      l.forEach((x, n) => { if (n !== i0) x.style.transform = n > i0 && n <= j ? `translateY(${-b[i0].height - bosluk}px)` : n < i0 && n >= j ? `translateY(${b[i0].height + bosluk}px)` : ''; });
    };
    t.onpointerup = t.onpointercancel = () => { t.onpointermove = t.onpointerup = t.onpointercancel = null; l.forEach((x) => { x.style.transform = ''; }); li.classList.remove('suruk'); ul.classList.remove('surukluyor'); if (j !== i0) bitti(i0, j); };
  };
}
