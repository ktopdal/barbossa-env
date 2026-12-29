// Barbossa ERP - envanter: her teknenin malzeme listesi, ortak listeler ve taslak
import { sb, D, $, $$, icerik, esc, ikon, para, adetFmt, yetkili, yonetici, sade, sayiOku, bildir, hataVarsa, baslik, bekci, modal, sayfalarYukle, excelDugme } from './ortak.js';
import { V, yukle, kalemleriYukle, kalemAyir, kalemYaz, kalemAnahtar, taslakListe, sonFiyatlar, fiyatGecmisi, tedAd, tedAnahtar, notlariKopyala, dv, gunAy, sipAd } from './veri.js';
import { formModal } from './formlar.js';
import { istenenler } from './satinalma.js';
import { listeIndir } from './yedek.js';

const S = { liste: null, grup: '', ara: '', sekme: 'liste' };
const BIRIM = { TL: 'TRY', EUR: 'EUR', USD: 'USD' };

export async function gorEnvanter(id, q) {
  const gecerli = bekci();
  baslik('Envanter', { geri: false, alt: null });
  await Promise.all([yonetici() ? yukle() : null, D.sayfalar.length ? null : sayfalarYukle()]);
  await kalemleriYukle();
  if (!gecerli()) return;
  const aktif = D.sayfalar.filter((s) => s.aktif), arsiv = D.sayfalar.filter((s) => !s.aktif), say = (s) => V.kalemler.filter((k) => k.sayfa_id === s.id).length;
  const sayfa = D.sayfalar.find((s) => s.id === Number(id)) || D.sayfalar.find((s) => s.id === S.liste) || aktif.find((s) => s.tur === 'tekne') || D.sayfalar[0];
  if (!sayfa) { icerik.innerHTML = '<div class="bos">Malzeme listesi yok.</div>'; return; }
  if (S.liste !== sayfa.id) Object.assign(S, { liste: sayfa.id, grup: '', sekme: 'liste' });
  if (q) Object.assign(S, { ara: new URLSearchParams(q).get('ara') || '', grup: '', sekme: 'liste' }); // programdaki aramadan gelindi
  const tekne = yonetici() ? V.siparisler.find((x) => x.sayfa_id === sayfa.id) : null, yenile = () => gorEnvanter(sayfa.id);
  let kalemler = V.kalemler.filter((k) => k.sayfa_id === sayfa.id), notlar = [], paketler = [];
  const sor = [sb.from('kalem_fiyatlari').select('kalem_id,birim_fiyat,fiyat,para_birimi')];
  if (!sayfa.aktif) sor.push(sb.from('kalemler').select('*').eq('sayfa_id', sayfa.id).order('sira').order('id'), sb.from('sayfa_notlari').select('*').eq('sayfa_id', sayfa.id).order('sira'), sb.from('paketler').select('*').eq('sayfa_id', sayfa.id).order('sira'));
  const [f, k, n, p] = await Promise.all(sor);
  if (!gecerli()) return;
  if (k) { hataVarsa(k.error); kalemler = k.data.map(kalemAyir); notlar = n.data || []; paketler = p.data || []; }
  const fiyat = new Map((f.data || []).map((x) => [x.kalem_id, x])), son = yonetici() ? sonFiyatlar() : new Map(), once = tekne ? istenenler(tekne.id) : new Map();
  const grupAd = new Map(D.gruplar.map((g) => [g.id, g.ad])), gruplar = [...new Set(kalemler.map((x) => x.grup_id))].sort((a, b) => D.gruplar.findIndex((g) => g.id === a) - D.gruplar.findIndex((g) => g.id === b));
  const durum = (x) => once.get(kalemAnahtar(x)) || '', fiyatYaz = (x) => { const y = fiyat.get(x.id); return son.has(kalemAnahtar(x)) ? dv(son.get(kalemAnahtar(x))) : y?.birim_fiyat != null ? dv(y.birim_fiyat, BIRIM[y.para_birimi] || y.para_birimi) : y?.fiyat != null ? `${dv(y.fiyat, BIRIM[y.para_birimi] || y.para_birimi)} toplam` : ''; };
  const SUZ = [['d:yok', 'Henüz istenmeyenler', (x) => tekne && !durum(x)], ['d:istendi', 'İstenenler', (x) => durum(x) === 'istendi'], ['d:geldi', 'Gelenler', (x) => durum(x) === 'geldi'], ['e:yedek', 'Yedek ve opsiyonel', (x) => x.liste], ['e:miktar', 'Miktarı yazılmamış', (x) => x.adet == null], ['e:ted', 'Tedarikçisi yazılmamış', (x) => !x.tedarikci], ['e:not', 'Notu olanlar', (x) => x.not], ['e:fiyat', 'Fiyatı bilinenler', (x) => fiyatYaz(x)]];
  const tedler = [...new Map(kalemler.filter((x) => x.tedarikci).map((x) => [tedAnahtar(x.tedarikci), tedAd(x.tedarikci)]))].sort((a, b) => a[1].localeCompare(b[1], 'tr'));
  const suzer = (x) => { const g = S.grup, d = g.slice(2); return !g || (g[0] === 'g' ? String(x.grup_id) === d : g[0] === 't' ? x.tedarikci && tedAnahtar(x.tedarikci) === d : SUZ.find(([a]) => a === g)?.[2](x)); };
  if (S.grup && !kalemler.some(suzer)) S.grup = '';
  const sec = (deger, ad, adet) => (adet ? `<option value="${esc(deger)}" ${S.grup === deger ? 'selected' : ''}>${esc(ad)} (${adet})</option>` : '');
  baslik('Envanter', { geri: false, alt: '', eylem: yetkili() ? `${excelDugme('e-excel')}<button type="button" class="btn ikincil" id="e-liste">${ikon('ayar', 16)}Listeler</button><button type="button" class="btn" id="e-ekle">${ikon('arti', 17)}Ürün ekle</button>` : '' });

  const sekme = notlar.length || paketler.length ? `<div class="sekmeler">${[['liste', 'Ürünler'], ['notlar', `Notlar (${notlar.length})`], ['paketler', `Paketler (${paketler.length})`]].map(([a, ad]) => `<button type="button" data-sekme="${a}" aria-pressed="${S.sekme === a}">${ad}</button>`).join('')}</div>` : '';
  const secenek = (s) => `<option value="${s.id}" ${s.id === sayfa.id ? 'selected' : ''}>${esc(s.ad)}${s.aktif ? ` (${say(s)})` : ''}</option>`;
  icerik.innerHTML = `<div class="alim-ust"><select id="e-sec" aria-label="Malzeme listesi"><optgroup label="Tekneler">${aktif.filter((s) => s.tur === 'tekne').map(secenek).join('')}</optgroup><optgroup label="Ortak listeler">${aktif.filter((s) => s.tur !== 'tekne').map(secenek).join('')}</optgroup>${arsiv.length ? `<optgroup label="Arşiv">${arsiv.map(secenek).join('')}</optgroup>` : ''}</select>
      <select id="e-grup" aria-label="Göster"><option value="">Bütün ürünler (${kalemler.length})</option><optgroup label="Durum">${SUZ.map(([a, ad, g]) => sec(a, ad, kalemler.filter(g).length)).join('')}</optgroup><optgroup label="Ürün grubu">${gruplar.map((g) => sec('g:' + g, grupAd.get(g) || 'Diğer', kalemler.filter((x) => x.grup_id === g).length)).join('')}</optgroup><optgroup label="Tedarikçi">${tedler.map(([a, ad]) => sec('t:' + a, ad, kalemler.filter((x) => x.tedarikci && tedAnahtar(x.tedarikci) === a).length)).join('')}</optgroup></select>
      <input id="e-ara" type="search" autocomplete="off" placeholder="Kalem ya da tedarikçi ara" aria-label="Kalem ya da tedarikçi ara" value="${esc(S.ara)}"></div>${sekme}
    ${!sayfa.aktif ? '<div class="ipucu" style="margin-bottom:8px">Bu, arşivdeki eski liste. Yeni alımlarda kullanılmaz.</div>' : taslakListe(sayfa) ? '<div class="ipucu" style="margin-bottom:8px">Excel\'deki taslak kalemler, olduğu gibi. Kesinleşenleri teknelerin listesine eklersin.</div>' : ''}<div id="e-govde"></div>`;

  const alt = (x) => [x.olcu, x.marka, x.yer].filter(Boolean).map(esc).concat(x.tedarikci ? `<u>${esc(tedAd(x.tedarikci))}</u>` : []).join(' · ');
  const rozetler = (x) => `${durum(x) ? `<span class="rozet ${durum(x) === 'geldi' ? 'tamam' : 'bilgi'}">${durum(x)}</span>` : ''}${x.liste ? ` <span class="rozet">${x.liste}</span>` : ''}`;
  const uyan = () => { const kel = sade(S.ara).split(' ').filter(Boolean); return kalemler.filter((x) => suzer(x) && kel.every((w) => (x._ara = x._ara || sade(`${x.urun} ${x.tur} ${x.marka} ${x.olcu} ${x.yer} ${tedAd(x.tedarikci)} ${x.kod || ''} ${x.tedarikci_kodu} ${x.not} ${grupAd.get(x.grup_id)}`)).includes(w))); };
  const ciz = () => {
    if (S.sekme === 'notlar') { $('#e-govde').innerHTML = `<div class="kutu"><table class="t"><thead><tr><th>Kalem</th><th>Detay</th><th>Durum notu</th></tr></thead><tbody>${notlar.map((x) => `<tr data-ac data-not="${x.id}"><th scope="row">${esc(x.kalem)}</th><td>${esc(x.detay)}</td><td>${esc(x.durum_notu)}</td></tr>`).join('')}</tbody></table></div><div class="dugmeler"><button type="button" class="btn ikincil" id="not-ekle">Not ekle</button></div>`; $('#not-ekle').onclick = () => notDuzenle(null, sayfa.id, yenile); $$('[data-not]').forEach((el) => (el.onclick = () => notDuzenle(notlar.find((x) => x.id === Number(el.dataset.not)), sayfa.id, yenile))); return; }
    if (S.sekme === 'paketler') { $('#e-govde').innerHTML = paketHtml(paketler); paketBagla(paketler, sayfa.id, yenile); return; }
    const l = uyan(), g = gruplar.filter((x) => l.some((y) => y.grup_id === x)), eksik = [['e:miktar', 'miktarı yazılmamış'], ['e:ted', 'tedarikçisi yazılmamış']].map(([a, ad]) => { const c = l.filter(SUZ.find(([b]) => b === a)[2]).length; return c ? `<button type="button" class="metin-btn ic" style="font-weight:400;font-size:12px" data-suz="${a}">${c} ${ad}</button>` : ''; }).filter(Boolean);
    $('#e-govde').innerHTML = `<div class="soluk" style="margin:0 0 6px;min-height:20px">${l.length} ürün, ${g.length} grup${eksik.length ? ' · ' + eksik.join(' · ') : ''}</div>
      ${!l.length ? `<div class="kutu dolgu soluk">${kalemler.length ? 'Bulunamadı.' : 'Bu liste boş. "Ürün ekle" ile yazabilir ya da "Listeler"den başka bir listeyi kopyalayabilirsin.'}</div>` : `
      <div class="kutu yalniz-genis"><table class="t"><thead><tr><th scope="col">Ürün</th><th scope="col">Tür</th><th scope="col">Marka</th><th scope="col">Ölçü</th><th scope="col">Yer</th><th scope="col">Tedarikçi</th><th scope="col" class="n">Miktar</th><th scope="col" class="n">Son fiyat</th><th scope="col">Durum</th></tr></thead><tbody>
        ${g.map((x) => { const y = l.filter((z) => z.grup_id === x); return `<tr class="bant"><td colspan="9">${esc(grupAd.get(x) || 'Diğer')} <span class="soluk">${y.length}</span></td></tr>${y.map((z) => `<tr data-kalem="${z.id}"><th scope="row">${esc(z.urun)}${z.not ? `<div class="soluk">${esc(z.not)}</div>` : ''}</th><td>${esc(z.tur)}</td><td>${esc(z.marka)}</td><td>${esc(z.olcu)}</td><td>${esc(z.yer)}</td><td>${z.tedarikci ? esc(tedAd(z.tedarikci)) : ''}</td><td class="n">${z.adet == null ? '<span class="soluk">Yazılmadı</span>' : `${adetFmt(z.adet)} ${esc(z.birim)}`}</td><td class="n">${fiyatYaz(z)}</td><td>${rozetler(z)}</td></tr>`).join('')}`; }).join('')}</tbody></table></div>
      <div class="alim-liste dar-liste">${g.map((x) => { const y = l.filter((z) => z.grup_id === x); return `<h3>${esc(grupAd.get(x) || 'Diğer')}<span>${y.length}</span></h3>${y.map((z) => `<div class="secim" data-kalem="${z.id}" role="button" tabindex="0"><span class="esnek"><b>${esc(z.urun)}</b>${alt(z) ? `<span class="soluk">${alt(z)}</span>` : ''}${z.not ? `<span class="soluk">${esc(z.not)}</span>` : ''}</span>${rozetler(z)}<span class="mik">${z.adet == null ? '–' : `${adetFmt(z.adet)} ${esc(z.birim)}`}</span></div>`).join('')}`; }).join('')}</div>`}`;
    $$('[data-suz]').forEach((b) => (b.onclick = () => { S.grup = b.dataset.suz; $('#e-grup').value = S.grup; ciz(); }));
    $$('[data-kalem]').forEach((el) => (el.onclick = () => {
      const x = kalemler.find((y) => y.id === Number(el.dataset.kalem));
      if (yetkili()) kalemDuzenle(x, fiyat.get(x.id), sayfa, yenile);
      else if (sayfa.tur !== 'sablon') location.hash = `#/talep-ac?sayfa=${sayfa.id}&kalem=${x.id}`;
    }));
  };
  ciz();
  $('#e-sec').onchange = (e) => { S.ara = ''; location.hash = `#/envanter/${e.target.value}`; };
  $('#e-grup').onchange = (e) => { S.grup = e.target.value; ciz(); };
  $('#e-ara').oninput = (e) => { S.ara = e.target.value; ciz(); };
  $$('[data-sekme]').forEach((b) => (b.onclick = () => { S.sekme = b.dataset.sekme; $$('[data-sekme]').forEach((x) => x.setAttribute('aria-pressed', x === b)); ciz(); }));
  $('#e-ekle')?.addEventListener('click', () => kalemDuzenle(null, null, sayfa, yenile));
  $('#e-liste')?.addEventListener('click', () => listePenceresi(sayfa, yenile));
  $('#e-excel')?.addEventListener('click', () => listeIndir(`Envanter_${sayfa.ad}`, ['Kod', 'Liste türü', 'Ürün grubu', 'Ürün türü', 'Ürün', 'Marka', 'Ölçü', 'Bölüm / kullanım yeri', 'Miktar', 'Birim', 'Tedarikçi', 'Tedarikçi kodu', 'Birim fiyat', 'Para', 'Son alım €', 'Durum', 'Not'], uyan().map((x) => { const y = fiyat.get(x.id); return [x.kod, x.liste || 'Standart', grupAd.get(x.grup_id), x.tur, x.urun, x.marka, x.olcu, x.yer, x.adet == null ? null : Number(x.adet), x.birim, x.tedarikci ? tedAd(x.tedarikci) : '', x.tedarikci_kodu, y?.birim_fiyat ?? null, y?.birim_fiyat != null ? y.para_birimi : '', son.get(kalemAnahtar(x)) ?? null, durum(x), x.not]; })));
}

