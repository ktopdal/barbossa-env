// Barbossa ERP - kabuk ve kalıp maliyeti, tekne bazlı maliyet
import { $, $$, icerik, esc, ikon, adetFmt, baslik, bekci, bildir, excelDugme, genisYazi } from './ortak.js';
import { V, yukle, kalemleriYukle, tekneOzeti, maliyetOzeti, kabukModelleri, eurDeger, ayar, ayarYaz, dv, eu, topla, tedAd, gunAy } from './veri.js';
import { formModal, maliyetFormu, baglaSatirlar } from './formlar.js';
import { maliyetHtml } from './tekne.js';
import { listeIndir } from './yedek.js';

const E = (m, alan) => eurDeger(m[alan], m.doviz);
const grupla = (l, f) => { const g = new Map(); for (const m of l) { const k = f(m) || 'Diğer'; if (!g.has(k)) g.set(k, []); g.get(k).push(m); } return [...g]; };
const bos = (yazi) => `<span class="soluk">${yazi}</span>`;
// Excel'in sayfa altı notları; programdan da düzenlenir
const notKarti = (k, ad) => `<section class="bolum"><div class="bb-satir"><h2>${ad}</h2><button type="button" class="metin-btn" data-notduz="${k}">${ayar(k) ? 'Düzenle' : 'Not yaz'}</button></div>${ayar(k) ? `<div class="kart" style="white-space:pre-line">${esc(ayar(k))}</div>` : ''}</section>`;
function ortakBagla(yenile) {
  baglaSatirlar(icerik, yenile);
  $$('[data-yeni-mal]').forEach((b) => (b.onclick = () => maliyetFormu(JSON.parse(b.dataset.yeniMal), yenile)));
  $$('[data-notduz]').forEach((b) => (b.onclick = () => formModal('Not', [{ k: 'not', l: 'Not', t: 'uzun' }], { not: ayar(b.dataset.notduz) || '' }, async (y) => { await ayarYaz(b.dataset.notduz, y.not); bildir('Kaydedildi'); yenile(); })));
}

// ------------------------------------------------------------------ kabuk ve kalıp
export async function gorKabukKalip(tur = 'kabuk', n = '1') {
  const gecerli = bekci();
  baslik('Kabuk ve kalıp maliyeti', { geri: false, alt: null });
  await yukle();
  if (!gecerli()) return;
  const modeller = kabukModelleri(), i = Math.max(0, Math.min(modeller.length - 1, Number(n || 1) - 1)), kabuk = tur === 'kabuk', yenile = () => gorKabukKalip(tur, n);
  const l = V.maliyet.filter((m) => (kabuk ? m.kapsam === 'kabuk' && m.model === modeller[i] : m.kapsam === 'kalip'));
  baslik('Kabuk ve kalıp maliyeti', { geri: false, alt: genisYazi(kabuk ? `Bir ${esc(modeller[i] || '')} kabuğuna giden malzeme` : 'Bütün Sky 11\'lerin ortak yatırımı; tek teknenin maliyetine yazılmaz. Kalan ödeme, günüyle nakit planına girer.'),
    eylem: `${excelDugme('k-excel')}<button type="button" class="btn" data-yeni-mal="${esc(JSON.stringify(kabuk ? { kapsam: 'kabuk', doviz: 'EUR', model: modeller[i] } : { kapsam: 'kalip', doviz: 'TRY', model: 'Sky 11' }))}">${ikon('arti', 17)}${kabuk ? 'Malzeme ekle' : 'Kalem ekle'}</button>` });
  const sekme = `<nav class="sekmeler" aria-label="Bölümler">${modeller.map((m, j) => `<a href="#/maliyet/kabuk/${j + 1}" ${kabuk && i === j ? 'aria-current="page"' : ''}>${esc(m)} kabuğu</a>`).join('')}<a href="#/maliyet/kalip" ${kabuk ? '' : 'aria-current="page"'}>Kalıp, çizim ve model</a></nav>`;
  icerik.innerHTML = sekme + (kabuk ? kabukHtml(l, modeller[i]) : kalipHtml(l));
  $('#k-excel').onclick = () => (kabuk ? listeIndir(`Kabuk_${modeller[i]}`, ['Bölüm', 'Aşama', 'Malzeme', 'Marka', 'Tedarikçi', 'Gereken', 'Birim', 'Stok', 'Alım adımı', 'Bir tekne için alınacak', 'Birim fiyat', 'Toplam', 'Para', 'Toplam €', 'Not'], l.map((m) => [m.bolum, m.sistem, m.urun, m.marka, m.tedarikci, m.miktar, m.birim, m.hazir, adim(m), m.hedef, m.plan_birim, m.plan_toplam, m.doviz, E(m, 'plan_toplam'), m.notlar]))
    : listeIndir('Kalip', ['Bölüm', 'Kalıp ya da parça', 'İş', 'Tedarikçi', 'Planlanan', 'Gerçekleşen', 'Ödenen', 'Kalan ödeme', 'Ödeme günü', 'Para', 'Not'], l.map((m) => [m.bolum, m.sistem, m.urun, m.tedarikci, m.plan_toplam, m.gerceklesen, m.odenen, m.kalan_odeme, m.odeme_gunu, m.doviz, m.notlar])));
  ortakBagla(yenile);
}
const adim = (m) => Number(m.kod?.match(/^adim:([\d.]+)$/)?.[1]) || null, mk = (n, b) => (n == null ? '' : `${adetFmt(n)} ${esc(b || '')}`.trim());

