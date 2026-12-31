// Barbossa ERP - müşterinin seçimleri: kişiselleştirme (renk, mobilya, döşeme, tik, zemin) ve opsiyonlar. Her değişiklik kendiliğinden kaydolur.
import { $, $$, icerik, esc, ikon, baslik, bekci, bildir, modal, sade } from './ortak.js';
import { V, yukle, kalemleriYukle, gunAy, bugun } from './veri.js';
import { formModal } from './formlar.js';
import { GOVDE, TEAK, ZEMIN, TEZGAH, AHSAP, KUMAS, RAL, RENK_AILESI, TON } from './secenek.js';
import { YER, UST, yerler, kisiselKaydi, kisiselYaz, secildi, cozum, ustRengi, secimler, girildi } from './kisisel.js';
import { KABIN, katalog, opsiyonKaydi, opsiyonYaz, opsiyonlar, opsiyonDurumlari, opsiyonUrunleri, modelHarfi } from './opsiyon.js';
import { GORUNUM, gorunumler, tekneResmi, numune } from './gorsel.js';
import { istenenler } from './satinalma.js';

const numuneHtml = (c, sinif = '') => (c?.gorsel ? `<img class="numune ${sinif}" src="${numune(c.gorsel)}" alt="" loading="lazy" width="168" height="118">` : c?.renk ? `<span class="numune ${sinif}" style="background:${c.renk}"></span>` : `<span class="numune bosta ${sinif}">${c ? ikon('kalem', 15) : ''}</span>`);
const degerYaz = (x) => (x.c ? [x.c.ad, x.c.kod].filter(Boolean).join(', ') : 'Henüz seçilmedi');

// ------------------------------------------------------------------ sipariş sayfasındaki kartlar
export function kisiselKarti(s) {
  const l = secimler(s), bos = l.filter((x) => !x.c), son = bos.map((x) => x.son).filter(Boolean).sort()[0];
  if (!girildi(s)) return `<section class="kart"><h2>Kişiselleştirme</h2><p class="soluk" style="margin:0 0 9px">Gövde rengi, mobilya, döşeme, tik ve zemin seçimleri girilmedi.</p><a class="btn ikincil kucuk" href="#/secim/${s.id}">Seçimleri gir</a></section>`;
  return `<section class="kart"><div class="bb-satir"><h2>Kişiselleştirme</h2><a class="metin-btn ic" href="#/secim/${s.id}">Düzenle</a></div><a href="#/secim/${s.id}" class="mini-tekne" data-tekne="${gorunumler(s.model)[0] || ''}" aria-label="Teknenin seçilen renkleri"></a>
    <div class="secim-ozet">${l.filter((x) => x.c).map((x) => `<div>${numuneHtml(x.c, 'kucuk')}<span><span class="soluk">${x.no ? `${x.no}. ` : ''}${esc(x.ad)}</span>${esc(degerYaz(x))}</span></div>`).join('')}</div>
    ${bos.length ? `<div class="gec" style="margin-top:8px;font-size:13px">${bos.length} seçim bekleniyor: ${esc(bos.map((x) => x.ad.toLocaleLowerCase('tr-TR')).join(', '))}${son ? `. En yakın son gün ${gunAy(son)}` : ''}</div>` : ''}</section>`;
}
export function opsiyonKarti(s) {
  const l = opsiyonDurumlari(s, istenenler(s.id)), alinacak = l.filter((x) => x.d === 'yok' || (x.d === 'istendi' && x.eksik)).length;
  return `<section class="kart"><div class="bb-satir"><h2>Opsiyonlar</h2>${l.length ? `<a class="metin-btn ic" href="#/secim/${s.id}/opsiyon">Düzenle</a>` : ''}</div>
    ${l.length ? `<div class="ops-liste">${l.map((x) => `<div><span class="esnek">${esc(x.o.ad)}</span><span class="rozet ${x.sinif}">${x.yazi}</span></div>`).join('')}</div>${alinacak ? `<a class="btn ikincil kucuk" style="margin-top:10px" href="#/satinalma?tekne=${s.id}&sec=opsiyon">${ikon('satinalma', 16)}Alınacakları satın almaya yaz</a>` : ''}`
    : `<p class="soluk" style="margin:0 0 9px">Müşterinin aldığı opsiyonlar girilmedi.</p><a class="btn ikincil kucuk" href="#/secim/${s.id}/opsiyon">Opsiyonları gir</a>`}</section>`;
}
// Kartın içindeki tekne fotoğrafı arkadan çizilir; internet yoksa yeri boş kalmaz, gizlenir
const mini = { a: '', c: null };
export async function miniTekne(s) {
  const el = $('[data-tekne]');
  if (!el) return;
  const r = kisiselKaydi(s.id), a = `${s.id}${JSON.stringify(r)}`;
  if (mini.a !== a) { mini.a = a; mini.c = el.dataset.tekne ? tekneResmi(el.dataset.tekne, r, 960).catch(() => null) : null; }
  const c = await mini.c;
  if (!c) mini.a = '';
  if (!el.isConnected) return;
  if (c) el.replaceChildren(c); else el.hidden = true;
}