// Liste seçenekleri: yeni liste, ad, arşiv, silme
function listePenceresi(sayfa, yenile) {
  modal(`<h2>Malzeme listeleri</h2><div class="liste" style="margin-top:8px"><button type="button" class="kalem" data-is="yeni"><span class="esnek"><span class="ad">Yeni liste</span><span class="soluk" style="display:block">Var olan bir listeyi kopyalayarak</span></span></button>
      <button type="button" class="kalem" data-is="duz"><span class="esnek"><span class="ad">${esc(sayfa.ad)}: adı, sırası, arşiv</span></span></button></div><div class="dugmeler"><button type="button" class="btn ikincil" data-kapat>Kapat</button></div>`, (m, kapat) => {
    $('[data-is=yeni]', m).onclick = () => { kapat(); yeniListe(); };
    $('[data-is=duz]', m).onclick = () => {
      kapat();
      const tekne = V.siparisler.find((x) => x.sayfa_id === sayfa.id);
      formModal('Listeyi düzenle', [{ k: 'ad', l: 'Listenin adı', zorunlu: true }, { k: 'sira', l: 'Sıra', t: 'sayi', yan: true }, { k: 'aktif', l: 'Kullanımda', t: 'secim', s: [['1', 'Evet'], ['', 'Hayır, arşive koy']] }], { ...sayfa, aktif: sayfa.aktif ? '1' : '' }, async (y) => {
        hataVarsa((await sb.from('sayfalar').update({ ad: y.ad, sira: y.sira || 0, aktif: !!y.aktif }).eq('id', sayfa.id)).error);
        await sayfalarYukle(); V.kalemler = null; bildir('Kaydedildi'); yenile();
      }, tekne ? null : async () => {
        const { error } = await sb.from('sayfalar').delete().eq('id', sayfa.id);
        if (error) { bildir('Silinemedi: bu listede usta talepleri var. Bunun yerine arşive koy.', true); throw new Error('bağlı'); }
        await sayfalarYukle(); V.kalemler = null; S.liste = null; bildir('Liste silindi'); location.hash = '#/envanter';
      }, { silSor: `"${sayfa.ad}" ve içindeki bütün ürünler silinsin mi? Bu, geri alınamaz.`, alt: tekne ? `<p class="soluk" style="margin:0">${esc(tekne.ad)} siparişinin listesi; sipariş durdukça silinmez.</p>` : '' });
    };
  });
}

