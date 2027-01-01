// Barbossa ERP - finans: özet, hareketler, düzenli ödemeler, plan, 13 hafta (yalnızca yönetici)
import { $, $$, icerik, esc, ikon, baslik, bekci, excelDugme, genisYazi } from './ortak.js';
import { V, yukle, ayar, AYLAR, OZET_SATIR, KART_ODEME, SIKLIK, tTarih, gunAy, tl, tlKisa, dv, eu, topla, harTL, harEUR, YOL, yolGrubu, virman, tahsilatIadesi, tamIade, iadeBekler, belgeli, sipAd, katAdi, kartli, notMetni, eurDeger, kucukAbonelik, PLAN_DURUM } from './veri.js';
import { paraGirisi, odeme, planFormu, planSatir, hareketSatir, baglaSatirlar } from './formlar.js';
import { duzenliHtml, duzenliBagla } from './duzenli.js';
import { kurSatiri, kurHtml, kurBagla, kurListesi, KUR_BASLIK } from './kur.js';
import { listeIndir } from './yedek.js';

const SEKMELER = [['ozet', 'Özet'], ['hareket', 'Hareketler'], ['kur', 'Kurlar'], ['duzenli', `Düzenli${genisYazi('ödemeler')}`], ['plan', 'Plan'], ['hafta', '13 hafta']];

