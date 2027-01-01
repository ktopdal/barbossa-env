// Barbossa ERP - siparişler (müşterinin tekne siparişi), tekne sayfası ve üretim takibi
import { sb, D, $, $$, icerik, esc, ikon, baslik, bekci, bildir, hataVarsa, sayfalarYukle, trKucuk, excelDugme, genisYazi } from './ortak.js';
import { V, yukle, denemeler, denemeKartlari, hesapla, kalemleriYukle, tekneOzeti, maliyetOzeti, govde, motorKisa, musteri, ayar, gunAy, tTarih, dv, eu, topla, yolOzeti, iadeKalan, tamIade, harEUR, bittiMi, yapiliyor, isoGun, bugun, kodlar, kayitYaz, notlariKopyala, EK_IS } from './veri.js';
import { formModal, tekneFormu, paraGirisi, planFormu, maliyetFormu, hareketSatir, yolSatiri, baglaSatirlar } from './formlar.js';
import { alimSatir, alinacaklar, istenenler } from './satinalma.js';
import { musteriler, siparisMusterisi, stokMu, denemeHtml, dokumBelgesi } from './musteri.js';
import { ikiTus, ikiTusBagla } from './cikti.js';
import { belgeKarti, belgeBagla } from './belge.js';
import { kisiselKarti, opsiyonKarti, miniTekne } from './secim.js';
import { listeIndir } from './yedek.js';

// ------------------------------------------------------------------ siparişler
export async function gorSiparisler() {
  const gecerli = bekci();
  baslik('Siparişler', { geri: false, alt: genisYazi('Müşterilerin verdiği tekne siparişleri; stok için yapılan tekne de burada.'), eylem: `${excelDugme('s-excel')}<button type="button" class="btn" data-yeni>${ikon('arti', 17)}Yeni sipariş</button>` });
  await yukle();
  if (!gecerli()) return;
  const l = V.siparisler.map(tekneOzeti), gec = topla(l, (t) => t.geciken), model = new Map();
  l.forEach((t) => model.set(t.s.model, (model.get(t.s.model) || 0) + 1));
  $('[data-yeni]').onclick = () => yeniTekne();
  $('#s-excel').onclick = () => listeIndir('Siparisler', ['Sipariş', 'Müşteri', 'Model', 'Motor', 'Teslim', 'Üretim', 'Sözleşme', 'Tahsil edilen', 'Kalan alacak', 'Geciken', 'Para'], l.map((t) => [t.s.ad, musteri(t.s), t.s.model, t.s.motor, t.s.teslim_hedefi, t.durum, t.bedel, t.tahsil, t.kalan, t.geciken || null, t.s.para_birimi]));
  icerik.innerHTML = `<div class="sayilar"><div class="sayi-kutu"><div class="e">Sipariş</div><b>${l.length} tekne</b><div class="a">${esc([...model].map(([m, n]) => `${n} ${m}`).join(', '))}</div></div>
      <div class="sayi-kutu"><div class="e">Sözleşme toplamı</div><b>${eu(topla(l, (t) => t.bedel))}</b><div class="a">${l.some((t) => t.bedel == null) ? `<span class="gec">${l.filter((t) => t.bedel == null).length} bedel yazılmadı</span>` : 'Hepsi yazılı'}</div></div>
      <div class="sayi-kutu"><div class="e">Tahsil edilen</div><b>${eu(topla(l, (t) => t.tahsil))}</b></div>
      <div class="sayi-kutu vurgu"><div class="e">Kalan alacak</div><b>${eu(topla(l, (t) => t.kalan))}</b><div class="a">${gec ? `<span class="gec">${eu(gec)} gecikti</span>` : 'Geciken yok'}</div></div></div>
    ${siparisTablosu(l)}${takvimHtml(l)}${denemeHtml()}`;
  baglaSatirlar(icerik, gorSiparisler);
  $$('[data-yer]').forEach((x) => (x.onchange = async () => { hataVarsa((await sb.from('siparisler').update({ teslim_hedefi: x.dataset.yer }).eq('id', Number(x.value))).error); bildir('Teslim günü yazıldı'); gorSiparisler(); }));
  $$('[data-bos]').forEach((b) => (b.onclick = async () => { hataVarsa((await sb.from('siparisler').update({ teslim_hedefi: null }).eq('id', Number(b.dataset.bos))).error); bildir('Teslim günü boşaltıldı'); gorSiparisler(); }));
}

