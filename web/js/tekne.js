// Barbossa ERP - tekneler, tekne sayfası ve üretim
import { sb, D, $, $$, icerik, esc, baslik, bekci, bildir, hataVarsa, sayfalarYukle, trKucuk } from './ortak.js';
import { V, yukle, hesapla, tekneOzeti, maliyetOzeti, govde, motorKisa, gunAy, tTarih, dv, eu, topla, harEUR, kurYaz, bittiMi } from './veri.js';
import { formModal, tekneFormu, paraGirisi, planFormu, maliyetFormu, hareketSatir, baglaSatirlar } from './formlar.js';
import { tekneTablosu, kurSatiri } from './panel.js';
import { alimSatir } from './satinalma.js';

// ------------------------------------------------------------------ tekneler
export async function gorTekneler() {
  const gecerli = bekci();
  baslik('Tekneler', { geri: false, alt: null, eylem: '<button type="button" class="btn" data-yeni>Yeni tekne</button>' });
  await yukle();
  if (!gecerli()) return;
  const l = V.siparisler.map(tekneOzeti);
  $('#altbaslik').innerHTML = `${l.length} tekne, kalan alacak ${dv(topla(l, (t) => t.kalan))}`;
  $('[data-yeni]').onclick = yeniTekne;
  icerik.innerHTML = tekneTablosu(l, true);
}

function yeniTekne() {
  const modeller = [...new Set(V.siparisler.map((s) => s.model).filter(Boolean))];
  const no = (m) => 1 + Math.max(0, ...V.siparisler.filter((s) => s.model === m).map((s) => Number(s.ad.match(/^\S+\s+(\d+)/)?.[1]) || 0));
  const sablon = D.sayfalar.filter((s) => s.tur === 'sablon');
  formModal('Yeni tekne', [
    { k: 'model', l: 'Model', t: 'secim', s: modeller.map((m) => [m, m]) },
    { k: 'ad', l: 'Tekne ve müşteri', zorunlu: true },
    { k: 'sozlesme_bedeli', l: 'Sözleşme bedeli (€)', t: 'sayi', yan: true }, { k: 'teslim_hedefi', l: 'Teslim tarihi', t: 'tarih' },
    { k: 'motor', l: 'Motor' },
    { k: 'liste', l: 'Malzeme listesi', t: 'secim', sayi: true, s: [...sablon.map((s) => [s.id, s.ad + ' kopyalansın']), ['', 'Boş başlasın']] },
  ], { model: modeller[0], ad: `${(modeller[0] || '').split(' ')[0]} ${no(modeller[0])} `, liste: sablon[0]?.id }, async (y) => {
    if (V.siparisler.some((s) => trKucuk(s.ad) === trKucuk(y.ad))) { bildir('Bu adla bir tekne var', true); throw new Error('aynı ad'); }
    let sayfa;
    if (y.liste) { const r = await sb.rpc('tekne_olustur', { p_ad: y.ad, p_kaynak: y.liste }); hataVarsa(r.error); sayfa = r.data; }
    else { const r = await sb.from('sayfalar').insert({ ad: y.ad, tur: 'tekne', sira: V.siparisler.length + 1 }).select('id').single(); hataVarsa(r.error); sayfa = r.data.id; }
    const r = await sb.from('siparisler').insert({ ad: y.ad, model: y.model, sayfa_id: sayfa, para_birimi: 'EUR', sozlesme_bedeli: y.sozlesme_bedeli, onceden_alinan: 0,
      acilis_alacagi: y.sozlesme_bedeli, teslim_hedefi: y.teslim_hedefi, motor: y.motor, sira: V.siparisler.length + 1 }).select('id').single();
    hataVarsa(r.error);
    // Motor listesi ve üretim aşamaları aynı modelin son teknesinden, durumları boş olarak
    const ornek = V.siparisler.filter((s) => s.model === y.model).pop();
    const kopya = V.maliyet.filter((m) => ornek && m.siparis_id === ornek.id && (m.kapsam === 'uretim' || (m.kapsam === 'tekne' && m.bolum !== 'İşçilik'))).map(({ id, ...m }) => ({
      ...m, siparis_id: r.data.id, gerceklesen: null, odenen: null, kalan_odeme: null, odeme_gunu: null, hazir: m.kapsam === 'uretim' && Number(m.hedef) >= 1 ? 0 : null,
      notlar: m.kapsam === 'uretim' ? '' : m.notlar }));
    if (kopya.length) hataVarsa((await sb.from('maliyet_kalemleri').insert(kopya)).error);
    await sayfalarYukle();
    bildir('Tekne açıldı');
    location.hash = `#/tekne/${r.data.id}`;
  }, null, { dugme: 'Tekneyi aç', alt: '<p class="soluk" style="margin:4px 0 0">Üretim aşamaları ve motor listesi aynı modelin son teknesinden gelir. Taksitleri sonra tekne sayfasında yazarsın.</p>',
    hazir(m) {
      const mod = $('#f-model', m), ad = $('#f-ad', m), li = $('#f-liste', m);
      mod.onchange = () => {
        if (/^\S+\s+\d+\s*$/.test(ad.value)) ad.value = `${mod.value.split(' ')[0]} ${no(mod.value)} `;
        li.value = sablon.find((s) => s.ad.includes(mod.value))?.id ?? '';
      };
    } });
}

