// Barbossa ERP - tedarikçiler: seçme penceresi, liste, tedarikçi sayfası
import { sb, D, $, $$, icerik, esc, ikon, baslik, bekci, bildir, hataVarsa, modal, sade, benzer, adetFmt, excelDugme, genisYazi } from './ortak.js';
import { V, PIYASA, yukle, kalemleriYukle, tedAnahtar, tedAd, tedarikciListesi, tedarikcileriKur, kayitYaz, kayitSil, tedarikciBorclari, paraKumesi, parcaYaz, fiyatGecmisi, kendiTutari, kalemAnahtar, taslakListe, ekOdemesi, tahsilatIadesi, gunAy, dv, topla, sipAd } from './veri.js';
import { formModal, hareketSatir, baglaSatirlar } from './formlar.js';
import { listeIndir } from './yedek.js';

// ------------------------------------------------------------------ seçme penceresi (bütün ekranlarda ortak)
// Piyasa sabit; altında kayıtlı adlar; yazılan ad yoksa en altta "Yeni tedarikçi ekle". kod: ürünün listedeki kodu, verilirse alındığı yerlerin fiyatı görünür.
// bos: alan boş kalınca ne denir (Atölye, Yazılmadı). Verilirse ilk seçenek odur ve "Piyasa" adıyla yazılır; verilmezse Piyasa boş demektir.
export function tedarikciSec({ baslikMetni = 'Tedarikçi seç', secili = null, kod = '', once = [], ilk = '', bos = '' } = {}, sec) {
  const fiyat = new Map();
  for (const f of kod ? fiyatGecmisi(kod) : []) if (!fiyat.has(f.k)) fiyat.set(f.k, f);
  const onceK = new Set(once.map(tedAnahtar)), sirala = (x) => (fiyat.has(x.k) ? 0 : onceK.has(x.k) ? 1 : 2);
  const hepsi = [...(bos ? [{ k: '', ad: bos }] : []), { k: 'piyasa', ad: PIYASA }, ...tedarikciListesi().sort((a, b) => sirala(a) - sirala(b))];
  const seciliK = secili == null ? null : bos && !secili ? '' : tedAnahtar(secili), ucuz = Math.min(...[...fiyat.values()].map((f) => f.birimE));
  modal(`<h2>${esc(baslikMetni)}</h2><input type="search" id="ts-ara" placeholder="Ara ya da yeni ad yaz" aria-label="Tedarikçi ara ya da yeni ad yaz" autocomplete="off" value="${esc(ilk)}" style="margin-top:8px">
    <div class="secenekler" id="ts-liste"></div><div class="dugmeler"><button type="button" class="btn ikincil" data-kapat>Vazgeç</button></div>`, (m, kapat) => {
    const al = (ad) => { kapat(); sec(tedAnahtar(ad) !== 'piyasa' ? ad : bos && ad ? PIYASA : ''); };
    const satir = (x) => { const f = fiyat.get(x.k); return `<button type="button" class="kalem" data-ts="${esc(x.k)}"><span class="esnek ad">${esc(x.ad)}${x.k === 'piyasa' ? ' <span class="soluk">belli bir firma değil</span>' : ''}</span>${f ? `<span class="n soluk">${dv(f.birim, f.doviz)}${f.birimE === ucuz && fiyat.size > 1 ? ', en ucuz' : ''} · ${gunAy(f.tarih)}</span>` : ''}${x.k === seciliK ? ikon('tamam', 16) : ''}</button>`; };
    const ciz = () => {
      const yazi = $('#ts-ara', m).value.trim(), q = sade(yazi), var_ = hepsi.some((x) => x.k === tedAnahtar(yazi)) && q;
      const uyan = hepsi.filter((x) => !q || sade(x.ad).includes(q)), yakin = q && !var_ ? hepsi.filter((x) => !uyan.includes(x) && benzer(x.ad, yazi)) : [];
      $('#ts-liste', m).innerHTML = `${uyan.map(satir).join('')}${yakin.length ? `<div class="kalem soluk" style="cursor:default;min-height:30px">Bu zaten var, o mu?</div>${yakin.map(satir).join('')}` : ''}
        ${q && !var_ ? `<button type="button" class="kalem" data-yeni style="color:var(--ana)">${ikon('arti', 18)}<span class="esnek ad">Yeni tedarikçi ekle: ${esc(yazi)}</span></button>` : ''}`;
      $$('[data-ts]', m).forEach((b) => (b.onclick = () => al(b.dataset.ts ? hepsi.find((x) => x.k === b.dataset.ts).ad : '')));
      $('[data-yeni]', m)?.addEventListener('click', async (e) => {
        const b = benzerAd(yazi);
        if (b && !confirm(`"${b}" zaten kayıtlı. Yine de "${yazi}" ayrı bir tedarikçi olarak eklensin mi?`)) return;
        e.currentTarget.disabled = true;
        await kayitYaz('tedarikci:', { ad: yazi });
        bildir(`${yazi} tedarikçi listesine eklendi`); al(yazi);
      });
    };
    $('#ts-ara', m).oninput = ciz;
    $('#ts-ara', m).onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); $('#ts-liste button', m)?.click(); } };
    ciz();
    if (matchMedia('(pointer: fine)').matches) $('#ts-ara', m).focus();
  });
}
const benzerAd = (ad, haric) => tedarikciListesi().find((x) => x.k !== haric && x.k !== tedAnahtar(ad) && benzer(x.ad, ad))?.ad;