const teslimYaz = (s) => (s.teslim_hedefi ? gunAy(s.teslim_hedefi, true) : 'Seçilmedi');
export function siparisTablosu(liste) {
  if (!liste.length) return '<div class="kutu dolgu soluk">Henüz sipariş yok.</div>';
  return `<div class="kutu yalniz-genis"><table class="t"><thead><tr><th scope="col">Sipariş</th><th scope="col">Model ve motor</th><th scope="col">Üretim</th><th scope="col">Teslim</th><th scope="col" class="n">Sözleşme</th><th scope="col" class="n">Tahsil edilen</th><th scope="col" class="n">Kalan alacak</th></tr></thead><tbody>
    ${liste.map((t) => `<tr data-git="#/tekne/${t.s.id}"><th scope="row"><a href="#/tekne/${t.s.id}" style="color:inherit;text-decoration:none">${esc(t.s.ad)}</a></th><td>${esc(t.s.model)}<div class="soluk">${esc(motorKisa(t.s)) || 'Motor yazılmadı'}</div></td>
      <td>${t.girildi ? govde(t.oran, esc(t.durum), 'width="150" height="21"') : ''}<div class="soluk">${esc(t.durum)}</div></td><td>${t.s.teslim_hedefi ? teslimYaz(t.s) : '<span class="gec">Seçilmedi</span>'}</td>
      <td class="n">${t.bedel != null ? dv(t.bedel, t.s.para_birimi) : '<span class="gec">Yazılmadı</span>'}</td><td class="n">${t.tahsil != null ? eu(t.tahsil) : ''}</td><td class="n"><b>${dv(t.kalan, t.s.para_birimi)}</b>${t.geciken ? `<div class="gec" style="font-size:12px">${eu(t.geciken)} gecikti</div>` : ''}</td></tr>`).join('')}</tbody></table></div>
    <div class="liste dar-liste">${liste.map((t) => `<a class="kalem" href="#/tekne/${t.s.id}"><span class="esnek"><span class="ad">${esc(t.s.ad)}</span><span class="soluk" style="display:block">${esc([motorKisa(t.s) || t.s.model, t.durum, t.s.teslim_hedefi ? `teslim ${gunAy(t.s.teslim_hedefi)}` : ''].filter(Boolean).join(' · '))}</span></span><span class="sag n"><b>${dv(t.kalan, t.s.para_birimi)}</b>${t.geciken ? `<span class="gec" style="display:block;font-size:12px">${eu(t.geciken)} gecikti</span>` : ''}</span></a>`).join('')}</div>`;
}
// Teslim takvimi: söz verilen günler ve o güne ayrılan tekneler; boş yere tekne seçilir
export function takvimOku() { try { return JSON.parse(ayar('teslim_takvimi') || '[]'); } catch { return []; } }
function takvimHtml(liste) {
  const g = new Map(), al = (gun) => { if (!g.has(gun)) g.set(gun, []); return g.get(gun); };
  const kalan = new Set(liste.map((t) => t.s.id));
  for (const x of takvimOku()) {
    const uyan = liste.filter((t) => kalan.has(t.s.id) && t.s.model === x.model && t.s.teslim_hedefi === x.gun).slice(0, x.adet);
    uyan.forEach((t) => kalan.delete(t.s.id));
    al(x.gun).push({ model: x.model, dolu: uyan, bos: x.adet - uyan.length });
  }
  for (const t of liste) if (kalan.has(t.s.id) && t.s.teslim_hedefi) { const l = al(t.s.teslim_hedefi), y = l.find((z) => z.model === t.s.model); y ? y.dolu.push(t) : l.push({ model: t.s.model, dolu: [t], bos: 0 }); kalan.delete(t.s.id); }
  const gunsuz = liste.filter((t) => !t.s.teslim_hedefi);
  if (!g.size) return '';
  const satir = (gun, x) => `<tr><th scope="row" style="white-space:nowrap">${gunAy(gun, true)}</th><td>${x.dolu.length + x.bos} ${esc(x.model)}</td><td>${x.dolu.map((t) => `<span class="satir" style="gap:5px;display:inline-flex;margin-right:12px"><a href="#/tekne/${t.s.id}">${esc(t.s.ad)}</a><button type="button" class="kaldir" style="width:22px;height:22px" data-bos="${t.s.id}" aria-label="${esc(t.s.ad)}, bu günden çıkar">${ikon('kapat', 12)}</button></span>`).join('')}
      ${Array.from({ length: x.bos }, () => { const s = gunsuz.filter((t) => t.s.model === x.model); return s.length ? `<select data-yer="${gun}" aria-label="${gunAy(gun, true)}, ${esc(x.model)}" style="width:170px;min-height:31px;padding:3px 24px 3px 9px;margin:1px 6px 1px 0"><option value="">Tekne seç</option>${s.map((t) => `<option value="${t.s.id}">${esc(t.s.ad)}</option>`).join('')}</select>` : '<span class="soluk">Boş yer</span> '; }).join('')}</td></tr>`;
  return `<section class="bolum"><h2>Teslim takvimi</h2><div class="kutu"><table class="t"><thead><tr><th scope="col">Teslim günü</th><th scope="col">Söz verilen</th><th scope="col">Hangi tekne</th></tr></thead><tbody>${[...g].sort((a, b) => a[0].localeCompare(b[0])).map(([gun, l]) => l.map((x) => satir(gun, x)).join('')).join('')}</tbody></table></div></section>`;
}

