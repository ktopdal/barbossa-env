// Barbossa ERP - programın her yerinde tek arama: ürün, sipariş, müşteri, tedarikçi, fiş, para
import { D, $, $$, esc, ikon, modal, sade, adetFmt } from './ortak.js';
import { V, yukle, kalemleriYukle, gercekte, denemeler, kalemAnahtar, tedAd, tekneOzeti, dv, gunAy, sipAd, katAdi, sonFiyatlar, SIKLIK } from './veri.js';
import { musteriler, ASAMA, stokMu } from './musteri.js';
import { DURUM, tekneAdi } from './satinalma.js';
import { hareketFormu, planPenceresi } from './formlar.js';
import { duzenliPenceresi } from './duzenli.js';

export function aramaAc(menu) {
  modal(`<input id="ar" type="search" autocomplete="off" placeholder="Ürün, tekne, müşteri, tedarikçi, fiş, ödeme" aria-label="Programda ara"><div class="secenekler" id="ar-liste"><div class="bos">Yazmaya başla.</div></div>`, async (m, kapat) => {
    $('#ar', m).focus();
    let L = null, secili = 0;
    const yaz = (q) => {
      if (!L) return;
      const kel = sade(q).split(' ').filter(Boolean), kutu = $('#ar-liste', m);
      if (!kel.length) { kutu.innerHTML = `<h3>Sayfalar</h3>${menu.map(([ad, h, , ik]) => `<a class="kalem" href="${h}" data-kapat><span style="color:var(--ana)">${ikon(ik, 18)}</span><span class="ad">${ad}</span></a>`).join('')}`; secili = 0; isaretle(); return; }
      const uy = (x) => kel.every((w) => x.y.includes(w)), puan = (x) => (x.y.startsWith(kel[0]) ? 0 : x.y.includes(' ' + kel[0]) ? 1 : 2);
      kutu.innerHTML = L.map(([ad, l]) => { const g = l.filter(uy).sort((a, b) => puan(a) - puan(b)); return g.length ? `<h3>${ad}${g.length > 7 ? `, ${g.length} sonuç` : ''}</h3>${g.slice(0, 7).map((x) => `<${x.h ? `a href="${esc(x.h)}" data-kapat` : `button type="button" data-is="${L.flatMap((y) => y[1]).indexOf(x)}"`} class="kalem"><span class="esnek"><span class="ad">${esc(x.ad)}</span>${x.alt ? `<span class="soluk" style="display:block">${esc(x.alt)}</span>` : ''}</span>${x.sag ? `<span class="n soluk">${esc(x.sag)}</span>` : ''}</${x.h ? 'a' : 'button'}>`).join('')}` : ''; }).join('') || '<div class="bos">Bulunamadı.</div>';
      const hepsi = L.flatMap((y) => y[1]);
      $$('[data-is]', m).forEach((b) => (b.onclick = () => { kapat(); hepsi[b.dataset.is].is(); }));
      secili = 0; isaretle();
    };
    const isaretle = () => $$('#ar-liste .kalem', m).forEach((x, i) => { x.classList.toggle('uzerinde', i === secili); if (i === secili) x.scrollIntoView({ block: 'nearest' }); });
    $('#ar', m).oninput = (e) => yaz(e.target.value);
    $('#ar', m).onkeydown = (e) => {
      const l = $$('#ar-liste .kalem', m);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); secili = Math.max(0, Math.min(l.length - 1, secili + (e.key === 'ArrowDown' ? 1 : -1))); isaretle(); }
      if (e.key === 'Enter') { e.preventDefault(); l[secili]?.click(); }
    };
    await yukle(); await kalemleriYukle();
    const yenile = () => window.dispatchEvent(new HashChangeEvent('hashchange')), denemede = !!V.deneme;
    L = gercekte(() => liste(menu, yenile)); // deneme sayfası açıkken de gerçek kayıtlarda arar
    if (denemede) L.forEach(([, l]) => l.forEach((y) => { if (y.is) { delete y.is; y.h = y.sayfa; } })); // penceresi değil sayfası açılır
    yaz($('#ar', m).value);
  }, 'ara-pencere');
}
function liste(menu, yenile) {
  const fiyat = sonFiyatlar();
  const x = (ad, alt, h, ek = {}) => ({ ad, alt, h, y: sade(`${ad} ${alt || ''} ${ek.ara || ''}`), ...ek });
  // Aynı ürün üç teknede de varsa tek satır; hangi listelerde olduğu altında
  const urun = new Map();
  for (const k of V.kalemler) { const a = sade(`${k.urun} ${k.olcu} ${k.marka}`); if (!urun.has(a)) urun.set(a, { k, l: [] }); urun.get(a).l.push(D.sayfalar.find((s) => s.id === k.sayfa_id)?.ad); }
  return [
    ['Sayfalar', menu.map(([ad, h]) => x(ad, '', h))],
    ['Siparişler', V.siparisler.map((s) => x(s.ad, [s.model, s.motor].filter(Boolean).join(', '), `#/tekne/${s.id}`, { sag: dv(tekneOzeti(s).kalan) }))],
    ['Deneme siparişi', denemeler().map((s) => x(s.ad, 'Deneme, hiçbir hesaba girmez', `#/tekne/${s.id}`, { ara: 'deneme örnek' }))],
    ['Müşteriler', musteriler().map((y) => x(y.ad, [ASAMA[y.asama], y.kayit?.tel].filter(Boolean).join(', '), `#/musteri/${y.key}`))],
    ['Müşteri özeti', V.siparisler.filter((s) => !stokMu(s)).map((s) => x(`Müşteri özeti, ${s.ad}`, 'Müşteriye gidecek PDF', `#/ozet/${s.id}`, { ara: 'bilgilendirme pdf' }))],
    ['Tedarikçiler', [...V.ted.values()].map((t) => x(t.ad, [t.kayit?.tel, t.kayit?.urunler].filter(Boolean).join(', '), `#/tedarikci/${encodeURIComponent(t.k)}`))],
    ['Personel', V.personel.map((p) => x(p.ad, [p.gorev, p.kayit.tel].filter(Boolean).join(', '), `#/personel/${encodeURIComponent(p.key)}`, { ara: 'maaş personel çalışan', sag: p.alacak ? `alacağı ${dv(p.alacak, 'TRY')}` : '' }))],
    ['Düzenli ödemeler', V.duzenli.map((d) => x(d.ad, [SIKLIK[d.siklik], d.sonraki ? `sıradaki ${gunAy(d.sonraki.gun)}` : '', d.kanal].filter(Boolean).join(', '), '', { sag: d.tutar == null ? 'Tutar yok' : dv(d.tutar, d.doviz), sayfa: '#/nakit/duzenli', is: () => duzenliPenceresi(d.key, yenile) }))],
    ['Ürünler', [...urun.values()].map(({ k, l }) => x(k.urun, [k.olcu, k.marka, k.tedarikci && tedAd(k.tedarikci), l.length > 1 ? `${l.length} listede` : l[0]].filter(Boolean).join(' · '), `#/envanter/${k.sayfa_id}?ara=${encodeURIComponent(k.urun)}`, { ara: `${k.kod || ''} ${k.yer} ${k.tur} ${k.not}`, sag: fiyat.has(kalemAnahtar(k)) ? dv(fiyat.get(kalemAnahtar(k))) : k.adet != null ? `${adetFmt(k.adet)} ${k.birim}` : '' }))],
    ['Satın alma', V.alim.map((a) => x(`${a.kod}, ${tekneAdi(a.tekne)}`, `${gunAy(a.tarih)}, ${a.urunSayi} ürün, ${a.tedarikciler.join(', ')}`, a.taslak ? `#/satinalma?kod=${a.kod}` : `#/satinalma/${a.kod}`, { ara: a.kalemler.map((k) => k.urun).join(' '), sag: DURUM[a.durum][0] }))],
    ['Para hareketleri', V.hareket.map((h) => x(h.karsi_taraf || katAdi(h.kategori), [gunAy(h.tarih), katAdi(h.kategori), sipAd(h.siparis_id)].filter(Boolean).join(', '), '', { ara: `${h.notlar} ${h.belge} ${Math.round(h.tutar)}`, sag: `${h.yon === 'giris' ? '+' : '−'}${dv(h.tutar, h.doviz)}`, sayfa: '#/nakit/hareket', is: () => hareketFormu({ ...h }, yenile) }))],
    ['Nakit planı', V.plan.filter((p) => !['odendi', 'iptal'].includes(p.durum)).map((p) => x(p.kalem || p.kategori, [p.vade ? gunAy(p.vade) : 'günü yok', sipAd(p.siparis_id)].filter(Boolean).join(', '), '', { sag: p.tutar == null ? 'Tutar yok' : dv(p._kalan, p.doviz), sayfa: `#/nakit/plan/${p.yon === 'cikis' ? 2 : 1}`, is: () => planPenceresi(p, yenile) }))],
    ['Motor, kabuk ve kalıp', [...new Map(V.maliyet.filter((k) => ['tekne', 'kabuk', 'kalip'].includes(k.kapsam) && k.bolum !== 'İşçilik').map((k) => [`${k.kapsam}${k.urun}${k.marka}${k.model}`, k])).values()].map((k) => x(k.urun, [k.marka, k.sistem, k.tedarikci && tedAd(k.tedarikci), k.kapsam === 'tekne' ? 'motor ve elektrik' : `${k.model} ${k.kapsam === 'kabuk' ? 'kabuk' : 'kalıp'}`].filter(Boolean).join(' · '), k.kapsam === 'tekne' ? `#/maliyet/tekne/${k.siparis_id}` : k.kapsam === 'kalip' ? '#/maliyet/kalip' : '#/maliyet/kabuk', { sag: k.plan_birim != null ? dv(k.plan_birim, k.doviz) : '' }))],
  ];
}