// ------------------------------------------------------------------ tedarikçi kartı
export const telRakam = (t) => { const s = String(t || '').replace(/\D/g, '').replace(/^00/, ''); return s.startsWith('0') ? '9' + s : s.length === 10 && s[0] === '5' ? '90' + s : s; };
export const iletisimDugmeleri = (x) => `${x?.tel ? `<a class="btn ikincil" href="tel:+${telRakam(x.tel)}">${ikon('tel', 17)}Ara</a><a class="btn ikincil" href="https://wa.me/${telRakam(x.tel)}" target="_blank" rel="noopener">${ikon('mesaj', 17)}WhatsApp</a>` : ''}${x?.eposta ? `<a class="btn ikincil" href="mailto:${esc(x.eposta.replace(/[\s<>"?&]/g, ''))}">${ikon('posta', 17)}E-posta</a>` : ''}`;

export function tedarikciFormu(t, sonra) {
  const yeni = !t?.k, r = t?.kayit || {};
  formModal(yeni ? 'Yeni tedarikçi' : 'Tedarikçiyi düzenle', [
    { k: 'ad', l: 'Adı', zorunlu: true }, { k: 'tel', l: 'Telefon', yan: true }, { k: 'yetkili', l: 'Yetkili kişi' }, { k: 'eposta', l: 'E-posta', yan: true }, { k: 'iban', l: 'IBAN' },
    { k: 'urunler', l: 'Ne alıyoruz' }, { k: 'adres', l: 'Adres', ek: true }, { k: 'not', l: 'Not', t: 'uzun', ek: true },
  ], { ...r, ad: t?.ad || '' }, async (y) => {
    const k = tedAnahtar(y.ad);
    if (k === 'piyasa') { bildir('"Piyasa" listede sabit duruyor; başka bir ad yaz', true); throw new Error('ad'); }
    if (V.ted.has(k) && k !== t?.k) { bildir(`${tedAd(y.ad)} zaten kayıtlı`, true); throw new Error('ad'); }
    const b = benzerAd(y.ad, t?.k);
    if (b && (yeni || k !== t.k) && !confirm(`"${b}" zaten kayıtlı. Yine de "${y.ad}" ayrı bir tedarikçi olarak kaydedilsin mi?`)) throw new Error('vazgeçildi');
    if (!yeni && y.ad !== t.ad) await adYay(t.k, y.ad);
    await kayitYaz('tedarikci:', { ...r, ...y });
    bildir('Kaydedildi'); sonra(k);
  }, null, { alt: yeni ? '<p class="soluk" style="margin:0">Yalnız ad gerekli, gerisini sonra da yazabilirsin.</p>' : '' });
}
// Ad değişince ya da iki kart birleşince listelerde, fişlerde ve ödemelerde de aynı ad yazılır
async function adYay(eskiK, yeniAd) {
  const yazim = (l, f) => [...new Set(l.map(f).filter((x) => x && tedAnahtar(x) === eskiK && x !== yeniAd))];
  const is = [];
  for (const x of yazim(await kalemleriYukle(), (k) => k.tedarikci)) is.push(sb.from('kalemler').update({ tedarikci: yeniAd }).eq('tedarikci', x));
  for (const x of yazim(V.maliyet, (m) => m.tedarikci)) is.push(sb.from('maliyet_kalemleri').update({ tedarikci: yeniAd }).eq('tedarikci', x));
  for (const x of yazim(V.hareket.filter((h) => h.yon === 'cikis'), (h) => h.karsi_taraf)) is.push(sb.from('nakit_hareketleri').update({ karsi_taraf: yeniAd }).eq('karsi_taraf', x).eq('yon', 'cikis'));
  (await Promise.all(is)).forEach((r) => hataVarsa(r.error));
}