export function yeniListe() {
  const kaynaklar = D.sayfalar.filter((s) => s.tur !== 'genel');
  modal(`<h2>Yeni malzeme listesi</h2>
    <label for="yt-ad">Listenin adı</label><input id="yt-ad">
    <label>Kopyalanacak liste</label>
    <select id="yt-kaynak">${kaynaklar.map((s) => `<option value="${s.id}" ${s.tur === 'sablon' && !taslakListe(s) ? 'selected' : ''}>${esc(s.ad)}</option>`).join('')}</select>
    <p class="soluk">Kalemler, adetler, tedarikçiler, fiyatlar ve paketler kopyalanır; durumlar boş başlar.</p>
    <div class="dugmeler"><button class="btn" id="yt-tamam">Oluştur</button><button class="btn ikincil" data-kapat>Vazgeç</button></div>`,
  (m, kapat) => {
    $('#yt-tamam', m).onclick = async () => {
      const ad = $('#yt-ad', m).value.trim();
      if (!ad) return bildir('Listenin adını yaz', true);
      const { data, error } = await sb.rpc('tekne_olustur', { p_ad: ad, p_kaynak: Number($('#yt-kaynak', m).value) });
      hataVarsa(error);
      await notlariKopyala(Number($('#yt-kaynak', m).value), data);
      kapat();
      await sayfalarYukle();
      bildir('Liste oluşturuldu');
      V.kalemler = null;
      location.hash = `#/envanter/${data}`;
    };
  });
}