// ------------------------------------------------------------------ tekne sayfası
export async function gorTekne(id) {
  const gecerli = bekci();
  const ad = V.siparisler.find((x) => x.id === Number(id))?.ad || 'Tekne';
  if ($('#baslik').textContent !== ad) baslik(ad);
  await yukle();
  const s = V.siparisler.find((x) => x.id === Number(id));
  if (!gecerli()) return;
  if (!s) { baslik('Tekne'); icerik.innerHTML = '<div class="bos">Tekne bulunamadı. <a href="#/tekneler">Teknelere dön</a></div>'; return; }
  const kr = s.sayfa_id ? await sb.from('kalemler').select('id,kod,urun,aciklama,adet,birim,tedarikci').eq('sayfa_id', s.sayfa_id) : { data: [] };
  hataVarsa(kr.error);
  if (!gecerli()) return;
  const yenile = () => gorTekne(id);
  baslik(s.ad, { alt: esc([s.model, motorKisa(s)].filter(Boolean).join(', ')) + '. ' + (s.teslim_hedefi ? `Teslim ${gunAy(s.teslim_hedefi, true)}.` : 'Teslim tarihi seçilmedi.'),
    eylem: `<button type="button" class="btn ikincil" data-duzenle>Düzenle</button><button type="button" class="btn ikincil" data-tahsilat>Tahsilat gir</button><a class="btn" href="#/satinalma?tekne=${s.id}">Sipariş yaz</a>` });
  $('[data-duzenle]').onclick = () => tekneFormu({ ...s }, yenile, () => (location.hash = '#/tekneler'));
  $('[data-tahsilat]').onclick = () => paraGirisi(yenile, { siparis_id: s.id });

  const ciz = () => {
    const t = tekneOzeti(s), m = maliyetOzeti(t, kr.data);
    icerik.innerHTML = `
      <section class="kart para-kart"><div class="para-ust">
          <div><div class="soluk">Kalan alacak</div><div class="buyuk">${dv(t.kalan, s.para_birimi)}</div></div>
          <div><div class="soluk">Sözleşme</div><div class="orta">${t.bedel != null ? dv(t.bedel, s.para_birimi) : 'Girilmedi'}</div></div>
          <div><div class="soluk">Tahsil edilen</div><div class="orta">${t.tahsil != null ? dv(t.tahsil, s.para_birimi) : 'Girilmedi'}</div></div>
          <button type="button" class="btn ikincil kucuk taksit-ekle" data-taksit>Taksit ekle</button></div>
        ${Math.abs(t.fark) >= 1 ? `<div class="ipucu uyari">Sözleşme, önceden alınan ve kalan alacak birbirini tutmuyor: ${dv(Math.abs(t.fark), s.para_birimi)} fark var. Düzenle içindeki Ayrıntılar'dan düzelt.</div>` : ''}
        ${taksitHtml(t)}</section>
      <div class="iki">
        <div>${uretimHtml(t)}</div>
        <div class="genisce">${maliyetHtml(m)}
          <section class="bolum"><div class="bb-satir"><h2>Siparişler</h2><a href="#/satinalma?tekne=${s.id}">Sipariş yaz</a></div>
            <div class="liste">${t.alimlar.length ? t.alimlar.map((a) => alimSatir(a, false)).join('') : '<div class="kalem soluk" style="cursor:default">Bu tekne için henüz sipariş yazılmadı.</div>'}</div></section>
          <section class="bolum"><h2>Cari hareketleri</h2><div class="liste">${t.gelenler.map((h) => hareketSatir(h, { teknesiz: true })).join('')}
            ${Number(s.onceden_alinan) ? `<div class="kalem" style="cursor:default"><div class="esnek"><div class="ad">Önceden alınan</div><div class="soluk">${tTarih(V.h.kesim)} öncesi${s.acilis_notu ? ' · ' + esc(s.acilis_notu) : ''}</div></div><b class="arti n">+${dv(s.onceden_alinan, s.para_birimi)}</b></div>` : ''}
            ${!t.gelenler.length && !Number(s.onceden_alinan) ? `<div class="kalem soluk" style="cursor:default">${esc(s.acilis_notu || 'Henüz tahsilat yok.')}</div>` : ''}</div></section>
          ${m.baska.length ? `<section class="bolum"><h2>Bu tekne için ödenenler</h2><div class="liste">${m.baska.map((h) => hareketSatir(h, { teknesiz: true })).join('')}</div></section>` : ''}
          ${s.notlar ? `<section class="bolum"><h2>Not</h2><div class="kart" style="white-space:pre-line">${esc(s.notlar)}</div></section>` : ''}</div>
      </div>`;
    baglaSatirlar(icerik, yenile);
    $('[data-taksit]').onclick = () => planFormu({ yon: 'giris', kategori: 'Sipariş tahsilatı', siparis_id: s.id, doviz: s.para_birimi, durum: 'bekliyor', kalem: 'Taksit' }, yenile);
    $('[data-iscilik]')?.addEventListener('click', () => maliyetFormu({ ...(m.satirlar.find((x) => 'iscilik' in x).iscilik || { kapsam: 'tekne', siparis_id: s.id, bolum: 'İşçilik', doviz: 'EUR' }) }, yenile));
    uretimBagla(ciz);
  };
  ciz();
}

function taksitHtml(t) {
  const kutu = (sinif, hedef, gun, tutar, durum) => `<button type="button" class="taksit ${sinif}" ${hedef}><span>${gun}</span><b>${tutar}</b><span>${durum}</span></button>`;
  const gelen = [...t.gelenler].reverse().map((h) => kutu('tamam', `data-har="${h.id}"`, gunAy(h.tarih), dv(harEUR(h) ?? h.tutar, harEUR(h) != null ? 'EUR' : h.doviz), 'Ödendi'));
  const acik = t.acikTaksit.map((p, i) => {
    const gec = p.vade && p.vade < V.h.today, eksik = Math.abs(p._kalan - Number(p.tutar)) > 0.005;
    return kutu(gec ? 'gecikti' : '', `data-plan="${p.id}"`, p.vade ? gunAy(p.vade) : 'Günü yok', dv(p._kalan, p.doviz),
      gec ? 'Gecikti' : eksik ? `${dv(p.tutar, p.doviz)} taksitten kalan` : i === t.acikTaksit.length - 1 && t.acikTaksit.length > 1 ? 'Son taksit' : 'Bekliyor');
  });
  const plansiz = t.kalan != null ? t.kalan - topla(t.acikTaksit, (p) => p._kalan) : 0;
  return `<div class="taksitler">${gelen.join('')}${acik.join('')}</div>
    ${plansiz >= 1 ? `<div class="gec">Alacağın ${dv(plansiz, t.s.para_birimi)} tutarı için taksit yazılmadı.</div>` : plansiz <= -1 ? `<div class="gec">Taksitler, kalan alacaktan ${dv(-plansiz, t.s.para_birimi)} fazla.</div>` : ''}`;
}

function maliyetHtml(m) {
  const sayi = (n, yazi) => yazi || eu(n);
  return `<section class="bolum"><h2>Maliyet</h2><div class="kutu"><table class="t"><thead><tr><th scope="col">Kalem</th><th scope="col" class="n">Plan</th><th scope="col" class="n">Gerçekleşen</th></tr></thead><tbody>
    ${m.satirlar.map((x) => `<tr><th scope="row">${'iscilik' in x ? `<button type="button" class="metin-btn" style="min-height:0" data-iscilik>${x.ad}</button>` : x.git ? `<a href="${x.git}">${esc(x.ad)}</a>` : esc(x.ad)}${x.not ? `<div class="soluk">${x.not}</div>` : ''}</th>
      <td class="n">${sayi(x.plan, x.planYazi)}${x.planNot ? `<div class="soluk">${x.planNot}</div>` : ''}</td><td class="n">${sayi(x.ger, x.gerYazi)}</td></tr>`).join('')}</tbody>
    <tfoot><tr><th scope="row">Bilinen maliyet</th><td class="n">${eu(m.plan)}</td><td class="n">${eu(m.ger)}</td></tr>${m.kar != null ? `<tr><th scope="row">Beklenen kâr</th><td class="n" colspan="2">${eu(m.kar)}</td></tr>` : ''}</tfoot></table></div>
    ${m.kar == null ? '<p class="soluk" style="margin:10px 0 0;max-width:62ch">Kâr, donanım fiyatları ve işçilik girilince burada çıkar. Eksikken yanıltıcı bir kâr göstermez.</p>' : ''}</section>`;
}

// ------------------------------------------------------------------ üretim: parça işaretleri ve aşamalar
const ASAMA = [['', 'Girilmedi'], ['0', 'Başlamadı'], ['0.5', 'Sürüyor'], ['1', 'Bitti']];
const asamaDeger = (m) => (m.hazir == null ? '' : Number(m.hazir) >= 1 ? '1' : Number(m.hazir) > 0 ? '0.5' : '0');
const asamaSinif = (d) => (d === '1' ? 'bitti' : d === '0.5' ? 'suruyor' : '');
const asamaSec = (m, ad) => { const d = asamaDeger(m); return `<select data-asama="${m.id}" class="${asamaSinif(d)}" aria-label="${esc(ad)}">${ASAMA.map(([k, a]) => `<option value="${k}" ${k === d ? 'selected' : ''}>${a}</option>`).join('')}</select>`; };

function uretimHtml(t) {
  const asama = t.asamalar.length ? `<section class="bolum"><h2>Üretim aşamaları</h2><div class="kutu">${t.parcalar.length ? '' : `<div style="padding:12px 0 4px">${t.girildi ? govde(t.oran, esc(t.durum), 'width="100%" style="max-width:420px"') : ''}<div class="soluk">${esc(t.durum)}</div></div>`}
      ${t.asamalar.map((m) => `<div class="asama"><span class="esnek">${esc(m.urun)}</span>${asamaSec(m, m.urun)}</div>`).join('')}</div></section>` : '';
  if (!t.parcalar.length) return asama || '<div class="kart soluk">Bu tekne için üretim aşaması yok.</div>';
  return `<section class="bolum"><h2>Kabuk parçaları</h2><div class="kutu dolgu">${govde(t.oran, esc(t.durum), 'width="100%" style="max-width:420px"')}
      <div style="padding:8px 0 4px">${esc(t.durum)}. Biten parçayı işaretle, gövde dolar.</div>
      ${t.parcalar.map((m) => `<label class="isaret"><input type="checkbox" data-parca="${m.id}" ${bittiMi(m) ? 'checked' : ''}><span class="esnek">${esc(m.urun)}</span></label>`).join('')}</div></section>${asama}`;
}
function uretimBagla(sonra) {
  const yaz = async (id, hazir, geri) => {
    const m = V.maliyet.find((x) => x.id === id), r = await sb.from('maliyet_kalemleri').update({ hazir }).eq('id', id);
    if (r.error) { geri(); hataVarsa(r.error); }
    m.hazir = hazir; hesapla(); sonra();
  };
  $$('[data-parca]').forEach((el) => (el.onchange = () => yaz(Number(el.dataset.parca), el.checked ? 1 : 0, () => (el.checked = !el.checked))));
  $$('[data-asama]').forEach((el) => { const once = el.value; el.onchange = () => yaz(Number(el.dataset.asama), el.value === '' ? null : Number(el.value), () => (el.value = once)); });
}

// ------------------------------------------------------------------ üretim tablosu: bütün tekneler yan yana
export async function gorUretim() {
  const gecerli = bekci();
  baslik('Üretim', { geri: false, alt: 'Biten parçayı işaretle, aşamanın durumunu seç.' });
  await yukle();
  if (!gecerli()) return;
  const ciz = () => {
    const x = scrollX, y = scrollY, yatay = $$('.uretim-kutu').map((k) => k.scrollLeft);
    icerik.innerHTML = [...new Set(V.siparisler.map((s) => s.model))].map((model) => {
      const ts = V.siparisler.filter((s) => s.model === model).map(tekneOzeti).filter((t) => t.uretim.length);
      if (!ts.length) return '';
      const kodlar = [...new Map(ts.flatMap((t) => t.uretim).map((m) => [m.kod || m.urun, m])).entries()];
      const hucre = (t, k) => {
        const m = t.uretim.find((u) => (u.kod || u.urun) === k);
        return !m ? '' : Number(m.hedef) >= 1 ? `<input type="checkbox" data-parca="${m.id}" aria-label="${esc(t.s.ad + ', ' + m.urun)}" ${bittiMi(m) ? 'checked' : ''}>` : asamaSec(m, `${t.s.ad}, ${m.urun}`);
      };
      return `<section class="bolum"><h2>${esc(model || 'Diğer')}</h2><div class="kutu uretim-kutu"><table class="t uretim"><thead><tr><th scope="col">Parça ve aşama</th>
        ${ts.map((t) => `<th scope="col"><a href="#/tekne/${t.s.id}" style="font-size:16px;font-weight:600">${esc(t.s.ad)}</a>${t.girildi ? govde(t.oran, esc(t.durum), 'width="150" height="21"') : ''}<div>${esc(t.durum)}</div></th>`).join('')}</tr></thead>
        <tbody>${kodlar.map(([k, m]) => `<tr><th scope="row">${esc(m.urun)}</th>${ts.map((t) => `<td>${hucre(t, k)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>`;
    }).join('') || '<div class="bos">Üretim aşaması yok.</div>';
    $$('.uretim-kutu').forEach((k, i) => (k.scrollLeft = yatay[i] || 0));
    scrollTo(x, y);
    uretimBagla(ciz);
  };
  ciz();
}