export async function gorFinans(sekme = 'ozet', alt) {
  const gecerli = bekci();
  baslik('Finans', { geri: false, alt: null, eylem: `${excelDugme('f-excel')}<button type="button" class="btn ikincil" data-odeme>${ikon('arti', 17)}Ödeme</button><button type="button" class="btn" data-giris>${ikon('arti', 17)}Para girişi</button>` });
  await yukle();
  if (!gecerli()) return;
  const yenile = () => gorFinans(sekme, alt);
  $('#altbaslik').innerHTML = kurSatiri();
  $('[data-giris]').onclick = () => paraGirisi(yenile);
  $('[data-odeme]').onclick = () => odeme(yenile);
  $('#f-excel').onclick = () => (sekme === 'plan' ? listeIndir('Nakit_plani', ['Yön', 'Adı', 'Tür', 'Tekne', 'Gün', 'Tutar', 'Kalan', 'Para', 'Euro', 'Durum', 'Not'], [...V.plan, ...V.h.ekCikis].map((p) => [p.yon === 'giris' ? 'Giriş' : 'Çıkış', p.kalem, katAdi(p.kategori), sipAd(p.siparis_id), p.vade, p.tutar, p._kalan, p.doviz, p._eur, PLAN_DURUM[p.durum], p.notlar]))
    : sekme === 'hareket' ? listeIndir(`Para_hareketleri${H.suz ? `_${suzgecler()[H.suz][0]}` : ''}`, ['Tarih', 'Yön', 'Kime ya da kimden', 'Tür', 'Tekne', 'Tutar', 'Para', 'Euro', 'TL', 'Ödeme şekli', 'Parayı gönderen', 'Yazı', 'Belge', 'Not'], V.hareket.filter(suzgecler()[H.suz][1]).map((h) => [h.tarih, h.yon === 'giris' ? 'Giriş' : 'Çıkış', h.karsi_taraf, katAdi(h.kategori), sipAd(h.siparis_id), h.tutar, h.doviz, harEUR(h), h.tl_karsiligi, (h.yon === 'giris' && YOL[h.kanal]) || h.kanal, virman(h)?.ad, tamIade(h) ? 'İade edildi' : iadeBekler(h) ? 'İade edilecek' : virman(h) ? `Virman yazısı ${virman(h).alindi ? 'alındı' : 'alınacak'}` : tahsilatIadesi(h) ? h.belge : '', virman(h) || tahsilatIadesi(h) ? '' : h.belge, notMetni(h.notlar)]))
      : sekme === 'duzenli' ? listeIndir('Duzenli_odemeler', ['Kime, ne için', 'Ne sıklıkta', 'Tutar', 'Para', 'Euro', 'Sıradaki gün', 'Tür', 'Nereden', 'Not'], V.duzenli.map((d) => [d.ad, SIKLIK[d.siklik], d.tutar, d.doviz, eurDeger(d.tutar, d.doviz), d.sonraki?.gun, katAdi(d.kategori), d.kanal, d.kayit.not]))
      : sekme === 'kur' ? listeIndir('Kurlar', KUR_BASLIK, kurListesi())
      : listeIndir('Nakit_ozeti', ['Dönem', 'Başında', 'Tekne tahsilatı', 'Diğer giriş', ...OZET_SATIR.map(([a]) => a), 'Net', 'Sonunda', 'Tahsilat gecikirse', 'Siparişe dönüşmemiş avans'], (sekme === 'hafta' ? V.h.hafta : V.h.ay).map((d) => [d.ad, d.acilis, d.giris['Sipariş tahsilatı'], d.giris['Diğer giriş'], ...OZET_SATIR.map(([a]) => d.cikis[a]), d.net, d.kapanis, d.kapanisG, d.aday || 0].map((x) => (typeof x === 'number' ? Math.round(x * 100) / 100 : x)))));
  const ekran = { ozet: ozetHtml, hafta: haftaHtml, hareket: hareketHtml, duzenli: duzenliHtml, plan: planHtml, kur: kurHtml }[sekme] || ozetHtml;
  icerik.innerHTML = `<nav class="sekmeler" aria-label="Finans bölümleri">${SEKMELER.map(([k, a]) => `<a href="${k === 'ozet' ? '#/nakit' : `#/nakit/${k}`}" ${sekme === k ? 'aria-current="page"' : ''}>${a}</a>`).join('')}</nav>${ekran(alt)}`;
  $('.sekmeler [aria-current]')?.scrollIntoView({ inline: 'center', block: 'nearest' }); // telefonda sağda kalan sekme görünsün
  $('[data-hs][aria-pressed="true"]')?.scrollIntoView({ inline: 'center', block: 'nearest' }); // seçili süzgeç de
  baglaSatirlar(icerik, yenile);
  if (sekme === 'duzenli') duzenliBagla(yenile);
  if (sekme === 'kur') kurBagla();
  $$('[data-yeni-plan]').forEach((b) => (b.onclick = () => planFormu({ yon: b.dataset.yeniPlan, kategori: b.dataset.yeniPlan === 'giris' ? 'Sipariş tahsilatı' : 'Genel gider', doviz: b.dataset.yeniPlan === 'giris' ? 'EUR' : 'TRY', durum: 'bekliyor' }, yenile)));
  $$('[data-hedef]').forEach((b) => (b.onclick = () => (location.hash = b.dataset.hedef)));
  $$('[data-yol]').forEach((b) => (b.onclick = () => { H.suz = b.dataset.yol; location.hash = '#/nakit/hareket'; }));
  $$('[data-hs]').forEach((b) => (b.onclick = () => { H.suz = b.dataset.hs; yenile(); }));
}
const H = { suz: '' };
// Kartla ödenenler kasadan düşmez, burada birikir; ekstre ödenince kasadan çıkar
const kartKutu = () => { const n = V.h.kartTL, v = V.h.ekCikis.find((p) => p._kart)?.vade; return Math.abs(n) < 0.5 ? '' : `<div class="sayi-kutu"><div class="e">Kredi kartı borcu</div><b>${tl(n)}</b><div class="a"><button type="button" class="metin-btn ic" style="font-size:12px" data-kart>Ekstreyi öde</button>${v ? `, son gün ${gunAy(v)}` : ''}</div></div>`; };