// ------------------------------------------------------------------ ürün
// Aynı ürün (aynı kod) öteki teknelerin listesinde de varsa, yalnız değiştirilen alanlar istenirse onlara da yazılır
function kalemDuzenle(x, f, sayfa, sonra) {
  const yeni = !x, eski = x || { urun: '', adet: 1, birim: 'adet', tedarikci: '', tedarikci_kodu: '', not: '', grup_id: S.grup[0] === 'g' ? Number(S.grup.slice(2)) : D.gruplar[0]?.id, tur: '', marka: '', olcu: '', yer: '', liste: '' };
  const es = yeni || !x.kod ? [] : V.kalemler.filter((k) => k.kod === x.kod && k.id !== x.id && k.urun === x.urun), gecmis = yeni ? [] : fiyatGecmisi(kalemAnahtar(x)), ucuz = Math.min(...gecmis.map((g) => g.birimE));
  const ALAN = ['urun', 'tur', 'marka', 'olcu', 'yer', 'liste', 'adet', 'birim', 'tedarikci', 'tedarikci_kodu', 'not', 'grup_id'];
  const satir = (y) => ({ urun: y.urun, aciklama: kalemYaz(y), adet: y.adet, birim: y.birim, tedarikci: y.tedarikci, tedarikci_kodu: y.tedarikci_kodu, durum: y.not, grup_id: y.grup_id });
  formModal(yeni ? 'Yeni ürün' : eski.urun, [
    { k: 'urun', l: 'Ürün', zorunlu: true }, { k: 'grup_id', l: 'Ürün grubu', t: 'secim', sayi: true, s: D.gruplar.map((g) => [g.id, g.ad]), yan: true }, { k: 'tur', l: 'Ürün türü' },
    { k: 'adet', l: 'Miktar', t: 'sayi', yan: true }, { k: 'birim', l: 'Birim' }, { k: 'marka', l: 'Marka', yan: true }, { k: 'olcu', l: 'Ölçü, model' },
    { k: 'yer', l: 'Bölüm, kullanım yeri', yan: true }, { k: 'liste', l: 'Liste türü', t: 'secim', s: [['', 'Standart'], ['Yedek', 'Yedek'], ['Opsiyonel', 'Opsiyonel']] },
    { k: 'tedarikci', l: 'Tedarikçi', t: 'ted', yan: true, bos: 'Yazılmadı' }, { k: 'tedarikci_kodu', l: 'Tedarikçi kodu' },
    { k: 'fiyat', l: 'Liste fiyatı (birim)', t: 'sayi', yan: true }, { k: 'para', l: 'Para birimi', t: 'secim', s: [['EUR', '€'], ['TL', 'TL'], ['USD', '$']] },
    { k: 'not', l: 'Not', t: 'uzun' }, ...(es.length ? [{ k: 'hepsi', l: `Aynı ürün ${es.length} listede daha var; değiştirdiğim bilgi onlara da yazılsın`, t: 'onay' }] : []),
  ], { ...eski, fiyat: f?.birim_fiyat ?? null, para: f?.para_birimi || 'EUR' }, async (y) => {
    const v = { ...eski, ...y, tedarikci: y.tedarikci ? tedAd(y.tedarikci) : '' }, kayit = satir(v);
    let kid = x?.id;
    if (yeni) { const r = await sb.from('kalemler').insert({ ...kayit, sayfa_id: sayfa.id, sira: 100000 }).select('id').single(); hataVarsa(r.error); kid = r.data.id; }
    else hataVarsa((await sb.from('kalemler').update(kayit).eq('id', kid)).error);
    if (y.fiyat !== (f?.birim_fiyat ?? null) || (f && y.para !== f.para_birimi)) hataVarsa((await sb.from('kalem_fiyatlari').upsert({ kalem_id: kid, birim_fiyat: y.fiyat, fiyat: y.fiyat == null ? null : (y.adet || 0) * y.fiyat, para_birimi: y.para })).error);
    if (y.hepsi) {
      const degisen = Object.fromEntries(ALAN.filter((k) => String(v[k] ?? '') !== String(eski[k] ?? '')).map((k) => [k, v[k]]));
      if (Object.keys(degisen).length) (await Promise.all(es.map((e) => sb.from('kalemler').update(satir({ ...e, ...degisen })).eq('id', e.id)))).forEach((r) => hataVarsa(r.error));
    }
    bildir(y.hepsi ? `${es.length + 1} listede değişti` : 'Kaydedildi'); sonra();
  }, yeni ? null : async () => { hataVarsa((await sb.from('kalemler').delete().eq('id', x.id)).error); bildir('Silindi'); sonra(); }, {
    alt: `<p class="soluk" style="margin:0">${esc([sayfa.ad, x?.kod].filter(Boolean).join(', '))}</p>${gecmis.length ? `<div class="kutu" style="margin-top:8px"><table class="t"><thead><tr><th scope="col">Alındığı yer</th><th scope="col">Tarih</th><th scope="col" class="n">Birim fiyat</th></tr></thead><tbody>${gecmis.map((g) => `<tr><th scope="row">${esc(g.ted)}</th><td>${gunAy(g.tarih)}${g.a.tekne ? `<div class="soluk">${esc(sipAd(g.a.tekne))}</div>` : ''}</td><td class="n">${dv(g.birim, g.doviz)}${g.birimE === ucuz && gecmis.length > 1 ? ' <span class="rozet tamam">en ucuz</span>' : ''}</td></tr>`).join('')}</tbody></table></div>` : ''}`,
  });
}