// ------------------------------------------------------------------ yeni sipariş
export function yeniTekne({ musteri: kim } = {}) {
  const modeller = [...new Set(V.siparisler.map((s) => s.model).filter(Boolean))], M = musteriler();
  const no = (m) => 1 + Math.max(0, ...V.siparisler.filter((s) => s.model === m).map((s) => Number(s.ad.match(/^\S+\s+(\d+)/)?.[1]) || 0));
  const sablon = D.sayfalar.filter((s) => s.tur === 'sablon' && s.aktif && !/^Envanter taslağı/.test(s.ad)), listeSec = (m) => sablon.find((s) => s.ad.includes(m))?.id ?? '';
  const adYap = (m, ad) => `${(m || '').split(' ')[0]} ${no(m)} ${ad.toLocaleUpperCase('tr-TR')}`.trim(), ilkModel = modeller.includes(kim?.kayit?.model) ? kim.kayit.model : modeller[0];
  const kimAdi = (k, yeni) => (k === 'stok' ? 'Stok' : k === 'yeni' ? yeni : M.find((x) => x.key === k)?.ad || '');
  let elle = false;
  formModal('Yeni sipariş', [
    { k: 'kim', l: 'Siparişi veren', t: 'secim', s: [['stok', 'Stok (müşterisi henüz yok)'], ['yeni', 'Yeni müşteri'], ...M.filter((x) => x.asama !== 'vazgecti').map((x) => [x.key, x.ad])] },
    { k: 'yeniAd', l: 'Müşterinin adı', zorunlu: true },
    { k: 'model', l: 'Model', t: 'secim', s: modeller.map((m) => [m, m]), yan: true }, { k: 'ad', l: 'Teknenin adı', zorunlu: true },
    { k: 'sozlesme_bedeli', l: 'Sözleşme bedeli (€)', t: 'sayi', yan: true }, { k: 'teslim_hedefi', l: 'Teslim tarihi', t: 'tarih' },
    { k: 'motor', l: 'Motor' },
    { k: 'liste', l: 'Malzeme listesi', t: 'secim', sayi: true, s: [...sablon.map((s) => [s.id, s.ad + ' kopyalansın']), ['', 'Boş başlasın']] },
    { k: 'deneme', l: 'Deneme siparişi: hiçbir hesaba girmesin', t: 'onay' },
  ], { kim: kim?.key || 'yeni', model: ilkModel, ad: adYap(ilkModel, kim?.ad || ''), sozlesme_bedeli: kim?.kayit?.teklif ?? null, liste: listeSec(ilkModel) }, async (y) => {
    if ([...V.siparisler, ...denemeler()].some((s) => trKucuk(s.ad) === trKucuk(y.ad))) { bildir('Bu adla bir sipariş var', true); throw new Error('aynı ad'); }
    // Motor listesi ve üretim aşamaları aynı modelin son teknesinden, durumları boş olarak
    const ornek = V.siparisler.filter((s) => s.model === y.model).pop();
    const kopyala = (no) => V.maliyet.filter((m) => ornek && m.siparis_id === ornek.id && (m.kapsam === 'uretim' || (m.kapsam === 'tekne' && m.bolum !== 'İşçilik'))).map(({ id, ...m }) => ({
      ...m, siparis_id: no, gerceklesen: null, odenen: null, kalan_odeme: null, odeme_gunu: null, hazir: m.kapsam === 'uretim' && Number(m.hedef) >= 1 ? 0 : null,
      ...(m.kapsam === 'uretim' ? { notlar: '', marka: '', birim: '' } : {}) }));
    if (y.deneme) { // hiçbir satırı gerçek tablolara girmez; şablon listeyi olduğu gibi okur
      const { no, l } = denemeKartlari({ siparis: { ad: y.ad, model: y.model, sayfa_id: y.liste || null, sozlesme_bedeli: y.sozlesme_bedeli, onceden_alinan: 0, acilis_alacagi: y.sozlesme_bedeli, teslim_hedefi: y.teslim_hedefi, motor: y.motor }, maliyet: kopyala(null), ayar: (n) => ({ [`musteri:deneme${n}`]: { ad: kimAdi(y.kim, y.yeniAd) || y.ad, siparisler: [n], asama: 'siparis' } }) });
      hataVarsa((await sb.from('nakit_ayarlar').upsert(l)).error);
      bildir('Deneme siparişi açıldı'); await yukle(); location.hash = `#/tekne/${no}`; return;
    }
    let sayfa;
    if (y.liste) { const r = await sb.rpc('tekne_olustur', { p_ad: y.ad, p_kaynak: y.liste }); hataVarsa(r.error); sayfa = r.data; await kalemleriYukle(); await notlariKopyala(y.liste, sayfa); }
    else { const r = await sb.from('sayfalar').insert({ ad: y.ad, tur: 'tekne', sira: V.siparisler.length + 1 }).select('id').single(); hataVarsa(r.error); sayfa = r.data.id; }
    const r = await sb.from('siparisler').insert({ ad: y.ad, model: y.model, sayfa_id: sayfa, para_birimi: 'EUR', sozlesme_bedeli: y.sozlesme_bedeli, onceden_alinan: 0,
      acilis_alacagi: y.sozlesme_bedeli, teslim_hedefi: y.teslim_hedefi, motor: y.motor, sira: V.siparisler.length + 1 }).select('id').single();
    hataVarsa(r.error);
    const kopya = kopyala(r.data.id);
    if (kopya.length) hataVarsa((await sb.from('maliyet_kalemleri').insert(kopya)).error);
    // Müşteri kartına bağla; kartı yoksa aç
    const m = M.find((x) => x.key === y.kim);
    if (y.kim === 'yeni') await kayitYaz('musteri:', { ad: y.yeniAd, siparisler: [r.data.id], asama: 'siparis' });
    else if (m) await kayitYaz('musteri:', { ...(m.kayit || { ad: m.ad }), takip: null, siparisler: [...m.siparisler.map((s) => s.id), r.data.id], asama: 'siparis' });
    await sayfalarYukle();
    bildir('Sipariş açıldı');
    location.hash = `#/tekne/${r.data.id}`;
  }, null, { dugme: 'Siparişi aç', alt: '<p class="soluk" style="margin:0">Üretim aşamaları ve motor listesi aynı modelin son teknesinden gelir. Taksitleri sonra tekne sayfasında yazarsın.</p>',
    hazir(m, oku) {
      const y = oku(), ad = $('#f-ad', m), yeniKutu = $('[data-alan="yeniAd"]', m);
      yeniKutu.hidden = y.kim !== 'yeni';
      ad.oninput = () => { elle = true; };
      if (!elle) ad.value = adYap(y.model, kimAdi(y.kim, y.yeniAd));
      $('#f-model', m).onchange = (e) => { $('#f-liste', m).value = listeSec(e.target.value); };
    } });
}