// Bir tedarikçinin listelerdeki ürünleri: aynı ürün üç teknede de varsa bir kez
function urunleri(k) {
  const g = new Map(), taslak = new Set(D.sayfalar.filter(taslakListe).map((s) => s.id)), sablon = new Set(D.sayfalar.filter((s) => s.tur === 'sablon').map((s) => s.id));
  const ekle = (a, x) => { if (!g.has(a)) g.set(a, x); };
  const tekne = (V.kalemler || []).filter((x) => x.tedarikci && tedAnahtar(x.tedarikci) === k);
  for (const x of [...tekne.filter((y) => !sablon.has(y.sayfa_id)), ...tekne.filter((y) => sablon.has(y.sayfa_id))]) ekle(kalemAnahtar(x), { kod: kalemAnahtar(x), urun: x.urun, alt: [x.olcu, x.marka].filter(Boolean).join(', '), nerede: taslak.has(x.sayfa_id) ? 'Envanter taslağı' : 'Envanter' });
  for (const m of V.maliyet) if (m.tedarikci && tedAnahtar(m.tedarikci) === k && m.kapsam !== 'satinalma') ekle(`${m.kapsam}:${m.urun}`, { kod: m.kapsam === 'tekne' ? 't:' + m.urun : 'b:' + m.id, urun: m.urun, alt: m.kapsam === 'uretim' ? '' : m.marka, nerede: { tekne: 'Motor ve elektrik', kabuk: 'Kabuk malzemesi', kalip: 'Kalıp', uretim: 'Üretim' }[m.kapsam] || '', fiyat: m.plan_birim != null ? [Number(m.plan_birim), m.doviz] : null });
  return [...g.values()];
}
const alimlari = (k) => V.alim.filter((a) => !a.taslak).flatMap((a) => a.hesap.filter((t) => t.k === k).map((t) => ({ a, t })));