function notDuzenle(x, sayfaId, sonra) {
  const yeni = !x;
  x = x || { kalem: '', detay: '', durum_notu: '' };
  modal(`<h2>${yeni ? 'Yeni not' : 'Not'}</h2>
    <label>Kalem</label><input id="n-kalem" value="${esc(x.kalem)}">
    <label>Detay</label><input id="n-detay" value="${esc(x.detay)}">
    <label>Durum notu</label><input id="n-durum" value="${esc(x.durum_notu)}">
    <div class="dugmeler"><button class="btn" id="n-kaydet">Kaydet</button>
    ${yeni ? '' : '<button class="btn tehlike" id="n-sil">Sil</button>'}<button class="btn ikincil" data-kapat>Vazgeç</button></div>`,
  (m, kapat) => {
    $('#n-kaydet', m).onclick = async () => {
      const k = { sayfa_id: sayfaId, kalem: $('#n-kalem', m).value.trim(), detay: $('#n-detay', m).value.trim(), durum_notu: $('#n-durum', m).value.trim() };
      if (!k.kalem) return bildir('Kalem adı gerekli', true);
      hataVarsa((yeni ? await sb.from('sayfa_notlari').insert({ ...k, sira: 10000 }) : await sb.from('sayfa_notlari').update(k).eq('id', x.id)).error);
      kapat(); sonra();
    };
    $('#n-sil', m)?.addEventListener('click', async () => { hataVarsa((await sb.from('sayfa_notlari').delete().eq('id', x.id)).error); kapat(); sonra(); });
  });
}