// ------------------------------------------------------------------ tekne sayfası
export async function gorTekne(id) {
  const gecerli = bekci(), ad = V.siparisler.find((x) => x.id === Number(id))?.ad || 'Sipariş';
  if ($('#baslik').textContent !== ad) baslik(ad);
  await yukle(); await kalemleriYukle();
  if (!gecerli()) return;
  const s = V.siparisler.find((x) => x.id === Number(id));
  if (!s) { baslik('Sipariş'); icerik.innerHTML = '<div class="bos">Sipariş bulunamadı. <a href="#/siparisler">Siparişlere dön</a></div>'; return; }
  const kalem = V.kalemler.filter((k) => k.sayfa_id === s.sayfa_id), yenile = () => gorTekne(id), kim = siparisMusterisi(s.id);
  baslik(s.ad, { alt: `${esc([s.model, motorKisa(s)].filter(Boolean).join(', '))}. ${s.teslim_hedefi ? `Teslim ${gunAy(s.teslim_hedefi, true)}.` : 'Teslim günü seçilmedi.'} ${stokMu(s) ? 'Stok teknesi.' : kim ? `Müşteri: <a href="#/musteri/${kim.key}">${esc(kim.ad)}</a>` : ''}`,
    eylem: `<div class="ikili-dugme"><button type="button" class="btn ikincil" data-duzenle>${ikon('kalem', 16)}Düzenle</button><button type="button" class="btn ikincil" data-tahsilat>Tahsilat gir</button>${kim && !stokMu(s) ? `<a class="btn ikincil" href="#/ozet/${s.id}">${ikon('ozet', 17)}Müşteri özeti</a>` : ''}<a class="btn" href="#/satinalma?tekne=${s.id}">${ikon('satinalma', 17)}Satın alma</a></div>` });
  $('[data-duzenle]').onclick = () => tekneFormu({ ...s }, yenile, () => (location.hash = '#/siparisler'));
  $('[data-tahsilat]').onclick = () => paraGirisi(yenile, { siparis_id: s.id });
  const ciz = () => {
    const t = tekneOzeti(s), m = maliyetOzeti(t, kalem);
    icerik.innerHTML = `
      <section class="kart para-kart"><div class="para-ust">
          <div><div class="soluk">Kalan alacak</div><div class="buyuk">${dv(t.kalan, s.para_birimi)}</div></div>
          <div><div class="soluk">Sözleşme</div><div class="orta">${t.bedel != null ? dv(t.bedel, s.para_birimi) : '<span class="gec">Yazılmadı</span>'}</div></div>
          <div><div class="soluk">Tahsil edilen</div><div class="orta">${t.tahsil != null ? dv(t.tahsil, s.para_birimi) : 'Girilmedi'}</div></div>
          <button type="button" class="btn ikincil kucuk taksit-ekle" data-taksit>Taksit ekle</button></div>
        ${Math.abs(t.fark) >= 1 ? `<div class="ipucu uyari">Sözleşme, önceden alınan ve kalan alacak birbirini tutmuyor: ${dv(Math.abs(t.fark), s.para_birimi)} fark var. Düzenle içindeki Ayrıntılar'dan düzelt.</div>` : ''}
        ${taksitHtml(t)}</section>
      ${stokMu(s) ? '' : `<div class="uclu"><div>${belgeKarti(s)}${opsiyonKarti(s)}</div>${kisiselKarti(s)}</div>`}
      <div class="iki">
        <div>${uretimHtml(t)}</div>
        <div class="genisce">${maliyetHtml(m, s)}${malzemeHtml(s)}
          <section class="bolum"><div class="bb-satir"><h2>Satın alma</h2><a class="metin-btn ic" href="#/satinalma?tekne=${s.id}">Yeni talep</a></div>
            <div class="liste">${t.alimlar.length ? t.alimlar.map((a) => alimSatir(a, false)).join('') : '<div class="kalem soluk" style="cursor:default">Bu tekne için henüz satın alma talebi yok.</div>'}</div></section>
          <section class="bolum"><div class="bb-satir"><h2>Cari hareketleri</h2>${kim && !stokMu(s) ? `<span class="belge-adi" data-dokum>Hesap dökümü${ikiTus('dokum', 'Hesap dökümü')}</span>` : ''}</div>${yolSatiri(yolOzeti(t.gelenler, s.onceden_alinan, s.para_birimi))}<div class="liste">${t.gelenler.map((h) => hareketSatir(h, { teknesiz: true })).join('')}
            ${Number(s.onceden_alinan) ? `<div class="kalem" style="cursor:default"><div class="esnek"><div class="ad">Önceden alınan</div><div class="soluk">${tTarih(V.h.kesim)} öncesi${s.acilis_notu ? ' · ' + esc(s.acilis_notu) : ''}</div></div><b class="arti n">+${dv(s.onceden_alinan, s.para_birimi)}</b></div>` : ''}
            ${!t.gelenler.length && !Number(s.onceden_alinan) ? `<div class="kalem soluk" style="cursor:default">${esc(s.acilis_notu || 'Henüz tahsilat yok.')}</div>` : ''}</div></section>
          ${m.baska.length ? `<section class="bolum"><h2>Bu tekne için ödenenler</h2><div class="liste">${m.baska.map((h) => hareketSatir(h, { teknesiz: true })).join('')}</div></section>` : ''}
          <section class="bolum"><div class="bb-satir"><h2>Not</h2><button type="button" class="metin-btn ic" data-not>${s.notlar ? 'Düzenle' : 'Not ekle'}</button></div><div class="kart ${s.notlar ? '' : 'soluk'}" style="white-space:pre-line">${esc(s.notlar || 'Bu tekne için not yazılmadı.')}</div></section></div>
      </div>`;
    baglaSatirlar(icerik, yenile); belgeBagla(s, yenile); miniTekne(s);
    $('[data-not]').onclick = () => formModal(`${s.ad}, not`, [{ k: 'notlar', l: 'Not', t: 'uzun' }], { notlar: s.notlar || '' }, async (y) => { hataVarsa((await sb.from('siparisler').update({ notlar: y.notlar }).eq('id', s.id)).error); bildir('Not kaydedildi'); yenile(); });
    if ($('[data-dokum]')) ikiTusBagla($('[data-dokum]'), () => dokumBelgesi({ ...kim, ozet: [t] }));
    $('[data-taksit]').onclick = () => planFormu({ yon: 'giris', kategori: 'Sipariş tahsilatı', siparis_id: s.id, doviz: s.para_birimi, durum: 'bekliyor', kalem: 'Taksit' }, yenile);
    $('[data-iscilik]')?.addEventListener('click', () => maliyetFormu({ ...(m.satirlar.find((x) => 'iscilik' in x).iscilik || { kapsam: 'tekne', siparis_id: s.id, bolum: 'İşçilik', doviz: 'EUR' }) }, yenile));
    uretimBagla(ciz);
  };
  ciz();
}

function taksitHtml(t) {
  const kutu = (sinif, hedef, gun, tutar, durum) => `<button type="button" class="taksit ${sinif}" ${hedef}><span>${gun}</span><b>${tutar}</b><span>${durum}</span></button>`;
  const gelen = [...t.gelenler].reverse().filter((h) => h.yon === 'giris' && !tamIade(h)).map((h) => kutu('tamam', `data-har="${h.id}"`, gunAy(h.tarih), harEUR(h) != null ? dv(iadeKalan(h)) : dv(h.tutar, h.doviz), 'Ödendi'));
  const acik = t.acikTaksit.map((p, i) => {
    const gec = p.vade && p.vade < V.h.today, eksik = Math.abs(p._kalan - Number(p.tutar)) > 0.005;
    return kutu(gec ? 'gecikti' : '', `data-plan="${p.id}"`, p.vade ? gunAy(p.vade) : 'Günü yok', dv(p._kalan, p.doviz),
      gec ? 'Gecikti' : eksik ? `${dv(p.tutar, p.doviz)} taksitten kalan` : i === t.acikTaksit.length - 1 && t.acikTaksit.length > 1 ? 'Son taksit' : 'Bekliyor');
  });
  const plansiz = t.kalan != null ? t.kalan - topla(t.acikTaksit, (p) => p._kalan) : 0;
  return `<div class="taksitler">${gelen.join('')}${acik.join('')}</div>
    ${plansiz >= 1 ? `<div class="gec">Alacağın ${dv(plansiz, t.s.para_birimi)} tutarı için taksit yazılmadı.</div>` : plansiz <= -1 ? `<div class="gec">Taksitler, kalan alacaktan ${dv(-plansiz, t.s.para_birimi)} fazla.</div>` : ''}`;
}
export function maliyetHtml(m, s) {
  const sayi = (n, yazi) => yazi || eu(n);
  return `<section class="bolum"><div class="bb-satir"><h2>Maliyet</h2><a class="metin-btn ic" href="#/maliyet/tekne/${s.id}">Ayrıntısı</a></div><div class="kutu"><table class="t"><thead><tr><th scope="col">Kalem</th><th scope="col" class="n">Plan</th><th scope="col" class="n">Gerçekleşen</th></tr></thead><tbody>
    ${m.satirlar.map((x) => `<tr><th scope="row">${'iscilik' in x ? `<button type="button" class="metin-btn ic" data-iscilik>${x.ad}</button>` : x.git ? `<a href="${x.git}">${esc(x.ad)}</a>` : esc(x.ad)}${x.not ? `<div class="soluk">${x.not}</div>` : ''}</th>
      <td class="n">${sayi(x.plan, x.planYazi)}${x.planNot ? `<div class="soluk">${x.planNot}</div>` : ''}</td><td class="n">${sayi(x.ger, x.gerYazi)}</td></tr>`).join('')}</tbody>
    <tfoot><tr><th scope="row">Bilinen maliyet</th><td class="n">${eu(m.plan)}</td><td class="n">${eu(m.ger)}</td></tr>${m.kar != null ? `<tr><th scope="row">Beklenen kâr</th><td class="n" colspan="2">${eu(m.kar)}</td></tr>` : ''}</tfoot></table></div>
    ${m.kar == null ? '<p class="soluk" style="margin:7px 0 0">Kâr, donanım fiyatları ve işçilik girilince burada çıkar; eksikken yanıltıcı bir kâr göstermez.</p>' : ''}</section>`;
}
// Malzemenin ne kadarı istendi, ne kadarı geldi
export function malzemeSayisi(tekne) {
  const once = istenenler(tekne), l = alinacaklar(tekne).filter((k) => !k.liste), d = (k) => { const x = kodlar(k.a).map((y) => once.get(y)); return x.every((y) => y === 'geldi') ? 'geldi' : x.some(Boolean) ? 'istendi' : 'yok'; };
  const n = { geldi: 0, istendi: 0, yok: 0 };
  l.forEach((k) => n[d(k)]++);
  return { ...n, toplam: l.length };
}
function malzemeHtml(s) {
  const n = malzemeSayisi(s.id);
  if (!n.toplam) return '';
  return `<section class="bolum"><div class="bb-satir"><h2>Malzeme</h2>${s.sayfa_id && !V.deneme ? `<a class="metin-btn ic" href="#/envanter/${s.sayfa_id}">Envanteri aç</a>` : ''}</div><div class="kart"><div style="display:flex;height:9px;border-radius:5px;overflow:hidden;background:var(--cizgi)"><i style="width:${n.geldi / n.toplam * 100}%;background:var(--yesil)"></i><i style="width:${n.istendi / n.toplam * 100}%;background:#6FA8CC"></i></div>
    <div class="satir" style="margin-top:7px;flex-wrap:wrap;font-size:13px"><span>${n.toplam} ürün</span><span class="arti">${n.geldi} geldi</span><span style="color:var(--mavi)">${n.istendi} istendi</span><span class="soluk" style="font-size:13px">${n.yok} daha istenmedi</span></div></div></section>`;
}

// ------------------------------------------------------------------ üretim: parça işaretleri ve aşamalar
const ASAMA = [['', 'Girilmedi'], ['0', 'Başlanmadı'], ['0.5', 'Yapılıyor'], ['1', 'Bitti']];
const asamaDeger = (m) => (m.hazir == null ? '' : Number(m.hazir) >= 1 ? '1' : Number(m.hazir) > 0 ? '0.5' : '0');
const asamaSinif = (d) => (d === '1' ? 'bitti' : d === '0.5' ? 'suruyor' : '');
const asamaSec = (m, ad) => { const d = asamaDeger(m); return `<select data-asama="${m.id}" class="${asamaSinif(d)}" aria-label="${esc(ad)}">${ASAMA.map(([k, a]) => `<option value="${k}" ${k === d ? 'selected' : ''}>${a}</option>`).join('')}</select>`; };
// Kabuk parçası tek düğme: her dokunuş bir sonraki duruma geçer
export const sonrakiDurum = (m) => (bittiMi(m) ? 0 : yapiliyor(m) ? 1 : 0.5);
export const durumAdi = (m) => (bittiMi(m) ? 'Bitti' : yapiliyor(m) ? 'Yapılıyor' : 'Başlanmadı');
const parcaDugme = (m, ad) => `<button type="button" class="durum ${asamaSinif(asamaDeger(m))}" data-parca="${m.id}" aria-label="${esc(ad)}: ${durumAdi(m)}">${durumAdi(m)}</button>`;
// Yapılan ya da biten işin günleri, okunur biçimde
export function gunYazisi(m) {
  const b = isoGun(m.birim), t = isoGun(m.marka);
  if (bittiMi(m)) return [b ? `başladı ${gunAy(b)}` : '', t ? `bitti ${gunAy(t)}` : ''].filter(Boolean).join(', ');
  return [b && yapiliyor(m) ? `başladı ${gunAy(b)}` : '', t ? `tahmini bitiş ${gunAy(t)}${yapiliyor(m) && t < bugun() ? ' (geçti)' : ''}` : ''].filter(Boolean).join(', ');
}
export function gunFormu(m, sonra) {
  const bitti = bittiMi(m);
  formModal(m.urun, [{ k: 'birim', l: 'Başladığı gün', t: 'tarih', yan: true }, { k: 'marka', l: bitti ? 'Bittiği gün' : 'Tahmini bitiş', t: 'tarih' }], m, async (y) => {
    if (y.birim && y.marka && y.marka < y.birim) { bildir('Bitiş, başlangıçtan önce olamaz', true); throw Object.assign(new Error('tarih'), { alan: 'marka' }); }
    const yeni = { birim: y.birim || '', marka: y.marka || '' };
    hataVarsa((await sb.from('maliyet_kalemleri').update(yeni).eq('id', m.id)).error);
    Object.assign(m, yeni); hesapla(); bildir('Kaydedildi'); sonra();
  }, null, { alt: bitti ? '' : '<p class="soluk" style="margin:0">Tahmini bitiş müşteri özetinde de görünür. Boş bırakırsan yalnız "Yapılıyor" yazar.</p>' });
}
// Durumu tekrarlayan sözler atılır; kalan not, bitiş günü ve para tek satırda
const asamaNotu = (m) => [(m.notlar || '').replace(/(^|\s*·\s*)(Üretilmedi|Hazır)$/, ''), gunYazisi(m), m.tedarikci, m.gerceklesen != null ? `gerçekleşen ${dv(m.gerceklesen, m.doviz)}` : m.plan_toplam != null ? `plan ${dv(m.plan_toplam, m.doviz)}` : '', Number(m.kalan_odeme) > 0 ? `${dv(m.kalan_odeme, m.doviz)} ödenecek` : ''].filter(Boolean).join(' · ');

const gunDugme = (m) => (yapiliyor(m) && !isoGun(m.marka) ? `<button type="button" class="metin-btn gun-btn" data-gunler="${m.id}">Tahmini bitiş yaz</button>` : '');
function uretimHtml(t) {
  const not = (m) => `${asamaNotu(m) ? `<span class="soluk" style="display:block">${esc(asamaNotu(m))}</span>` : ''}${gunDugme(m)}`;
  const satirlar = (l) => l.map((m) => `<div class="asama"><span class="esnek"><button type="button" class="metin-btn" data-mal="${m.id}">${esc(m.urun)}</button>${not(m)}</span>${asamaSec(m, m.urun)}</div>`).join('');
  const ek = t.ekIsler.length ? `<details class="grup" style="margin-top:12px"><summary>Varsa ek işler<span class="soluk">${t.ekIsler.length}</span></summary><div class="kutu" style="border-top:0;border-radius:0 0 var(--r) var(--r)">${satirlar(t.ekIsler)}</div></details>` : '';
  const asama = t.asamalar.length ? `<section class="bolum"><h2>Üretim aşamaları</h2><div class="kutu">${t.parcalar.length ? '' : `<div style="padding:10px 0 4px">${t.girildi ? govde(t.oran, esc(t.durum), 'width="100%" style="max-width:420px"') : ''}<div class="soluk">${esc(t.durum)}</div></div>`}
      ${satirlar(t.asamalar)}</div></section>${ek}` : ek;
  if (!t.parcalar.length) return asama || '<div class="kart soluk">Bu tekne için üretim aşaması yok.</div>';
  return `<section class="bolum"><h2>Kabuk parçaları</h2><div class="kutu dolgu">${govde(t.oran, esc(t.durum), 'width="100%" style="max-width:420px"')}
      <div class="soluk" style="padding:6px 0 3px">${esc(t.durum)}. Dokundukça Yapılıyor, Bitti olur.</div>
      ${t.parcalar.map((m) => `<div class="isaret"><span class="esnek">${esc(m.urun)}${not(m)}</span>${parcaDugme(m, m.urun)}<button type="button" class="kaldir" data-mal="${m.id}" aria-label="${esc(m.urun)}, not ve maliyet">${ikon('kalem', 15)}</button></div>`).join('')}</div></section>${asama}`;
}
export async function hazirYaz(id, hazir, geri = () => {}) {
  const m = V.maliyet.find((x) => x.id === id), yeni = { hazir }, g = bugun();
  // Günler kendiliğinden yazılır: başlayınca bugün başladı, bitince bugün bitti; geri alınca silinir
  if (hazir >= 1) yeni.marka = g;
  else {
    if (bittiMi(m)) yeni.marka = '';
    if (hazir > 0) { if (!isoGun(m.birim)) yeni.birim = g; } else if (m.birim) yeni.birim = '';
  }
  const r = await sb.from('maliyet_kalemleri').update(yeni).eq('id', id);
  if (r.error) { geri(); hataVarsa(r.error); }
  Object.assign(m, yeni); hesapla();
}
function uretimBagla(sonra) {
  const yaz = async (id, hazir, geri) => { await hazirYaz(id, hazir, geri); sonra(); };
  $$('[data-parca]').forEach((el) => (el.onclick = async () => { el.disabled = true; try { await yaz(Number(el.dataset.parca), sonrakiDurum(V.maliyet.find((m) => m.id === Number(el.dataset.parca)))); } finally { el.disabled = false; } }));
  $$('[data-gunler]').forEach((el) => (el.onclick = () => gunFormu(V.maliyet.find((m) => m.id === Number(el.dataset.gunler)), sonra)));
  $$('[data-asama]').forEach((el) => { const once = el.value; el.onchange = () => yaz(Number(el.dataset.asama), el.value === '' ? null : Number(el.value), () => (el.value = once)); });
}

// ------------------------------------------------------------------ üretim takibi: aynı modelin tekneleri yan yana
export async function gorUretim() {
  const gecerli = bekci();
  baslik('Üretim takibi', { geri: false, alt: genisYazi('Parçaya dokundukça Yapılıyor, Bitti olur; aşamanın durumunu seç. Kaleme dokununca not, günler ve maliyet açılır.'), eylem: excelDugme('u-excel') });
  await yukle();
  if (!gecerli()) return;
  $('#u-excel').onclick = () => listeIndir('Uretim', ['Tekne', 'Parça ya da aşama', 'Durum', 'Başladığı gün', 'Bitiş günü', 'Kim yapıyor', 'Planlanan', 'Gerçekleşen', 'Kalan ödeme', 'Ödeme günü', 'Para', 'Not'], V.siparisler.flatMap((s) => V.maliyet.filter((m) => m.kapsam === 'uretim' && m.siparis_id === s.id).map((m) => [s.ad, m.urun, ASAMA.find(([k]) => k === asamaDeger(m))[1], m.birim, m.marka, m.tedarikci, m.plan_toplam, m.gerceklesen, m.kalan_odeme, m.odeme_gunu, m.doviz, m.notlar])));
  const ciz = () => {
    const x = scrollX, y = scrollY, yatay = $$('.uretim-kutu').map((k) => k.scrollLeft), T = V.siparisler.map(tekneOzeti).filter((t) => t.uretim.length);
    icerik.innerHTML = `<div class="sayilar">${T.map((t) => `<a class="sayi-kutu" href="#/tekne/${t.s.id}"><div class="e">${esc(t.s.ad)}</div>${govde(t.oran, esc(t.durum), 'width="100%" height="22" style="margin:4px 0 3px"')}<div class="a" style="color:var(--yazi)">${esc(t.durum)}</div><div class="a">${t.s.teslim_hedefi ? `Teslim ${gunAy(t.s.teslim_hedefi)}` : 'Teslim günü seçilmedi'}</div></a>`).join('')}</div>
    ${[...new Set(V.siparisler.map((s) => s.model))].map((model) => {
      const ts = T.filter((t) => t.s.model === model);
      if (!ts.length) return '';
      const l = [...new Map(ts.flatMap((t) => t.uretim).map((m) => [m.kod || m.urun, m])).entries()], parca = l.filter(([, m]) => Number(m.hedef) >= 1), kalan = l.filter(([, m]) => !(Number(m.hedef) >= 1)), asama = kalan.filter(([, m]) => m.bolum !== EK_IS), ek = kalan.filter(([, m]) => m.bolum === EK_IS);
      const satirNo = (t, k) => t.uretim.find((u) => (u.kod || u.urun) === k);
      // Bütün teknelerde aynı olan not bir kez, adın altında yazılır
      const ortakNot = (k) => { const n = ts.map((t) => { const m = satirNo(t, k); return m ? asamaNotu(m) : ''; }); return ts.length > 1 && n[0] && n.every((x) => x === n[0]) ? n[0] : ''; };
      const hucre = (t, k, ortak) => {
        const m = satirNo(t, k);
        if (!m) return '';
        const not = ortak ? '' : asamaNotu(m);
        return `<div class="satir" style="gap:4px">${Number(m.hedef) >= 1 ? parcaDugme(m, `${t.s.ad}, ${m.urun}`) : asamaSec(m, `${t.s.ad}, ${m.urun}`)}<button type="button" class="kaldir" style="height:26px" data-mal="${m.id}" aria-label="${esc(t.s.ad + ', ' + m.urun)}, not ve maliyet">${ikon('kalem', 14)}</button></div>${not ? `<div class="soluk" style="font-size:11.5px;max-width:190px">${esc(not)}</div>` : ''}${gunDugme(m)}`;
      };
      const satirlar = (ad, s) => (s.length ? `<tr class="bant"><td colspan="${ts.length + 1}">${ad}</td></tr>${s.map(([k, m]) => { const o = ortakNot(k); return `<tr><th scope="row">${esc(m.urun)}${o ? `<div class="soluk yalniz-genis" style="font-weight:400;font-size:11.5px">${esc(o)}</div>` : ''}</th>${ts.map((t) => `<td>${hucre(t, k, o)}</td>`).join('')}</tr>`; }).join('')}` : '');
      return `<section class="bolum"><h2>${esc(model || 'Diğer')}</h2><div class="kutu uretim-kutu"><table class="t uretim"><thead><tr><th scope="col">Parça ve aşama</th>${ts.map((t) => `<th scope="col"><a href="#/tekne/${t.s.id}">${esc(t.s.ad)}</a></th>`).join('')}</tr></thead><tbody>${satirlar('Kabuk parçaları', parca)}${satirlar('Üretim aşamaları', asama)}${satirlar('Varsa ek işler', ek)}</tbody></table></div></section>`;
    }).join('') || '<div class="bos">Üretim aşaması yok.</div>'}`;
    $$('.uretim-kutu').forEach((k, i) => (k.scrollLeft = yatay[i] || 0));
    scrollTo(x, y);
    baglaSatirlar(icerik, () => gorUretim());
    uretimBagla(ciz);
  };
  ciz();
}