function kabukHtml(l, model) {
  const top = topla(l, (m) => E(m, 'plan_toplam')), fiyatsiz = l.filter((m) => m.plan_birim == null).length, miktarsiz = l.filter((m) => m.miktar == null).length, tekne = V.siparisler.filter((s) => s.model === model).map(tekneOzeti).filter((t) => t.oran < 1).length;
  return `<div class="sayilar"><div class="sayi-kutu vurgu"><div class="e">Bir kabuğun bilinen malzemesi</div><b>${eu(top)}</b><div class="a">${l.length} malzeme</div></div>
      <div class="sayi-kutu"><div class="e">Kabuğu bitmeyen ${esc(model)}</div><b>${tekne} tekne</b><div class="a">${tekne ? `bilinen toplam ${eu(top * tekne)}` : ''}</div></div>
      <div class="sayi-kutu"><div class="e">Eksik bilgi</div><b>${fiyatsiz + miktarsiz ? `${l.filter((m) => m.plan_toplam == null).length} malzeme` : 'Yok'}</b><div class="a">${[fiyatsiz && `${fiyatsiz} fiyat`, miktarsiz && `${miktarsiz} miktar`].filter(Boolean).join(', ')}</div></div></div>
    <div class="kutu yalniz-genis"><table class="t"><thead><tr><th scope="col">Malzeme</th><th scope="col">Aşama</th><th scope="col">Tedarikçi</th><th scope="col" class="n">Gereken</th><th scope="col" class="n">Stok</th><th scope="col" class="n">Alım adımı</th><th scope="col" class="n">Tekne başına alım</th><th scope="col" class="n">Birim fiyat</th><th scope="col" class="n">Toplam</th></tr></thead><tbody>
      ${grupla(l, (m) => m.bolum).map(([b, ms]) => `<tr class="bant"><td colspan="8">${esc(b)}</td><td class="n">${topla(ms, (m) => E(m, 'plan_toplam')) ? eu(topla(ms, (m) => E(m, 'plan_toplam'))) : ''}</td></tr>${ms.map((m) => `<tr data-mal="${m.id}"><th scope="row">${esc(m.urun)}${m.marka ? ` <span class="soluk">${esc(m.marka)}</span>` : ''}${m.notlar ? `<div class="soluk">${esc(m.notlar)}</div>` : ''}</th><td>${esc(m.sistem)}</td><td>${m.tedarikci ? esc(tedAd(m.tedarikci)) : ''}</td><td class="n">${mk(m.miktar, m.birim) || bos('Yazılmadı')}</td><td class="n">${mk(m.hazir, m.birim)}</td><td class="n">${mk(adim(m), m.birim)}</td><td class="n">${mk(m.hedef, m.birim)}</td><td class="n">${m.plan_birim != null ? dv(m.plan_birim, m.doviz) : bos('Yazılmadı')}</td><td class="n">${m.plan_toplam != null ? `<b>${dv(m.plan_toplam, m.doviz)}</b>` : ''}</td></tr>`).join('')}`).join('')}</tbody></table></div>
    <div class="alim-liste dar-liste">${grupla(l, (m) => m.bolum).map(([b, ms]) => `<h3>${esc(b)}<span>${topla(ms, (m) => E(m, 'plan_toplam')) ? eu(topla(ms, (m) => E(m, 'plan_toplam'))) : ''}</span></h3>${ms.map((m) => `<div class="secim" data-mal="${m.id}" role="button" tabindex="0"><span class="esnek"><b>${esc(m.urun)}</b><span class="soluk">${[m.sistem, m.marka].filter(Boolean).map(esc).concat(m.tedarikci ? `<u>${esc(tedAd(m.tedarikci))}</u>` : []).join(' · ')}</span><span class="soluk">${[m.miktar != null ? `${mk(m.miktar, m.birim)} gerekir` : 'miktarı yazılmadı', Number(m.hazir) ? `stok ${mk(m.hazir, m.birim)}` : '', adim(m) ? `${mk(adim(m), m.birim)} adımla alınır` : '', m.hedef != null ? `tekne başına ${mk(m.hedef, m.birim)}` : ''].filter(Boolean).join(', ')}</span>${m.notlar ? `<span class="soluk">${esc(m.notlar)}</span>` : ''}</span><span class="mik">${m.plan_toplam != null ? dv(m.plan_toplam, m.doviz) : m.plan_birim != null ? `${dv(m.plan_birim, m.doviz)}<br><span class="soluk">birimi</span>` : bos('Fiyat yok')}</span></div>`).join('')}`).join('')}</div>
    ${notKarti('kabuk_notlari', 'Notlar')}`;
}
function kalipHtml(l) {
  const kutu = (ad, alan) => { const v = l.filter((m) => m[alan] != null); return `<div class="sayi-kutu"><div class="e">${ad}</div><b>${v.length ? eu(topla(v, (m) => E(m, alan))) : 'Yazılmadı'}</b></div>`; };
  const para = (m, alan) => (m[alan] != null ? dv(m[alan], m.doviz) : '');
  return `<div class="sayilar">${kutu('Planlanan', 'plan_toplam')}${kutu('Gerçekleşen', 'gerceklesen')}${kutu('Ödenen', 'odenen')}${kutu('Kalan ödeme', 'kalan_odeme')}</div>
    <div class="kutu yalniz-genis"><table class="t"><thead><tr><th scope="col">İş</th><th scope="col">Kalıp ya da parça</th><th scope="col">Tedarikçi</th><th scope="col" class="n">Planlanan</th><th scope="col" class="n">Gerçekleşen</th><th scope="col" class="n">Ödenen</th><th scope="col" class="n">Kalan</th><th scope="col">Ödeme günü</th></tr></thead><tbody>
      ${grupla(l, (m) => m.bolum).map(([b, ms]) => `<tr class="bant"><td colspan="8">${esc(b)}</td></tr>${ms.map((m) => `<tr data-mal="${m.id}"><th scope="row">${esc(m.urun)}${m.notlar ? `<div class="soluk">${esc(m.notlar)}</div>` : ''}</th><td>${esc(m.sistem)}</td><td>${m.tedarikci ? esc(tedAd(m.tedarikci)) : ''}</td><td class="n">${para(m, 'plan_toplam') || bos('Yazılmadı')}</td><td class="n">${para(m, 'gerceklesen')}</td><td class="n">${para(m, 'odenen')}</td><td class="n">${para(m, 'kalan_odeme')}</td><td>${m.odeme_gunu ? gunAy(m.odeme_gunu) : ''}</td></tr>`).join('')}`).join('')}</tbody></table></div>
    <div class="alim-liste dar-liste">${grupla(l, (m) => m.bolum).map(([b, ms]) => `<h3>${esc(b)}<span>${ms.length}</span></h3>${ms.map((m) => `<div class="secim" data-mal="${m.id}" role="button" tabindex="0"><span class="esnek"><b>${esc(m.urun)}</b><span class="soluk">${[m.sistem, m.tedarikci && tedAd(m.tedarikci), m.odenen != null ? `ödenen ${para(m, 'odenen')}` : '', Number(m.kalan_odeme) ? `kalan ${para(m, 'kalan_odeme')}` : ''].filter(Boolean).map(esc).join(' · ')}</span>${m.notlar ? `<span class="soluk">${esc(m.notlar)}</span>` : ''}</span><span class="mik">${para(m, 'gerceklesen') || para(m, 'plan_toplam') || bos('Tutar yok')}</span></div>`).join('')}`).join('')}</div>`;
}