// ------------------------------------------------------------------ liste
const S = { ara: '', goster: '' };
export async function gorTedarikciler() {
  const gecerli = bekci();
  baslik('Tedarikçiler', { geri: false, alt: genisYazi('Ad her yerde bu listeden seçilir; yanlış yazım ve çift kayıt olmaz.'), eylem: `${excelDugme('t-excel')}<button type="button" class="btn" id="t-yeni">${ikon('arti', 17)}Yeni tedarikçi</button>` });
  await yukle(); await kalemleriYukle();
  if (!gecerli()) return;
  const borc = new Map(tedarikciBorclari().map((b) => [b.k, b]));
  const l = tedarikciListesi().map((t) => {
    const al = alimlari(t.k).filter((x) => x.t.satirlar.length), b = borc.get(t.k), alinan = topla(al, (x) => topla(x.t.satirlar.filter((m) => m.hazir != null), (m) => m.gerceklesen));
    return { ...t, urun: urunleri(t.k).length, son: al[0]?.a.tarih || '', alinan, b, tel: t.kayit?.tel || '' };
  });
  $('#t-yeni').onclick = () => tedarikciFormu(null, (k) => (location.hash = `#/tedarikci/${encodeURIComponent(k)}`));
  $('#t-excel').onclick = () => listeIndir('Tedarikciler', ['Tedarikçi', 'Telefon', 'Yetkili', 'E-posta', 'IBAN', 'Listedeki ürün', 'Son alım', 'Alınan toplam €', 'Borç', 'Fazla ödenen'], l.map((t) => [t.ad, t.tel, t.kayit?.yetkili, t.kayit?.eposta, t.kayit?.iban, t.urun, t.son, t.alinan || null, t.b ? paraKumesi(t.b.borc) : '', t.b ? paraKumesi(t.b.fazla) : '']));
  const p = borc.get('piyasa'), toplamBorc = topla([...borc.values()], (b) => b.borcE);
  icerik.innerHTML = `<div class="sayilar"><div class="sayi-kutu"><div class="e">Kayıtlı ad</div><b>${l.length}</b><div class="a">Piyasa ayrıca sabit</div></div>
      <a class="sayi-kutu" href="#/satinalma/odenecek"><div class="e">Açık borç</div><b>${toplamBorc ? dv(topla([...borc.values()], (b) => b.borcE)) : '0 €'}</b><div class="a">${[...borc.values()].filter((b) => b.borcE).length} yere${p?.borcE ? ', Piyasa dahil' : ''}</div></a>
      <div class="sayi-kutu"><div class="e">Telefonu yazılmamış</div><b>${l.filter((t) => !t.tel).length}</b><div class="a">Yazılırsa tek dokunuşla aranır</div></div></div>
    <div class="alim-ust" style="grid-template-columns:2fr 1fr"><input id="t-ara" type="search" placeholder="Tedarikçi ya da ürün ara" aria-label="Tedarikçi ya da ürün ara" value="${esc(S.ara)}"><select id="t-goster" aria-label="Göster">${[['', 'Hepsi'], ['borc', 'Borcum olanlar'], ['telsiz', 'Telefonu olmayanlar'], ['alinan', 'Alım yapılanlar']].map(([k, a]) => `<option value="${k}" ${S.goster === k ? 'selected' : ''}>${a}</option>`).join('')}</select></div><div id="t-liste"></div>`;
  const aranan = new Map(l.map((t) => [t.k, sade(`${t.ad} ${t.kayit?.yetkili || ''} ${t.kayit?.urunler || ''} ${urunleri(t.k).map((u) => u.urun).join(' ')}`)]));
  const ciz = () => {
    const kel = sade(S.ara).split(' ').filter(Boolean);
    const g = l.filter((t) => kel.every((w) => aranan.get(t.k).includes(w)) && (!S.goster || (S.goster === 'borc' ? t.b?.borcE : S.goster === 'telsiz' ? !t.tel : t.son)));
    const h = (t) => `#/tedarikci/${encodeURIComponent(t.k)}`, borcHtml = (t) => (!t.b ? '' : `${paraKumesi(t.b.borc) ? `<b class="gec">${paraKumesi(t.b.borc)}</b>` : ''}${paraKumesi(t.b.fazla) ? `<div class="soluk">${paraKumesi(t.b.fazla)} fazla ödendi</div>` : ''}`);
    $('#t-liste').innerHTML = !g.length ? '<div class="bos">Bulunamadı.</div>' : `<div class="kutu yalniz-genis"><table class="t"><thead><tr><th scope="col">Tedarikçi</th><th scope="col">Telefon</th><th scope="col">Yetkili</th><th scope="col" class="n">Listedeki ürün</th><th scope="col">Son alım</th><th scope="col" class="n">Alınan</th><th scope="col" class="n">Borç</th></tr></thead><tbody>
      ${g.map((t) => `<tr data-git="${h(t)}"><th scope="row"><a href="${h(t)}" style="color:inherit;text-decoration:none">${esc(t.ad)}</a>${t.kayit?.urunler ? `<div class="soluk">${esc(t.kayit.urunler)}</div>` : ''}</th><td>${t.tel ? esc(t.tel) : '<span class="soluk">Yok</span>'}</td><td>${esc(t.kayit?.yetkili || '')}</td><td class="n">${t.urun || ''}</td><td>${t.son ? gunAy(t.son) : ''}</td><td class="n">${t.alinan ? dv(t.alinan) : ''}</td><td class="n">${borcHtml(t)}</td></tr>`).join('')}</tbody></table></div>
      <div class="liste dar-liste">${g.map((t) => `<a class="kalem" href="${h(t)}"><span class="esnek"><span class="ad">${esc(t.ad)}</span><span class="soluk" style="display:block">${esc([t.urun ? `${t.urun} ürün` : '', t.son ? `son alım ${gunAy(t.son)}` : '', t.tel || 'telefonu yok'].filter(Boolean).join(' · '))}</span></span><span class="sag">${borcHtml(t)}</span></a>`).join('')}</div>`;
    baglaSatirlar(icerik, gorTedarikciler);
  };
  $('#t-ara').oninput = (e) => { S.ara = e.target.value; ciz(); };
  $('#t-goster').onchange = (e) => { S.goster = e.target.value; ciz(); };
  ciz();
}

