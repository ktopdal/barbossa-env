// Barbossa ERP - finans ekranları: özet, 13 hafta, hareketler, plan, kalıp ve kabuk maliyeti, ayarlar (yalnızca yönetici)
import { $, $$, icerik, esc, adetFmt, baslik, bekci, bildir, sayiOku, sayiYaz } from './ortak.js';
import { V, yukle, ayar, ayarYaz, AYLAR, OZET_SATIR, tTarih, tl, tlKisa, dv, eu, topla, kur, eurDeger, harTL, harEUR, resmiGiris, belgeli, sipAd } from './veri.js';
import { paraGirisi, odeme, planFormu, maliyetFormu, planSatir, hareketSatir, baglaSatirlar } from './formlar.js';
import { kurSatiri } from './panel.js';

const SEKMELER = [['ozet', 'Özet'], ['hafta', '13 hafta'], ['hareket', 'Hareketler'], ['plan', 'Plan'], ['kalip', 'Kalıp'], ['kabuk', 'Kabuk malzemesi'], ['maliyet', 'Motor ve elektrik'], ['ayar', 'Ayarlar']];

export async function gorFinans(sekme = 'ozet', alt) {
  if (sekme === 'siparis') { location.replace(alt ? `#/tekne/${alt}` : '#/tekneler'); return; } // eski bağlantılar
  const gecerli = bekci();
  baslik('Finans', { geri: false, alt: null, eylem: '<button type="button" class="btn ikincil" data-giris>Para girişi</button><button type="button" class="btn ikincil" data-odeme>Ödeme</button>' });
  await yukle();
  if (!gecerli()) return;
  const yenile = () => gorFinans(sekme, alt);
  $('#altbaslik').innerHTML = `Elimizde ${dv(V.h.kasaEUR)}. ${kurSatiri()}`;
  $('[data-giris]').onclick = () => paraGirisi(yenile);
  $('[data-odeme]').onclick = () => odeme(yenile);
  const ekran = { ozet: ozetHtml, hafta: haftaHtml, hareket: hareketHtml, plan: planHtml, kalip: kalipHtml, kabuk: kabukHtml, maliyet: motorHtml, ayar: ayarHtml }[sekme] || ozetHtml;
  icerik.innerHTML = `<div class="sekmeler" role="group" aria-label="Finans bölümleri">${SEKMELER.map(([k, a]) => `<button type="button" data-nsek="${k}" aria-pressed="${sekme === k}">${a}</button>`).join('')}</div>${ekran(alt)}`;
  $$('[data-nsek]').forEach((b) => (b.onclick = () => (location.hash = b.dataset.nsek === 'ozet' ? '#/nakit' : `#/nakit/${b.dataset.nsek}`)));
  $('[data-nsek][aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  baglaSatirlar(icerik, yenile);
  $$('[data-yeni-plan]').forEach((b) => (b.onclick = () => planFormu({ yon: b.dataset.yeniPlan, kategori: b.dataset.yeniPlan === 'giris' ? 'Sipariş tahsilatı' : 'Genel gider', doviz: b.dataset.yeniPlan === 'giris' ? 'EUR' : 'TRY', durum: 'bekliyor' }, yenile)));
  $$('[data-hedef]').forEach((b) => (b.onclick = () => (location.hash = b.dataset.hedef)));
  $$('[data-yeni-mal]').forEach((b) => (b.onclick = () => maliyetFormu(JSON.parse(b.dataset.yeniMal), yenile)));
  $('#ayar-kaydet')?.addEventListener('click', async () => {
    for (const el of $$('[data-ayar]')) {
      let v = el.value.trim();
      if (el.inputMode === 'decimal' && v) { const n = sayiOku(v); if (n == null) return bildir('Sayı olarak yaz: ' + v, true); v = String(n); }
      if ((v || null) !== (ayar(el.dataset.ayar) || null)) await ayarYaz(el.dataset.ayar, v);
    }
    bildir('Ayarlar kaydedildi'); yenile();
  });
}

// ------------------------------------------------------------------ özet
function ozetHtml() {
  const h = V.h, u = h.uyari, ay = h.ay;
  const uyarilar = [
    u.gecikmis.length && `${u.gecikmis.length} kalemin günü geçti, bugüne sayıldı.`,
    u.tutarEksik.length && `${u.tutarEksik.length} plan kaleminin tutarı yazılmadı; tablo yalnız yazılanları kapsar.`,
    u.tarihsiz.length && `${u.tarihsiz.length} kalemin günü yazılmadı, tabloya girmedi.`,
    u.kurEksik.length && `${u.kurEksik.length} dövizli kalemin kuru bulunamadı.`,
  ].filter(Boolean);
  const satir = (ad, f, cls = '') => `<tr class="${cls}"><td>${ad}</td>${ay.map((d) => `<td class="sayi">${tlKisa(f(d))}</td>`).join('')}</tr>`;
  const kutu = (ad, deger) => `<div class="kart"><div class="soluk">${ad}</div><div class="orta">${deger}</div></div>`;
  return `<div class="izgara">
      ${kutu('Elimizde kalan', dv(h.kasaEUR))}${kutu('Beklenen tahsilat', eu(topla(h.aktifPlan.filter((p) => p.yon === 'giris'), (p) => p._eur)))}
      ${kutu('Tutarı yazılı ödeme', eu(topla(h.aktifPlan.filter((p) => p.yon === 'cikis'), (p) => p._eur)))}${kutu('En düşük ay sonu', `${eu(h.enKotu)}${h.ilkAcik ? `<div class="gec" style="font:600 14px Barlow,sans-serif">${esc(h.ilkAcik.ad)} açık veriyor</div>` : ''}`)}</div>
    ${uyarilar.length ? `<div class="ipucu uyari" style="margin-top:12px">${uyarilar.join('<br>')}</div>` : ''}
    <section class="bolum"><h2>Aylık tablo (€)</h2><div class="kutu"><table class="genis">
      <tr><th></th>${ay.map((d) => `<th class="sayi">${esc(d.ad)}</th>`).join('')}</tr>
      ${satir('Ay başı', (d) => d.acilis)}
      ${satir('Tekne tahsilatı', (d) => d.giris['Sipariş tahsilatı'])}
      ${satir('Diğer giriş', (d) => d.giris['Diğer giriş'])}
      ${satir('Toplam giriş', (d) => d.toplamGiris, 'ara-toplam')}
      ${OZET_SATIR.map(([a]) => satir(a, (d) => d.cikis[a])).join('')}
      ${satir('Toplam çıkış', (d) => d.toplamCikis, 'ara-toplam')}
      ${satir('Net', (d) => d.net)}
      ${satir('Ay sonu', (d) => d.kapanis, 'toplam')}
      ${satir(`Sky 11 tahsilatları ${ayar('sky_gecikme_gun') || 0} gün gecikirse ay sonu`, (d) => d.kapanisG)}
      ${satir('Gerçekleşen giriş', (d) => d.gerceklesenG)}
      ${satir('Gerçekleşen çıkış', (d) => d.gerceklesenC)}
    </table></div><p class="soluk">Günü geçmiş açık kalemler bugünün ayına sayılır. Opsiyonel kalemler, yani yeni satış adayları, tabloya girmez.</p></section>
    ${resmiKart()}`;
}
function resmiKart() {
  const top = (l) => topla(l, harTL), cikis = V.h.har.filter((h) => h.yon === 'cikis'), eksik = cikis.filter((h) => !h.belge);
  return `<section class="bolum"><h2>Resmî hesap (TL)</h2><div class="kutu dolgu">
    <div class="satir"><span class="esnek">Banka hesabına giren</span><b class="n">${tl(top(V.h.har.filter(resmiGiris)))}</b></div>
    <div class="satir" style="margin-top:8px"><span class="esnek">Faturalı ya da makbuzlu ödeme</span><b class="n">${tl(top(cikis.filter(belgeli)))}</b></div>
    ${eksik.length ? `<div class="soluk" style="margin-top:8px">${eksik.length} ödemenin (${tl(top(eksik))}) belgesi girilmedi. Hareketler'de ödemeye dokunup Ayrıntılar'dan seçebilirsin.</div>` : ''}</div></section>`;
}

// ------------------------------------------------------------------ 13 hafta
function haftaHtml() {
  return `<div class="kutu"><table class="genis">
    <tr><th>Hafta</th><th class="sayi">Başında</th><th class="sayi">Giriş</th><th class="sayi">Ödeme</th><th class="sayi">Sonunda</th><th class="sayi">Tahsilat gecikirse</th><th class="sayi">Gerçekleşen</th></tr>
    ${V.h.hafta.map((d) => `<tr ${d.bas <= V.h.today && V.h.today <= d.son ? 'class="bu-hafta"' : ''}><td>${esc(d.ad)}</td><td class="sayi">${tlKisa(d.acilis)}</td><td class="sayi">${tlKisa(d.toplamGiris)}</td>
      <td class="sayi">${tlKisa(d.toplamCikis)}</td><td class="sayi ${d.kapanis < 0 ? 'gec' : ''}"><b>${tlKisa(d.kapanis)}</b></td><td class="sayi">${tlKisa(d.kapanisG)}</td><td class="sayi">${tlKisa(d.gerceklesenG - d.gerceklesenC)}</td></tr>`).join('')}
  </table></div><p class="soluk">Tutarlar euro. Ay sonu artıda olsa da ara hafta eksiye düşebilir; yakın ödemelere buradan bak.</p>`;
}

// ------------------------------------------------------------------ hareketler
function hareketHtml() {
  const har = V.h.har, g = har.filter((h) => h.yon === 'giris'), c = har.filter((h) => h.yon === 'cikis');
  const eurG = topla(g, harEUR), eurC = topla(c, harEUR), yok = har.filter((h) => harEUR(h) == null).length;
  const fark = V.h.kasaEUR - V.h.acilisEUR - eurG + eurC;
  const satir = (ad, e, t, s = '') => `<div class="satir" style="margin-top:8px"><span class="esnek">${ad}</span><span class="sag n"><b class="${s}">${dv(e)}</b><span class="soluk" style="display:block">${tl(t)}</span></span></div>`;
  return `<div class="kutu dolgu" style="margin-bottom:16px"><div class="soluk">${tTarih(V.h.kesim)} gününden beri</div>${satir('Gelen', eurG, topla(g, harTL), 'arti')}${satir('Ödenen', eurC, topla(c, harTL))}${satir('Elimizde kalan', V.h.kasaEUR, V.h.kasaTL)}
    ${yok ? `<div class="gec" style="margin-top:8px">${yok} hareketin euro karşılığı yok; toplama katılmadı.</div>` : ''}
    ${Math.abs(fark) >= 0.5 ? `<div class="soluk" style="margin-top:8px">Aradaki ${dv(Math.abs(fark))} fark, tahsilatta anlaşılan euro ile o günün kuru arasından gelir.</div>` : ''}</div>
    ${V.hareket.length ? `<div class="liste">${V.hareket.map((h) => hareketSatir(h)).join('')}</div>` : '<div class="bos">Henüz hareket yok.</div>'}`;
}

// ------------------------------------------------------------------ plan
function planHtml(alt) {
  const yon = alt === '2' ? 'cikis' : 'giris', giris = yon === 'giris';
  const liste = [...V.plan.filter((p) => p.yon === yon), ...(giris ? [] : V.h.ekCikis)];
  const acikMi = (p) => !['odendi', 'iptal'].includes(p.durum) && (p.tutar == null || p._kalan > 0);
  const acik = liste.filter(acikMi).sort((a, b) => (a.vade || '9999').localeCompare(b.vade || '9999')), kapali = liste.filter((p) => !acikMi(p));
  const aylar = new Map();
  for (const p of acik) { const k = p.vade ? p.vade.slice(0, 7) : 'yok'; if (!aylar.has(k)) aylar.set(k, []); aylar.get(k).push(p); }
  const top = (l) => topla(l.filter((p) => p.durum !== 'opsiyonel'), (p) => p._eur);
  const yazilmayan = acik.filter((p) => p.tutar == null && p.durum !== 'opsiyonel').length;
  return `<div class="sekmeler" role="group" aria-label="Yön"><button type="button" data-hedef="#/nakit/plan/1" aria-pressed="${giris}">Beklenen tahsilat</button><button type="button" data-hedef="#/nakit/plan/2" aria-pressed="${!giris}">Ödemeler</button></div>
    <div class="kutu dolgu satir" style="margin-bottom:14px"><span class="esnek"><span class="soluk">${giris ? 'Beklenen tahsilat' : 'Tutarı yazılı ödeme'}</span><b class="orta" style="display:block">${eu(top(acik))}</b>${yazilmayan ? `<span class="gec">${yazilmayan} kalemin tutarı yazılmadı</span>` : ''}</span>
      <span class="dugmeler" style="margin:0;justify-content:flex-end">${!giris && yazilmayan ? '<button type="button" class="btn ikincil" data-topluca>Tutarları yaz</button>' : ''}<button type="button" class="btn" data-yeni-plan="${yon}">${giris ? 'Tahsilat ekle' : 'Ödeme ekle'}</button></span></div>
    ${[...aylar.entries()].map(([k, ps]) => `<details class="grup" open><summary>${k === 'yok' ? 'Günü yazılmayanlar' : `${AYLAR[Number(k.slice(5, 7)) - 1]} ${k.slice(0, 4)}`}<span class="n">${top(ps) ? eu(top(ps)) : ''}</span></summary><div class="liste">${ps.map(planSatir).join('')}</div></details>`).join('') || '<div class="bos">Açık kalem yok.</div>'}
    ${kapali.length ? `<details class="grup"><summary>Kapananlar<span class="soluk">${kapali.length}</span></summary><div class="liste">${kapali.map(planSatir).join('')}</div></details>` : ''}`;
}

// ------------------------------------------------------------------ maliyet listeleri
function malTablo(liste, ek = () => '') {
  const gruplar = new Map();
  for (const m of liste) { const k = m.bolum || 'Diğer'; if (!gruplar.has(k)) gruplar.set(k, []); gruplar.get(k).push(m); }
  return [...gruplar.entries()].map(([b, ms]) => {
    const top = topla(ms, (m) => eurDeger(m.plan_toplam, m.doviz));
    return `<details class="grup" open><summary>${esc(b)}<span class="n">${top ? eu(top) : ''}</span></summary><div class="liste">${ms.map((m) => `<div class="kalem" data-mal="${m.id}" role="button" tabindex="0"><div class="esnek"><div class="ad">${esc(m.urun)}</div>
      <div class="soluk">${esc([m.sistem, m.marka, m.tedarikci, m.miktar != null ? `${adetFmt(m.miktar)} ${m.birim || ''}`.trim() : m.birim, ek(m)].filter(Boolean).join(' · '))}</div>${m.notlar ? `<div class="soluk">${esc(m.notlar)}</div>` : ''}</div>
      <div class="sag fiyat">${m.plan_toplam != null ? `<b>${dv(m.plan_toplam, m.doviz)}</b>` : m.plan_birim != null ? `<span class="soluk">Birimi ${dv(m.plan_birim, m.doviz)}</span>` : m.birim === 'dahil' ? '<span class="soluk">Dahil</span>' : '<span class="rozet uyari">Fiyat yaz</span>'}
      ${m.gerceklesen != null ? `<div class="soluk">Gerçekleşen ${dv(m.gerceklesen, m.doviz)}</div>` : ''}${Number(m.kalan_odeme) > 0 ? `<div class="soluk">Kalan ${dv(m.kalan_odeme, m.doviz)}</div>` : ''}</div></div>`).join('')}</div></details>`;
  }).join('') || '<div class="bos">Kalem yok.</div>';
}
const yeniMal = (m, ad = 'Kalem ekle') => `<button type="button" class="btn" data-yeni-mal="${esc(JSON.stringify(m))}">${ad}</button>`;

function kalipHtml() {
  const l = V.maliyet.filter((m) => m.kapsam === 'kalip');
  return `<div class="kutu dolgu satir" style="margin-bottom:14px"><div class="esnek"><div class="para-ust"><div><div class="soluk">Ödenen</div><div class="orta">${eu(topla(l, (m) => eurDeger(m.odenen, m.doviz)))}</div></div><div><div class="soluk">Kalan ödeme</div><div class="orta">${eu(topla(l, (m) => eurDeger(m.kalan_odeme, m.doviz)))}</div></div></div>
    <div class="soluk" style="margin-top:6px">Kalıp bütün Sky 11'lerin ortak yatırımı; tek teknenin maliyetine yazılmaz. Kalan ödeme, günüyle plana girer.</div></div>${yeniMal({ kapsam: 'kalip', doviz: 'TRY', model: 'Sky 11' })}</div>
    ${malTablo(l, (m) => (m.odenen != null ? `ödenen ${dv(m.odenen, m.doviz)}` : ''))}`;
}
function kabukHtml(alt) {
  const modeller = [...new Set(V.maliyet.filter((m) => m.kapsam === 'kabuk').map((m) => m.model))], i = Math.max(0, Math.min(modeller.length - 1, Number(alt || 1) - 1));
  const l = V.maliyet.filter((m) => m.kapsam === 'kabuk' && m.model === modeller[i]);
  return `<div class="sekmeler" role="group" aria-label="Model">${modeller.map((m, j) => `<button type="button" data-hedef="#/nakit/kabuk/${j + 1}" aria-pressed="${i === j}">${esc(m)}</button>`).join('')}</div>
    <div class="kutu dolgu satir" style="margin-bottom:14px"><div class="esnek"><div class="soluk">Bir ${esc(modeller[i] || '')} için bilinen kabuk malzemesi</div><div class="orta">${eu(topla(l, (m) => eurDeger(m.plan_toplam, m.doviz)))}</div></div>${yeniMal({ kapsam: 'kabuk', doviz: 'EUR', model: modeller[i] })}</div>
    ${malTablo(l, (m) => (Number(m.hazir) ? `stok ${adetFmt(m.hazir)}` : ''))}`;
}
function motorHtml(alt) {
  const s = V.siparisler.find((x) => x.id === Number(alt)) || V.siparisler[0];
  if (!s) return '<div class="bos">Tekne yok.</div>';
  const l = V.maliyet.filter((m) => m.kapsam === 'tekne' && m.siparis_id === s.id && m.bolum !== 'İşçilik');
  return `<div class="sekmeler" role="group" aria-label="Tekne">${V.siparisler.map((x) => `<button type="button" data-hedef="#/nakit/maliyet/${x.id}" aria-pressed="${x.id === s.id}">${esc(x.ad)}</button>`).join('')}</div>
    <div class="kutu dolgu satir" style="margin-bottom:14px"><div class="esnek"><div class="soluk">${esc(sipAd(s.id))}, motor, tahrik ve elektrik</div><div class="orta">${eu(topla(l, (m) => eurDeger(m.plan_toplam, m.doviz)))}</div></div>${yeniMal({ kapsam: 'tekne', doviz: 'EUR', siparis_id: s.id, bolum: 'Motor Bileşenleri' })}</div>
    ${malTablo(l)}`;
}

// ------------------------------------------------------------------ ayarlar
function ayarHtml() {
  const alan = ([k, l, t, not]) => `<label for="ay-${k}">${esc(l)}</label><input id="ay-${k}" data-ayar="${k}" ${t === 'tarih' ? 'type="date"' : t === 'sayi' ? 'inputmode="decimal"' : ''} value="${esc(t === 'sayi' ? sayiYaz(ayar(k)) : ayar(k) ?? '')}">${not ? `<div class="soluk">${esc(not)}</div>` : ''}`;
  return `<div class="iki"><section class="kart" style="margin:0"><h2>Hesabın başlangıcı</h2>${[['kasa_kesim', 'Kasanın sayıldığı gün', 'tarih', 'Bu günden önceki hareketler kasaya sayılmaz.'], ['acilis_try', 'O gün eldeki TL', 'sayi'], ['acilis_eur', 'O gün eldeki €', 'sayi'], ['acilis_usd', 'O gün eldeki $', 'sayi']].map(alan).join('')}</section>
    <section class="kart" style="margin:0"><h2>Plan</h2>${[['kur_eur', 'Plan için sabit euro kuru', 'sayi', 'Boş kalırsa Merkez Bankası satış kuru kendiliğinden gelir.'], ['kur_usd', 'Plan için sabit dolar kuru', 'sayi'], ['plan_sonu', 'Plan hangi güne kadar', 'tarih'], ['sky_gecikme_gun', 'Sky 11 tahsilatı kaç gün gecikirse diye hesaplansın', 'sayi']].map(alan).join('')}</section></div>
    <div class="dugmeler"><button type="button" class="btn" id="ayar-kaydet">Kaydet</button></div>
    ${ayar('notlar') ? `<section class="bolum"><h2>Excel'den gelen not</h2><div class="kart" style="white-space:pre-line">${esc(ayar('notlar'))}</div></section>` : ''}`;
}