// ------------------------------------------------------------------ tekne bazlı maliyet
const KOLON = [['motor', 'Motor ve elektrik'], ['kabuk', 'Kabuk'], ['donanim', 'Donanım'], ['iscilik', 'İşçilik'], ['uretim', 'Üretim'], ['opsiyon', 'Opsiyonlar'], ['ek', 'Ek masraf'], ['diger', 'Diğer']];
export async function gorTekneMaliyet(id) {
  const gecerli = bekci();
  if (!id) baslik('Tekne bazlı maliyet', { geri: false, alt: null });
  await yukle(); await kalemleriYukle();
  if (!gecerli()) return;
  const yenile = () => gorTekneMaliyet(id), ozet = (s) => { const t = tekneOzeti(s); return { s, t, m: maliyetOzeti(t, V.kalemler.filter((k) => k.sayfa_id === s.sayfa_id)) }; };
  if (id) return tekneninki(V.siparisler.find((x) => x.id === Number(id)) || V.siparisler[0], ozet, yenile);
  const l = V.siparisler.map(ozet), al = (x, k, alan) => x.m.satirlar.find((r) => r.k === k)?.[alan] ?? null, kol = KOLON.filter(([k]) => l.some((x) => al(x, k, 'plan') || al(x, k, 'ger')) || ['motor', 'kabuk', 'donanim', 'iscilik'].includes(k));
  baslik('Tekne bazlı maliyet', { geri: false, alt: 'Üstte gerçekleşen, altında planlanan; euro.', eylem: excelDugme('tm-excel') });
  $('#tm-excel').onclick = () => listeIndir('Tekne_maliyeti', ['Tekne', 'Model', ...kol.flatMap(([, ad]) => [`${ad}, plan`, `${ad}, gerçekleşen`]), 'Bilinen plan', 'Gerçekleşen', 'Sözleşme', 'Beklenen kâr'], l.map((x) => [x.s.ad, x.s.model, ...kol.flatMap(([k]) => [al(x, k, 'plan'), al(x, k, 'ger')]), x.m.plan, x.m.ger, x.t.bedel, x.m.kar]));
  const hucre = (p, g) => (!p && !g ? '<span class="soluk">–</span>' : `<b>${g ? eu(g) : '0 €'}</b>${p != null ? `<div class="soluk">${eu(p)}</div>` : ''}`);
  icerik.innerHTML = `<div class="sayilar"><div class="sayi-kutu"><div class="e">Bilinen plan</div><b>${eu(topla(l, (x) => x.m.plan))}</b><div class="a">${l.length} tekne</div></div><div class="sayi-kutu vurgu"><div class="e">Gerçekleşen</div><b>${eu(topla(l, (x) => x.m.ger))}</b></div><div class="sayi-kutu"><div class="e">Kârı hesaplanabilen</div><b>${l.filter((x) => x.m.kar != null).length} / ${l.length}</b><div class="a">Donanım fiyatı ve işçilik girilince çıkar</div></div></div>
    <div class="kutu"><table class="t sabit"><thead><tr><th scope="col">Tekne</th>${kol.map(([, ad]) => `<th scope="col" class="n">${ad}</th>`).join('')}<th scope="col" class="n">Toplam</th><th scope="col" class="n">Sözleşme</th><th scope="col" class="n">Kâr</th></tr></thead><tbody>
      ${l.map((x) => `<tr data-git="#/maliyet/tekne/${x.s.id}"><th scope="row"><a href="#/maliyet/tekne/${x.s.id}" style="color:inherit;text-decoration:none">${esc(x.s.ad)}</a><div class="soluk">${esc(x.s.model)}</div></th>${kol.map(([k]) => `<td class="n">${hucre(al(x, k, 'plan'), al(x, k, 'ger'))}</td>`).join('')}<td class="n">${hucre(x.m.plan, x.m.ger)}</td><td class="n">${x.t.bedel != null ? eu(x.t.bedel) : '<span class="gec">Yazılmadı</span>'}</td><td class="n">${x.m.kar != null ? `<b class="${x.m.kar < 0 ? 'eksi' : 'arti'}">${eu(x.m.kar)}</b>` : '<span class="soluk">Eksik bilgi</span>'}</td></tr>`).join('')}</tbody></table></div>`;
  ortakBagla(yenile);
}
function tekneninki(s, ozet, yenile) {
  if (!s) { baslik('Tekne bazlı maliyet'); icerik.innerHTML = '<div class="bos">Tekne yok.</div>'; return; }
  const x = ozet(s), l = V.maliyet.filter((m) => m.kapsam === 'tekne' && m.siparis_id === s.id && m.bolum !== 'İşçilik');
  baslik(`${s.ad} maliyeti`, { alt: `<a href="#/maliyet/tekne">Bütün tekneler</a> · <a href="#/tekne/${s.id}">Sipariş sayfası</a>`, eylem: `${excelDugme('mo-excel')}<button type="button" class="btn" data-yeni-mal="${esc(JSON.stringify({ kapsam: 'tekne', doviz: 'EUR', siparis_id: s.id, bolum: 'Motor Bileşenleri' }))}">${ikon('arti', 17)}Motor ya da elektrik kalemi</button>` });
  const tutar = (m) => (m.plan_toplam != null ? `<b>${dv(m.plan_toplam, m.doviz)}</b>` : m.birim === 'dahil' ? bos('Dahil') : /dahil; ayrıca maliyet girilmez/.test(m.notlar) ? bos('Dahil') : '<span class="gec">Fiyat yok</span>');
  icerik.innerHTML = `<div class="suzgec">${V.siparisler.map((y) => `<button type="button" data-tk="${y.id}" aria-pressed="${y.id === s.id}">${esc(y.ad)}</button>`).join('')}</div>
    <div class="iki"><div>${maliyetHtml(x.m, s).replace(/<a class="metin-btn ic"[^>]*>Ayrıntısı<\/a>/, '')}</div>
    <div class="genisce"><section class="bolum"><h2>Motor, tahrik ve elektrik</h2>${l.length ? `<div class="kutu"><table class="t"><thead><tr><th scope="col">Kalem</th><th scope="col" class="yalniz-genis">Tedarikçi</th><th scope="col" class="n">Miktar</th><th scope="col" class="n">Plan</th><th scope="col" class="n">Gerçekleşen</th></tr></thead><tbody>
      ${grupla(l, (m) => m.bolum).map(([b, ms]) => `<tr class="bant"><td colspan="5">${esc(b === 'Motor Bileşenleri' ? 'Motor bileşenleri' : b === 'Genel Elektrik' ? 'Genel elektrik' : b)}${topla(ms, (m) => E(m, 'plan_toplam')) ? `, ${eu(topla(ms, (m) => E(m, 'plan_toplam')))}` : ''}</td></tr>${ms.map((m) => `<tr data-mal="${m.id}"><th scope="row">${esc(m.urun)}<div class="soluk">${[m.sistem, m.marka].filter(Boolean).map(esc).join(' · ')}${m.tedarikci ? `<span class="dar-ic"> · ${esc(tedAd(m.tedarikci))}</span>` : ''}</div>${m.notlar ? `<div class="soluk">${esc(m.notlar)}</div>` : ''}</th><td class="yalniz-genis">${m.tedarikci ? esc(tedAd(m.tedarikci)) : ''}</td><td class="n">${m.miktar != null ? mk(m.miktar, m.birim) : ''}</td><td class="n">${tutar(m)}</td><td class="n">${m.gerceklesen != null ? dv(m.gerceklesen, m.doviz) : ''}</td></tr>`).join('')}`).join('')}</tbody></table></div>` : '<div class="kutu dolgu soluk">Bu tekne için motor listesi yok.</div>'}</section>${notKarti('motor_notlari', 'Notlar')}</div></div>`;
  $$('[data-tk]').forEach((b) => (b.onclick = () => (location.hash = `#/maliyet/tekne/${b.dataset.tk}`)));
  $('#mo-excel').onclick = () => listeIndir(`Motor_${s.ad}`, ['Bölüm', 'Sistem', 'Kalem', 'Marka', 'Tedarikçi', 'Miktar', 'Birim', 'Birim fiyat', 'Plan', 'Gerçekleşen', 'Para', 'Not'], l.map((m) => [m.bolum, m.sistem, m.urun, m.marka, m.tedarikci, m.miktar, m.birim, m.plan_birim, m.plan_toplam, m.gerceklesen, m.doviz, m.notlar]));
  $('[data-iscilik]')?.addEventListener('click', () => maliyetFormu({ ...(x.m.satirlar.find((y) => 'iscilik' in y).iscilik || { kapsam: 'tekne', siparis_id: s.id, bolum: 'İşçilik', doviz: 'EUR' }) }, yenile));
  ortakBagla(yenile);
}