// Paketler (arşiv listelerinde ve satın alma rolünde ortak)
export function paketHtml(paketler) {
  const temel = paketler.filter((p) => !p.opsiyonel);
  const ops = paketler.filter((p) => p.opsiyonel);
  const toplam = temel.reduce((t, p) => t + (Number(p.fiyat) || 0), 0) + ops.filter((p) => p.secili).reduce((t, p) => t + (Number(p.fiyat) || 0), 0);
  const satir = (p) => `<tr>
      <td>${p.opsiyonel ? `<input type="checkbox" data-paket-sec="${p.id}" ${p.secili ? 'checked' : ''}> ` : ''}<span data-paket="${p.id}" style="cursor:pointer">${esc(p.ad)}</span></td>
      <td class="sayi">${p.fiyat != null ? para(p.fiyat, p.para_birimi) : esc(p.fiyat_metin || '–')}</td></tr>`;
  return `<div class="kart"><h3>Paket</h3><table>${temel.map(satir).join('')}</table></div>
    <div class="kart"><h3>İlave opsiyonel ürünler</h3><p class="soluk">İşaretlenenler toplama eklenir.</p><table>${ops.map(satir).join('')}</table></div>
    <div class="kart satir"><b class="esnek">Toplam</b><b>${para(toplam, 'EUR')}</b></div>
    <button class="btn ikincil tam" data-paket-ekle>+ Paket / opsiyon ekle</button>`;
}
export function paketBagla(paketler, sayfaId, sonra) {
  $$('[data-paket-sec]').forEach((c) => (c.onchange = async () => {
    hataVarsa((await sb.from('paketler').update({ secili: c.checked }).eq('id', Number(c.dataset.paketSec))).error);
    sonra();
  }));
  const duzenle = (p) => {
    const yeni = !p;
    p = p || { ad: '', fiyat: null, para_birimi: 'EUR', opsiyonel: true };
    modal(`<h2>${yeni ? 'Yeni paket / opsiyon' : esc(p.ad)}</h2>
      <label>Ad</label><input id="p-ad" value="${esc(p.ad)}">
      <div class="satir"><div class="esnek"><label>Fiyat</label><input id="p-fiyat" inputmode="decimal" value="${p.fiyat != null ? esc(String(p.fiyat).replace('.', ',')) : ''}"></div>
      <div class="esnek"><label>Para birimi</label><input id="p-pb" value="${esc(p.para_birimi)}"></div></div>
      <label class="satir"><input type="checkbox" id="p-ops" ${p.opsiyonel ? 'checked' : ''}> Opsiyonel</label>
      <div class="dugmeler"><button class="btn" id="p-kaydet">Kaydet</button>${yeni ? '' : '<button class="btn tehlike" id="p-sil">Sil</button>'}
      <button class="btn ikincil" data-kapat>Vazgeç</button></div>`,
    (m, kapat) => {
      $('#p-kaydet', m).onclick = async () => {
        const fv = sayiOku($('#p-fiyat', m).value);
        const k = { sayfa_id: sayfaId, ad: $('#p-ad', m).value.trim(), fiyat: fv, fiyat_metin: fv == null ? '' : $('#p-fiyat', m).value.trim(),
          para_birimi: $('#p-pb', m).value.trim() || 'EUR', opsiyonel: $('#p-ops', m).checked };
        if (!k.ad) return bildir('Ad gerekli', true);
        hataVarsa((yeni ? await sb.from('paketler').insert({ ...k, sira: 1000 }) : await sb.from('paketler').update(k).eq('id', p.id)).error);
        kapat(); sonra();
      };
      $('#p-sil', m)?.addEventListener('click', async () => { hataVarsa((await sb.from('paketler').delete().eq('id', p.id)).error); kapat(); sonra(); });
    });
  };
  $$('[data-paket]').forEach((el) => (el.onclick = () => duzenle(paketler.find((x) => x.id === Number(el.dataset.paket)))));
  $('[data-paket-ekle]')?.addEventListener('click', () => duzenle(null));
}