// ------------------------------------------------------------------ özet
function ozetHtml() {
  const h = V.h, u = h.uyari, ay = h.ay;
  const uyarilar = [
    u.gecikmis.length && `${u.gecikmis.length} kalemin günü geçti, bugüne sayıldı.`,
    u.tutarEksik.length && `${u.tutarEksik.length} plan kaleminin tutarı yazılmadı; tablo yalnız yazılanları kapsar.`,
    u.tarihsiz.length && `${u.tarihsiz.length} kalemin günü yazılmadı, tabloya girmedi.`,
    u.kurEksik.length && `${u.kurEksik.length} dövizli kalemin kuru bulunamadı.`,
  ].filter(Boolean);
  const satir = (ad, f, cls = '') => `<tr class="${cls}"><td>${ad}</td>${ay.map((d) => { const n = Math.round(f(d)); return `<td class="sayi ${n < 0 ? 'gec' : ''}">${n ? tlKisa(n) : '<span class="soluk">–</span>'}</td>`; }).join('')}</tr>`;
  const kutu = (ad, deger, alt = '', sinif = '') => `<div class="sayi-kutu ${sinif}"><div class="e">${ad}</div><b>${deger}</b>${alt ? `<div class="a">${alt}</div>` : ''}</div>`;
  return `<div class="sayilar">
      ${kutu('Elimizde kalan', dv(h.kasaEUR), tl(h.kasaTL), 'vurgu')}${kutu('Beklenen tahsilat', eu(topla(h.aktifPlan.filter((p) => p.yon === 'giris'), (p) => p._eur)))}
      ${kutu('Tutarı yazılı ödeme', eu(topla(h.aktifPlan.filter((p) => p.yon === 'cikis'), (p) => p._eur)), u.tutarEksik.length ? `<button type="button" class="metin-btn ic" style="font-size:12px" data-topluca>${u.tutarEksik.filter((p) => p.yon === 'cikis').length} tutar eksik</button>` : '')}${kutu('En düşük ay sonu', eu(h.enKotu), h.ilkAcik ? `<span class="gec">${esc(h.ilkAcik.ad)} açık veriyor</span>` : 'Açık veren ay yok')}${kartKutu()}</div>
    ${uyarilar.length ? `<div class="ipucu uyari">${uyarilar.join('<br>')}</div>` : ''}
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
      ${satir('Siparişe dönüşmemiş avans (toplama girmez)', (d) => d.aday)}
    </table></div><p class="soluk">Günü geçmiş açık kalemler bugünün ayına sayılır. Opsiyonel kalemler, yani yeni satış adayları, tabloya girmez.</p></section>
    ${yolTablosu()}
    ${belgeKutusu()}`;
}
// Gelen para geldiği yola göre: deftere işlerken bankadan geçen ve geçmeyen ayrı bilinsin. Toplam, gelen paranın tamamıdır
function yolTablosu() {
  const l = V.h.har.filter(yolGrubu), geri = V.h.har.filter(tahsilatIadesi), bekleyen = [['yazi', V.hareket.filter(yaziBekler).length, 'ödemenin yazısı alınacak'], ['iade', V.hareket.filter(iadeBekler).length, 'ödemeyi şahıs gönderdi, iade edilecek']].filter(([, n]) => n), once = topla(V.siparisler, (s) => Number(s.onceden_alinan) || 0);
  const say = (x) => `<td class="n">${x.length ? dv(topla(x, harEUR)) : '–'}</td><td class="n">${x.length ? tl(topla(x, harTL)) : '–'}</td>`;
  const grup = (g, ad, yollar) => { const x = l.filter((h) => yolGrubu(h) === g); return `<tr class="bant"><th scope="row">${x.length ? `<button type="button" class="metin-btn ic" data-yol="${g}">${ad}</button>` : ad}</th>${say(x)}</tr>${yollar.filter((k) => !['Kredi kartı', 'Çek'].includes(k) || x.some((h) => h.kanal === k)).map((k) => `<tr><td style="padding-left:26px">${YOL[k]}</td>${say(x.filter((h) => h.kanal === k))}</tr>`).join('')}`; };
  return `<section class="bolum"><h2>Gelen para, geldiği yola göre</h2><div class="kutu"><table class="t"><thead><tr><th scope="col">Yol</th><th scope="col" class="n">Euro</th><th scope="col" class="n">TL</th></tr></thead>
    <tbody>${grup('banka', 'Bankadan gelen', ['Banka', 'Şahsi hesap', 'Kredi kartı'])}${grup('diger', 'Diğer yollardan gelen', ['Nakit', 'Talimat ile', 'Çek'])}${l.some((h) => yolGrubu(h) === 'yolsuz') ? grup('yolsuz', 'Yolu yazılmayan', []) : ''}${geri.length ? `<tr><th scope="row">Geri verilen</th><td class="n">−${dv(topla(geri, harEUR))}</td><td class="n">−${tl(topla(geri, harTL))}</td></tr>` : ''}</tbody>
    <tfoot><tr><th scope="row">Toplam</th>${geri.length ? `<td class="n">${dv(topla(l, harEUR) - topla(geri, harEUR))}</td><td class="n">${tl(topla(l, harTL) - topla(geri, harTL))}</td>` : say(l)}</tr></tfoot></table></div>
    <p class="soluk">${tTarih(V.h.kesim)} gününden beri.${once ? ` Daha önce alınan ${dv(once)} burada yok, hangi yoldan geldiği yazılmadı.` : ''}</p>${bekleyen.map(([k, n, yazi]) => `<p style="margin:6px 0 0"><button type="button" class="metin-btn ic" data-yol="${k}">${n} ${yazi}</button></p>`).join('')}</section>`;
}
function belgeKutusu() {
  const top = (l) => topla(l, harTL), cikis = V.h.har.filter((h) => h.yon === 'cikis' && !tahsilatIadesi(h) && ![KART_ODEME, 'Personel'].includes(h.kategori)), eksik = cikis.filter((h) => !h.belge);
  return `<section class="bolum"><h2>Ödemelerin belgesi (TL)</h2><div class="kutu dolgu">
    <div class="satir"><span class="esnek">Faturalı ya da makbuzlu ödeme</span><b class="n">${tl(top(cikis.filter(belgeli)))}</b></div>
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
// Parayı müşteriden başkası gönderdiyse virman yazısı, para geri verildiyse iade yazısı alınır
const yaziBekler = (h) => (virman(h)?.alindi === false && !tamIade(h)) || (tahsilatIadesi(h) && !/alındı$/.test(h.belge || ''));
const suzgecler = () => ({ '': ['Hepsi', () => true], giris: ['Gelen', (h) => h.yon === 'giris'], banka: ['Bankadan gelen', (h) => yolGrubu(h) === 'banka'], diger: ['Diğer yollardan gelen', (h) => yolGrubu(h) === 'diger'], ...(V.hareket.some((h) => yolGrubu(h) === 'yolsuz') ? { yolsuz: ['Yolu yazılmayan', (h) => yolGrubu(h) === 'yolsuz'] } : {}), ...(V.hareket.some(yaziBekler) ? { yazi: ['Yazısı alınacak', yaziBekler] } : {}), ...(V.hareket.some(iadeBekler) ? { iade: ['İade edilecek', iadeBekler] } : {}),
  cikis: ['Ödenen', (h) => h.yon === 'cikis'], alim: ['Satın alma', (h) => /S\d{6}-\d+/.test(h.notlar || '')], ...(V.hareket.some(kartli) ? { kart: ['Kredi kartı', (h) => kartli(h) || h.kategori === KART_ODEME] } : {}), belgesiz: ['Belgesi yok', (h) => h.yon === 'cikis' && !h.belge && !tahsilatIadesi(h) && ![KART_ODEME, 'Personel'].includes(h.kategori)] });
function hareketHtml() {
  const har = V.h.nakit, g = har.filter((h) => h.yon === 'giris'), c = har.filter((h) => h.yon === 'cikis'); // kartla ödenen kasadan çıkmaz
  const eurG = topla(g, harEUR), eurC = topla(c, harEUR), yok = har.filter((h) => harEUR(h) == null).length, fark = V.h.kasaEUR - V.h.acilisEUR - eurG + eurC;
  const suz = suzgecler();
  if (!suz[H.suz]) H.suz = ''; // son bekleyen yazı da alınınca o süzgeç kalkar
  const l = V.hareket.filter(suz[H.suz][1]), ay = new Map();
  for (const h of l) { const k = h.tarih.slice(0, 7); if (!ay.has(k)) ay.set(k, []); ay.get(k).push(h); }
  const kutu = (ad, e, t, s = '') => `<div class="sayi-kutu ${s}"><div class="e">${ad}</div><b>${dv(e)}</b><div class="a">${tl(t)}</div></div>`;
  return `<div class="sayilar">${kutu('Elimizde kalan', V.h.kasaEUR, V.h.kasaTL, 'vurgu')}${kutu('Gelen', eurG, topla(g, harTL))}${kutu('Ödenen', eurC, topla(c, harTL))}${kartKutu()}</div>
    <div class="soluk" style="margin-bottom:8px">${tTarih(V.h.kesim)} gününden beri.${yok ? ` <span class="gec">${yok} hareketin euro karşılığı yok; toplama katılmadı.</span>` : ''}${Math.abs(fark) >= 0.5 ? ` Aradaki ${dv(Math.abs(fark))} fark, tahsilatta anlaşılan ya da bozdurulan kur ile Merkez Bankası kuru arasından gelir.` : ''}</div>
    <div class="suzgec" role="group" aria-label="Süzgeç">${Object.entries(suz).map(([k, [ad, f]]) => `<button type="button" data-hs="${k}" aria-pressed="${H.suz === k}">${ad} ${V.hareket.filter(f).length}</button>`).join('')}</div>
    ${[...ay].map(([k, hs]) => `<details class="grup" open><summary>${AYLAR[Number(k.slice(5)) - 1]} ${k.slice(0, 4)}<span class="n soluk">${[['+', 'giris'], ['−', 'cikis']].map(([i, y]) => { const t = topla(hs.filter((h) => h.yon === y && (!kartli(h) || H.suz === 'kart')), harEUR); return t ? i + eu(t) : ''; }).filter(Boolean).join('  ')}</span></summary><div class="liste">${hs.map((h) => hareketSatir(h)).join('')}</div></details>`).join('') || '<div class="kutu dolgu soluk">Hareket yok.</div>'}`;
}

// ------------------------------------------------------------------ plan
const aySatirlari = (ps) => {
  const ufak = ps.filter(kucukAbonelik);
  if (ufak.length < 2) return ps.map(planSatir).join('');
  return `${ps.filter((p) => !kucukAbonelik(p)).map(planSatir).join('')}<div class="kalem" data-git="#/nakit/duzenli" role="button" tabindex="0"><div class="esnek"><div class="ad">Küçük abonelikler, ${ufak.length}</div><div class="soluk">${esc(ufak.map((p) => p.kalem).join(', '))}</div></div><div class="sag fiyat"><b>−${dv(topla(ufak, (p) => p._eur))}</b><div class="soluk">karttan</div></div></div>`;
};
function planHtml(alt) {
  const yon = alt === '2' ? 'cikis' : 'giris', giris = yon === 'giris';
  const liste = [...V.plan.filter((p) => p.yon === yon), ...(giris ? [] : V.h.ekCikis)];
  const acikMi = (p) => !['odendi', 'iptal'].includes(p.durum) && (p.tutar == null || p._kalan > 0);
  const acik = liste.filter(acikMi).sort((a, b) => (a.vade || '9999').localeCompare(b.vade || '9999')), kapali = liste.filter((p) => !acikMi(p));
  const aylar = new Map();
  for (const p of acik) { const k = p.vade ? p.vade.slice(0, 7) : 'yok'; if (!aylar.has(k)) aylar.set(k, []); aylar.get(k).push(p); }
  const top = (l) => topla(l.filter((p) => p.durum !== 'opsiyonel'), (p) => p._eur);
  const yazilmayan = acik.filter((p) => p.tutar == null && p.durum !== 'opsiyonel').length;
  return `<div class="suzgec" role="group" aria-label="Yön"><button type="button" data-hedef="#/nakit/plan/1" aria-pressed="${giris}">Beklenen tahsilat</button><button type="button" data-hedef="#/nakit/plan/2" aria-pressed="${!giris}">Ödemeler</button></div>
    <div class="kutu dolgu satir" style="margin-bottom:10px"><span class="esnek"><span class="soluk">${giris ? 'Beklenen tahsilat' : 'Tutarı yazılı ödeme'}</span><b class="orta" style="display:block">${eu(top(acik))}</b>${yazilmayan ? `<span class="gec">${yazilmayan} kalemin tutarı yazılmadı</span>` : ''}</span>
      <span class="dugmeler" style="margin:0;justify-content:flex-end">${!giris && yazilmayan ? '<button type="button" class="btn ikincil" data-topluca>Tutarları yaz</button>' : ''}<button type="button" class="btn" data-yeni-plan="${yon}">${giris ? 'Tahsilat ekle' : 'Ödeme ekle'}</button></span></div>
    ${[...aylar.entries()].map(([k, ps]) => `<details class="grup" open><summary>${k === 'yok' ? 'Günü yazılmayanlar' : `${AYLAR[Number(k.slice(5, 7)) - 1]} ${k.slice(0, 4)}`}<span class="n">${top(ps) ? eu(top(ps)) : ''}</span></summary><div class="liste">${aySatirlari(ps)}</div></details>`).join('') || '<div class="bos">Açık kalem yok.</div>'}
    ${kapali.length ? `<details class="grup"><summary>Kapananlar<span class="soluk">${kapali.length}</span></summary><div class="liste">${kapali.map(planSatir).join('')}</div></details>` : ''}`;
}