// ------------------------------------------------------------------ tedarikçi sayfası
export async function gorTedarikci(ham) {
  const gecerli = bekci(), k = decodeURIComponent(ham), yenile = () => gorTedarikci(ham);
  await yukle(); await kalemleriYukle();
  if (!gecerli()) return;
  const piyasa = k === 'piyasa', t = piyasa ? { k, ad: PIYASA, kayit: null } : V.ted.get(k);
  if (!t) { baslik('Tedarikçi'); icerik.innerHTML = '<div class="bos">Tedarikçi bulunamadı. <a href="#/tedarikciler">Listeye dön</a></div>'; return; }
  const r = t.kayit || {}, al = alimlari(k), malli = al.filter((x) => x.t.satirlar.length), acik = al.filter((x) => x.t.borc.length || x.t.fazla.length), urun = urunleri(k), odeme = V.hareket.filter((h) => h.yon === 'cikis' && !ekOdemesi(h) && !tahsilatIadesi(h) && h.karsi_taraf && tedAnahtar(h.karsi_taraf) === k);
  const b = tedarikciBorclari().find((x) => x.k === k), alinan = topla(al, (x) => topla(x.t.satirlar.filter((m) => m.hazir != null), (m) => m.gerceklesen));
  baslik(t.ad, { alt: esc([r.yetkili, r.tel, r.urunler].filter(Boolean).join(' · ')) || (piyasa ? 'Belli bir firmaya bağlı olmayan alımlar' : 'Telefonu yazılmadı'), eylem: piyasa ? '' : `${iletisimDugmeleri(r)}<button type="button" class="btn ikincil" id="t-birlestir">Birleştir</button><button type="button" class="btn" id="t-duz">${ikon('kalem', 17)}Düzenle</button>` });
  const satirlar = al.flatMap(({ a, t: h }) => h.satirlar.filter((m) => m.sistem !== 'fis').map((m) => ({ a, m })));
  icerik.innerHTML = `<div class="sayilar"><div class="sayi-kutu ${b?.borcE ? 'vurgu' : ''}"><div class="e">Borç</div><b>${b && paraKumesi(b.borc) ? paraKumesi(b.borc) : 'Yok'}</b>${b && paraKumesi(b.fazla) ? `<div class="a">${paraKumesi(b.fazla)} fazla ödendi</div>` : ''}</div>
      <div class="sayi-kutu"><div class="e">Alınan toplam</div><b>${dv(alinan)}</b><div class="a">${malli.length} fiş</div></div><div class="sayi-kutu"><div class="e">Son alım</div><b>${malli[0] ? gunAy(malli[0].a.tarih) : 'Yok'}</b></div><div class="sayi-kutu"><div class="e">Listelerdeki ürünü</div><b>${urun.length}</b></div></div>
    ${acik.length ? `<section class="bolum"><h2>Açık hesap</h2><div class="liste">${acik.map(({ a, t: h }) => `<a class="kalem" href="#/satinalma/${a.kod}"><span class="esnek"><span class="ad">${esc(a.tekne ? sipAd(a.tekne) : 'Genel')}</span><span class="soluk" style="display:block">${a.kod}, ${gunAy(a.tarih)}${h.vade ? ` · ödeme günü ${gunAy(h.vade)}` : ''}</span></span><span class="sag">${h.borc.length ? `<b class="gec">${parcaYaz(h.borc)}</b>` : ''}${h.fazla.length ? `<div class="soluk">${parcaYaz(h.fazla)} fazla ödendi</div>` : ''}</span></a>`).join('')}</div></section>` : ''}
    ${satirlar.length ? `<section class="bolum"><h2>Alınan ürünler</h2><div class="kutu"><table class="t"><thead><tr><th scope="col">Ürün</th><th scope="col">Fiş</th><th scope="col" class="n">Miktar</th><th scope="col" class="n">Birim fiyat</th><th scope="col" class="n">Tutar</th></tr></thead><tbody>${satirlar.map(({ a, m }) => { const [n, d] = kendiTutari(m); return `<tr data-git="#/satinalma/${a.kod}"><th scope="row">${esc(m.urun)}<div class="soluk">${esc(m.marka)}</div></th><td>${gunAy(a.tarih)}<div class="soluk">${esc(a.tekne ? sipAd(a.tekne) : 'Genel')}</div></td><td class="n">${adetFmt(m.hazir ?? m.miktar)} ${esc(m.birim)}</td><td class="n">${n && Number(m.hazir) ? dv(n / Number(m.hazir), d) : ''}</td><td class="n">${m.hazir == null ? '<span class="soluk">Bekleniyor</span>' : n ? dv(n, d) : '<span class="soluk">Toplamda</span>'}</td></tr>`; }).join('')}</tbody></table></div></section>` : ''}
    ${odeme.length ? `<section class="bolum"><h2>Ödemeler</h2><div class="liste">${odeme.map((h) => hareketSatir(h)).join('')}</div></section>` : ''}
    ${urun.length ? `<section class="bolum"><h2>Listelerdeki ürünleri</h2><div class="kutu"><table class="t"><thead><tr><th scope="col">Ürün</th><th scope="col" class="yalniz-genis">Nerede</th><th scope="col" class="n">Son fiyat</th><th scope="col">Başka yerde</th></tr></thead><tbody>${urun.map((u) => {
    const g = fiyatGecmisi(u.kod), son = g.find((f) => f.k === k), baska = g.filter((f) => f.k !== k).sort((x, y) => x.birimE - y.birimE)[0];
    return `<tr><th scope="row">${esc(u.urun)}${u.alt ? `<div class="soluk">${esc(u.alt)}</div>` : ''}</th><td class="yalniz-genis">${u.nerede}</td><td class="n">${son ? dv(son.birim, son.doviz) : u.fiyat ? `${dv(...u.fiyat)}<div class="soluk">liste</div>` : ''}</td><td>${baska ? `${esc(baska.ted)}, ${dv(baska.birim, baska.doviz)}` : ''}</td></tr>`;
  }).join('')}</tbody></table></div></section>` : ''}
    ${r.iban || r.adres || r.not ? `<section class="bolum"><h2>Bilgiler</h2><div class="kart" style="white-space:pre-line">${esc([r.iban && `IBAN: ${r.iban}`, r.adres && `Adres: ${r.adres}`, r.not].filter(Boolean).join('\n'))}</div></section>` : ''}
    ${!piyasa && !satirlar.length && !odeme.length && !urun.length && r._k ? '<div class="dugmeler"><button type="button" class="btn tehlike" id="t-sil">Tedarikçiyi sil</button></div>' : ''}`;
  baglaSatirlar(icerik, yenile);
  $('#t-duz')?.addEventListener('click', () => tedarikciFormu(t, (y) => (y === k ? yenile() : (location.hash = `#/tedarikci/${encodeURIComponent(y)}`))));
  $('#t-sil')?.addEventListener('click', async () => { if (!confirm(`${t.ad} silinsin mi?`)) return; await kayitSil(r._k); bildir('Silindi'); location.hash = '#/tedarikciler'; });
  $('#t-birlestir')?.addEventListener('click', () => tedarikciSec({ baslikMetni: `${t.ad} hangisiyle aynı?`, ilk: benzerAd(t.ad, k) || '' }, async (ad) => {
    const h = V.ted.get(tedAnahtar(ad));
    if (!h || h.k === k) return bildir('Başka bir tedarikçi seç', true);
    if (!confirm(`${t.ad} adıyla yazılmış bütün ürün, fiş ve ödemeler ${h.ad} adına geçsin mi?`)) return;
    await adYay(k, h.ad);
    if (r._k) await kayitSil(r._k);
    // Boş kalan bilgiler eski karttan tamamlanır
    const { _k, ...eski } = r;
    if (Object.keys(eski).length) await kayitYaz('tedarikci:', { ...Object.fromEntries(Object.entries(eski).filter(([, v]) => v)), ...Object.fromEntries(Object.entries(h.kayit || {}).filter(([, v]) => v)), ad: h.ad, ...(h.kayit ? { _k: h.kayit._k } : {}) });
    V.kalemler = null; tedarikcileriKur();
    bildir(`${t.ad}, ${h.ad} ile birleşti`); location.hash = `#/tedarikci/${encodeURIComponent(h.k)}`;
  }));
}