// ------------------------------------------------------------------ seçim sayfası
const HANGI = { govde: ['side', 'fly', 'alya'], ust: ['side', 'fly'], mobilya: ['salon', 'a8-interior'], d1: ['aft', 'a8-cockpit'], d2: ['salon', 'a8-interior'], d3: ['top'], teak: ['aft', 'a8-cockpit'], zemin: ['salon'], tezgah: ['galley', 'a8-interior'] };
let sonGorunum = '';
export async function gorSecim(id, bolum) {
  const gecerli = bekci();
  await yukle(); await kalemleriYukle();
  if (!gecerli()) return;
  const s = V.siparisler.find((x) => x.id === Number(id));
  if (!s) { baslik('Seçimler'); icerik.innerHTML = '<div class="bos">Sipariş bulunamadı. <a href="#/siparisler">Siparişlere dön</a></div>'; return; }
  baslik('Müşterinin seçimleri', { alt: `<a href="#/tekne/${s.id}">${esc(s.ad)}</a>, ${esc(s.model)}`, eylem: `<a class="btn ikincil" href="#/ozet/${s.id}">${ikon('ozet', 17)}Müşteri özeti</a>` });
  const temiz = ({ _k, ...r }) => r, G = gorunumler(s.model);
  let R = temiz(kisiselKaydi(s.id)), O = temiz(opsiyonKaydi(s.id)), g = G.includes(sonGorunum) ? sonGorunum : G[0], no = 0;
  icerik.innerHTML = `<div class="iki secim-sayfa"><div class="genisce"><div class="sahne-kutu"><div class="sahne" id="sahne"><span class="soluk">Fotoğraf hazırlanıyor…</span></div>
        <div class="suzgec" id="gorunum" role="group" aria-label="Görünüm">${G.map((x) => `<button type="button" data-g="${x}">${GORUNUM[x][0]}</button>`).join('')}</div></div></div>
      <div><section><div class="bb-satir"><h2>Kişiselleştirme</h2><span class="soluk" id="k-sayi"></span></div><div class="kutu" id="k-liste"></div></section></div></div>
    <section class="bolum" id="opsiyon"><div class="bb-satir"><h2>Opsiyonlar</h2><span class="soluk" id="o-sayi"></span></div><div id="o-liste"></div></section>`;

  // --- fotoğraf
  const sahne = async () => {
    const bu = ++no, kutu = $('#sahne');
    sonGorunum = g;
    $$('#gorunum button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.g === g));
    if (!g) { kutu.innerHTML = '<span class="soluk">Bu model için fotoğraf yok.</span>'; return; }
    kutu.classList.add('bekliyor');
    const c = await tekneResmi(g, R, 960).catch(() => null);
    if (bu !== no || !gecerli()) return;
    kutu.classList.remove('bekliyor');
    if (c) kutu.replaceChildren(c); else kutu.innerHTML = '<span class="soluk">Fotoğraf açılamadı. İnternet gelince yeniden dene.</span>';
  };
  $$('#gorunum button').forEach((b) => (b.onclick = () => { g = b.dataset.g; sahne(); }));
  const goster = (k) => { if (!GORUNUM[g]?.[1].includes(k === 'ust' ? 'govde' : k) || (HANGI[k] && !HANGI[k].includes(g) && k !== 'govde' && k !== 'ust')) g = (HANGI[k] || []).find((x) => G.includes(x)) || g; sahne(); };

  // --- kişiselleştirme
  const kYaz = async (k, d) => { const y = { ...R }; if (d && Object.keys(d).length) y[k] = d; else delete y[k]; await kisiselYaz(s.id, y); R = y; kCiz(); goster(k); };
  const kCiz = () => {
    const l = yerler(s.model), bos = secimler(s, R).filter((x) => !x.c).length;
    $('#k-sayi').textContent = bos ? `${bos} seçim bekleniyor` : 'Hepsi seçildi';
    $('#k-liste').innerHTML = l.map((y) => {
      const d = R[y.k] || {}, c = cozum(y.tur, d), son = d.son && !c ? `<span class="${d.son < bugun() ? 'gec' : 'soluk'}">En geç ${gunAy(d.son)}</span>` : '';
      return `<button type="button" class="yer" data-yer="${y.k}">${numuneHtml(c)}<span class="esnek"><span class="soluk">${y.no ? `${y.no}. ` : ''}${esc(y.ad)}</span><b class="${c || d.yok ? '' : 'gec'}">${d.yok ? 'Bu teknede yok' : esc(c ? c.ad : 'Henüz seçilmedi')}</b>${c?.kod ? `<span class="soluk">${esc(c.kod)}</span>` : son}</span>${ikon('ileri', 16)}</button>
        ${y.k === 'govde' && c ? `<div class="yer ust">${numuneHtml(d.ust ? { renk: ustRengi(R) } : null)}<span class="esnek"><span class="soluk">Üst bina ve güverte</span><span class="uc" role="group" aria-label="Üst bina ve güverte">${Object.entries(UST).map(([k, a]) => `<button type="button" data-ust="${k}" aria-pressed="${d.ust === k}">${a}</button>`).join('')}</span></span></div>` : ''}`;
    }).join('');
    $$('[data-yer]').forEach((b) => (b.onclick = () => secici(YER.find((y) => y.k === b.dataset.yer), R[b.dataset.yer] || {}, (d) => kYaz(b.dataset.yer, d))));
    $$('[data-ust]').forEach((b) => (b.onclick = () => kYaz('govde', { ...R.govde, ust: b.dataset.ust }).then(() => goster('ust'))));
  };

  // --- opsiyonlar
  const oYaz = async (y) => { await opsiyonYaz(s.id, y); O = y; oCiz(); };
  const oCiz = () => {
    const once = istenenler(s.id), D = new Map(opsiyonDurumlari(s, once).map((x) => [x.o.k, x])), sec = new Set(O.s || []), K = katalog(s.model), n = opsiyonUrunleri(s).filter((u) => !once.get(u.a)).length;
    const satir = (o, var_) => { const d = D.get(o.k); return `<label class="secim ${var_ ? 'secili' : ''}"><input type="checkbox" data-o="${esc(o.k)}" ${var_ ? 'checked' : ''}><span class="esnek"><b>${esc(o.ad)}</b>${o.not ? `<span class="soluk">${esc(o.not)}</span>` : ''}</span>${d ? `<span class="rozet ${d.sinif}">${d.yazi}</span>` : ''}</label>`; };
    $('#o-sayi').textContent = D.size ? `${D.size} opsiyon alındı` : '';
    $('#o-liste').innerHTML = `<div class="kutu ops-secim">${K.map((o) => satir(opsiyonlar(s, O).find((x) => x.k === o.k) || o, sec.has(o.k))).join('')}${(O.ek || []).map((o) => satir(o, true)).join('')}</div>
      ${modelHarfi(s.model) !== 'a' ? `<div class="satir" style="margin-top:10px;flex-wrap:wrap"><span style="font-weight:600;font-size:13.5px">Misafir kabini</span><span class="uc" role="group" aria-label="Misafir kabini">${Object.entries(KABIN).map(([k, a]) => `<button type="button" data-kabin="${k}" aria-pressed="${O.kabin === k}">${a}</button>`).join('')}</span></div>` : ''}
      <div class="dugmeler"><button type="button" class="btn ikincil" id="o-ek">${ikon('arti', 16)}Listede olmayan opsiyon</button>${n ? `<a class="btn" href="#/satinalma?tekne=${s.id}&sec=opsiyon">${ikon('satinalma', 17)}Alınacak ${n} ürünü satın almaya yaz</a>` : ''}</div>`;
    $$('[data-o]').forEach((c) => (c.onchange = async () => {
      const k = c.dataset.o, d = D.get(k), elle = (O.ek || []).some((x) => x.k === k);
      if (!c.checked && d && !['is', 'yok'].includes(d.d) && !confirm(`${d.o.ad} için satın alma yapılmış (${d.yazi.toLocaleLowerCase('tr-TR')}). Opsiyonlardan çıkarılsın mı? Satın alma talebi olduğu gibi kalır.`)) { c.checked = true; return; }
      if (elle) { if (!d || confirm(`${d.o.ad} silinsin mi?`)) await oYaz({ ...O, ek: O.ek.filter((x) => x.k !== k) }); else c.checked = true; return; }
      const y = new Set(O.s || []); if (c.checked) { y.add(k); if (k === 'rod') y.delete('rodx'); if (k === 'rodx') y.delete('rod'); } else y.delete(k); // aynı yerin iki seçeneği
      await oYaz({ ...O, s: [...y] });
    }));
    $$('[data-kabin]').forEach((b) => (b.onclick = () => oYaz({ ...O, kabin: O.kabin === b.dataset.kabin ? '' : b.dataset.kabin })));
    $('#o-ek').onclick = () => formModal('Listede olmayan opsiyon', [{ k: 'ad', l: 'Opsiyon', zorunlu: true }, { k: 'not', l: 'Açıklama, ölçü ya da marka' }, { k: 'al', l: 'Satın alınacak', t: 'onay' }], { al: true }, async (y) => { await oYaz({ ...O, ek: [...(O.ek || []), { k: 'e' + Date.now().toString(36), ...y }] }); bildir('Eklendi'); }, null, { dugme: 'Ekle', alt: '<p class="soluk" style="margin:0">Müşterinin mektubunda da bu adla yazar.</p>' });
  };
  kCiz(); oCiz(); sahne();
  if (bolum) $('#opsiyon').scrollIntoView({ block: 'start' });
}

// ------------------------------------------------------------------ seçici pencere: numune ızgarası, arama ve süzgeç; ayrıca son gün, elle yazma, teknede yok
const hucre = (id, ad, kod, gorsel, renk, secili) => `<button type="button" class="num" data-id="${esc(id)}" aria-pressed="${secili}">${gorsel ? `<img src="${numune(gorsel)}" alt="" loading="lazy" width="168" height="118">` : `<i style="background:${renk}"></i>`}<b>${esc(ad)}</b>${kod ? `<small>${esc(kod)}</small>` : ''}</button>`;
const suz = { ahsap: '', kumas: '', tip: '' };
function secici(y, d, yaz) {
  const t = y.tur, L = { govde: GOVDE.map(([i, a, r]) => [i, a, RAL.has(i) ? `RAL ${i}` : '', '', r]), ahsap: AHSAP.map(([i, a, k, es]) => [i, a || 'Ahşap desen', /^\d/.test(i) ? `GLM ${i}` : '', `wood/${i}`, '', k, es]), kumas: KUMAS.map(([i, a, k, f, tip]) => [i, a, k, `fab/${i}`, '', f, tip]), teak: TEAK.map(([i, a]) => [i, a, '', `teak/${i}`]), zemin: ZEMIN.map(([i, a]) => [i, a, i, `floor/${i}`]), tezgah: TEZGAH.map(([i, a]) => [i, a, /^\d/.test(i) ? i : '', `counter/${i}`]) }[t];
  const buyuk = t === 'ahsap' || t === 'kumas';
  suz.tip = t === 'kumas' && y.k === 'd4' ? 'v' : ''; suz[t] = '';
  const cip = (ad, l) => `<div class="suzgec" data-suz="${ad}">${[['', 'Hepsi'], ...l].map(([k, a]) => `<button type="button" data-k="${k}">${a}</button>`).join('')}</div>`;
  modal(`<h2>${y.no ? `${y.no}. ` : ''}${esc(y.ad)}</h2>
    ${buyuk ? `<input type="search" id="s-ara" autocomplete="off" placeholder="${t === 'ahsap' ? 'Ağaç adı ya da GLM kodu' : 'Kumaş adı ya da kodu'}" aria-label="Ara" style="margin:8px 0">${t === 'ahsap' ? cip('ahsap', Object.entries(TON)) : cip('tip', [['k', 'Kumaş'], ['v', 'Vinil']]) + cip('kumas', Object.entries(RENK_AILESI))}` : ''}
    <div class="numuneler ${buyuk ? '' : 'az'}" id="s-liste"></div>
    ${t === 'govde' ? `<div class="satir ral-satir"><label for="s-ral">Başka RAL kodu</label><input id="s-ral" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="5002" value="${esc(d.ral || '')}"><span class="numune" id="s-renk"></span><button type="button" class="btn kucuk" id="s-ral-tamam" disabled>Bu rengi seç</button></div>` : ''}
    <details class="ek"><summary>Sitede yoksa ya da bu teknede olmayacaksa</summary><div class="satir" style="margin-top:8px"><input id="s-elle" autocomplete="off" placeholder="Seçimi elle yaz" aria-label="Seçimi elle yaz" value="${esc(d.elle || '')}"><button type="button" class="btn ikincil kucuk" id="s-elle-tamam">Yaz</button></div><button type="button" class="btn ikincil kucuk" id="s-yok" style="margin-top:9px">Bu teknede yok</button></details>
    <div class="satir son-gun" ${secildi(d) || d.yok ? 'hidden' : ''}><label for="s-son">Henüz seçmediyse en geç</label><input type="date" id="s-son" value="${esc(d.son || '')}"></div>
    <div class="dugmeler">${secildi(d) || d.yok ? '<button type="button" class="btn ikincil" id="s-kaldir">Seçimi kaldır</button>' : ''}<button type="button" class="btn ikincil" data-kapat>Kapat</button></div>`, (m, kapat) => {
    const son = () => $('#s-son', m).value || '', bitir = async (yeni) => { kapat(); await yaz({ ...yeni, ...(yeni.id || yeni.ral || yeni.elle ? (t === 'govde' ? { ust: d.ust || 'beyaz' } : {}) : {}), ...(son() ? { son: son() } : {}) }); };
    const ciz = () => {
      const kel = sade($('#s-ara', m)?.value || '').split(' ').filter(Boolean), l = L.filter((x) => (!buyuk || !suz[t] || x[5] === suz[t]) && (t !== 'kumas' || !suz.tip || x[6] === suz.tip) && kel.every((w) => sade(`${x[1]} ${x[2]} ${x[0]} ${t === 'ahsap' ? x[6] : ''}`).includes(w)));
      $('#s-liste', m).innerHTML = l.map(([i, a, k, r, renk]) => hucre(i, a, k, r, renk, d.id === i)).join('') || '<div class="bos">Bulunamadı.</div>';
      $$('[data-id]', m).forEach((b) => (b.onclick = () => bitir({ id: b.dataset.id })));
      $$('[data-suz]', m).forEach((k) => $$('button', k).forEach((b) => b.setAttribute('aria-pressed', suz[k.dataset.suz] === b.dataset.k)));
    };
    $$('[data-suz] button', m).forEach((b) => (b.onclick = () => { suz[b.parentElement.dataset.suz] = b.dataset.k; ciz(); }));
    $('#s-ara', m)?.addEventListener('input', ciz);
    const ral = $('#s-ral', m);
    if (ral) { const bak = () => { const v = ral.value.trim(), r = RAL.get(v); $('#s-renk', m).style.background = r || ''; $('#s-ral-tamam', m).disabled = !r; if (v.length === 4 && !r) bildir(`RAL ${v} diye bir kod yok`, true); }; ral.oninput = bak; bak(); $('#s-ral-tamam', m).onclick = () => { const v = ral.value.trim(); bitir(GOVDE.some((x) => x[0] === v) ? { id: v } : { ral: v }); }; }
    $('#s-elle-tamam', m).onclick = () => { const v = $('#s-elle', m).value.trim(); if (v) bitir({ elle: v }); else $('#s-elle', m).focus(); };
    $('#s-yok', m).onclick = () => bitir({ yok: 1 });
    $('#s-kaldir', m)?.addEventListener('click', () => bitir({}));
    $('#s-son', m).onchange = async () => { const { son: _, ...r } = d; d = { ...r, ...(son() ? { son: son() } : {}) }; await yaz(d); bildir(son() ? `En geç ${gunAy(son())}` : 'Son gün kaldırıldı'); };
    ciz();
  }, 'genis');
}
