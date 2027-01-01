// Barbossa ERP - satın alma fişi: gönderme, mal gelişi, tedarikçiye göre ödeme, ek masraf
import { sb, D, $, $$, icerik, esc, ikon, adetFmt, baslik, bekci, bildir, hataVarsa, modal, sayiOku, sayiYaz, indir } from './ortak.js';
import { V, PIYASA, MAHSUP, yukle, kalemleriYukle, kalemAnahtar, kodlar, ekKalem, bugun, gunAy, tTarih, dv, gunEUR, gunEURKayit, gunKur, kurYaz, topla, tedAd, tedAnahtar, kendiTutari, parcaYaz, paraKumesi, tedarikciHesabi, ayar, DOVIZLER, SIMGE } from './veri.js';
import { yazdir } from './cikti.js';
import { formModal, hareketSatir, baglaSatirlar } from './formlar.js';
import { tedarikciSec } from './tedarikci.js';
import { durumRozeti, tekneAdi, mik, yuv, borcYaz, fazlaYaz, taslagaEkle } from './satinalma.js';

const paraSec = (ozellik, secili, etiket) => `<select ${ozellik} aria-label="${esc(etiket)}">${DOVIZLER.map((d) => `<option value="${d}" ${d === secili ? 'selected' : ''}>${SIMGE[d]}</option>`).join('')}</select>`;
const KANAL = [['', 'Nereden?'], ['Banka', 'Banka'], ['Nakit', 'Nakit'], ['Kredi kartı', 'Kredi kartı'], ['Çek', 'Çek']];
const kayitAdi = (ad) => (tedAnahtar(ad) === 'piyasa' ? '' : tedAd(ad)); // satırda boş = Piyasa
const kumele = (l) => { const o = {}; for (const [n, d] of l) if (n) o[d] = yuv((o[d] || 0) + n); return o; };

// ------------------------------------------------------------------ fiş sayfası
export async function gorFis(kod) {
  const gecerli = bekci();
  if (!$('#altbaslik').textContent.includes(kod)) baslik('Satın alma fişi', { alt: esc(kod) });
  await yukle(); await kalemleriYukle();
  if (!gecerli()) return;
  const a = V.alim.find((x) => x.kod === kod);
  if (!a) { baslik('Satın alma fişi'); icerik.innerHTML = '<div class="bos">Fiş bulunamadı. <a href="#/satinalma/talepler">Taleplere dön</a></div>'; return; }
  if (a.taslak) { location.replace(`#/satinalma?kod=${kod}`); return; }
  const yenile = () => gorFis(kod), bekleyen = a.kalemler.filter((m) => m.hazir == null), gelen = a.kalemler.filter((m) => m.hazir != null);
  baslik(`${tekneAdi(a.tekne)} satın alma fişi`, { alt: `${durumRozeti(a)} ${a.kod}, ${gunAy(a.tarih, true)}, ${a.urunSayi} ürün`,
    eylem: `<a class="btn ikincil" href="#/satinalma?kod=${kod}">${ikon('kalem', 16)}Düzenle</a>${bekleyen.length ? `<button type="button" class="btn ${a.gonderildi || a.gelen ? 'ikincil' : ''}" id="gonder-ac">${ikon('gonder', 16)}Gönder</button><button type="button" class="btn ${a.gonderildi || a.gelen ? '' : 'ikincil'}" id="geldi-ac">${ikon('envanter', 16)}Mal geldi</button>` : ''}` });
  $('#gonder-ac')?.addEventListener('click', () => gonderPenceresi(a, yenile));
  $('#geldi-ac')?.addEventListener('click', () => gelisPenceresi(a, null, yenile));

  // Ödendiği hâlde ürünü bu fişte görünmeyen tedarikçi: ürünün tedarikçisi seçilmemiştir
  const urunsuz = a.hesap.filter((t) => t.fazla.length && !t.satirlar.length), borclu = a.hesap.some((t) => t.borc.length && !urunsuz.includes(t));
  const [mal, borc, fazla] = [paraKumesi(kumele([...a.kalemler, ...a.fisler].filter((m) => m.hazir != null).map(kendiTutari))), borcYaz(a), fazlaYaz(a)];
  icerik.innerHTML = `${yolHtml(a)}
    ${a.not ? `<div class="ipucu" style="margin-bottom:12px"><b>Satın almacıya not:</b> ${esc(a.not)}</div>` : ''}
    ${a.gelen || a.odemeler.length || a.ekler.length ? `<div class="sayilar"><div class="sayi-kutu"><div class="e">Gelen malın tutarı</div><b>${dv(a.mal)}</b><div class="a">${mal && !/^[\d.,]+ €$/.test(mal) ? mal : `${a.gelenUrun} / ${a.urunSayi} ürün geldi`}</div></div>
      <div class="sayi-kutu"><div class="e">Ödenen</div><b>${dv(a.odenen)}</b><div class="a">${a.odemeler.length ? `${a.odemeler.length} ödeme` : 'Ödeme girilmedi'}</div></div>
      <div class="sayi-kutu ${borc ? 'vurgu' : ''}"><div class="e">Borç</div><b>${borc || 'Yok'}</b><div class="a">${fazla ? `${fazla} fazla ödendi` : a.tutarsiz ? `<span class="gec">${a.tutarsiz} ürünün tutarı yok</span>` : borc && !/^[\d.,]+ €$/.test(borc) ? dv(a.kalan) : ''}</div></div>
      <div class="sayi-kutu"><div class="e">Ek masraf</div><b>${a.ek ? dv(a.ek) : '0 €'}</b><div class="a">${esc(a.ekler.map((x) => x.ad).join(', ')) || 'Benzin, nakliye, yol'}</div></div></div>` : ''}
    ${urunsuz.length && borclu ? `<div class="ipucu uyari satir" style="margin-bottom:12px;flex-wrap:wrap"><span class="esnek" style="min-width:220px">${urunsuz.map((t) => `${esc(t.ad)}: ${parcaYaz(t.fazla)} ödendi`).join(', ')}; ama bu fişte ondan alınan ürün görünmüyor. Ürünün tedarikçisini seçince hesap kapanır.</span><button type="button" class="btn ikincil kucuk" data-ata>Ürünlere tedarikçi seç</button></div>` : ''}
    <section class="bolum"><div class="bb-satir"><h2>Ürünler</h2>${a.kalemler.length > 1 ? '<button type="button" class="metin-btn" data-ata>Tedarikçi seç</button>' : ''}</div><div class="kutu"><table class="t"><thead><tr><th scope="col">Ürün</th><th scope="col" class="yalniz-genis">Tedarikçi</th><th scope="col" class="n">Miktar</th><th scope="col" class="n">Tutar</th></tr></thead><tbody>
      ${bekleyen.length && gelen.length ? `<tr class="bant"><td colspan="4">Bekleyen</td></tr>` : ''}${bekleyen.map((m) => urunSatiri(a, m)).join('')}
      ${bekleyen.length && gelen.length ? `<tr class="bant"><td colspan="4">Gelen</td></tr>` : ''}${gelen.map((m) => urunSatiri(a, m)).join('')}
      ${a.fisler.map((f) => `<tr data-ac data-fis="${f.id}"><th scope="row"><button type="button" class="satir-ac">Fiş toplamı</button><div class="soluk">${esc(f.notlar)}<span class="dar-ic"> · ${esc(tedAd(f.tedarikci))}</span></div></th><td class="yalniz-genis">${esc(tedAd(f.tedarikci))}</td><td></td><td class="n">${tutarHtml(f)}</td></tr>`).join('')}</tbody></table></div></section>
    ${a.gelen || a.odemeler.length ? `<section class="bolum"><h2>Tedarikçi hesabı</h2><div class="liste">${a.hesap.filter((t) => Object.keys(t.mal).length || t.odemeler.length).map(hesapSatiri).join('')}</div></section>` : ''}
    <div class="iki bolum"><section><div class="bb-satir"><h2>Ödemeler</h2><button type="button" class="btn kucuk ${borc ? '' : 'ikincil'}" id="ode">${ikon('arti', 15)}Ödeme gir</button></div><div class="liste">${a.odemeler.map((h) => hareketSatir(h, { teknesiz: true })).join('') || '<div class="kalem soluk" style="cursor:default">Bu fişe ödeme girilmedi.</div>'}</div></section>
      <section><div class="bb-satir"><h2>Ek masraf</h2><button type="button" class="btn ikincil kucuk" id="ek">${ikon('arti', 15)}Ek masraf</button></div><div class="liste">${a.ekler.map((x) => `<div class="kalem" ${x.h ? `data-har="${x.h.id}"` : `data-plan="${x.p.id}"`} role="button" tabindex="0"><span class="esnek"><span class="ad">${esc(x.ad)}</span><span class="soluk" style="display:block">${x.h ? `${tTarih(x.h.tarih)}, ödendi${x.h.kanal ? `, ${esc(x.h.kanal)}` : ''}` : `<span class="gec">Ödenecek</span>${x.p.vade ? ', ' + gunAy(x.p.vade) : ''}`}</span></span><span class="sag n"><b>${dv(x.tutar, x.doviz)}</b>${x.doviz !== 'EUR' ? `<div class="soluk">${dv(x.eur)}</div>` : ''}</span></div>`).join('') || '<div class="kalem soluk" style="cursor:default">Benzin, nakliye, yol gibi masraf varsa buraya yaz. Satıcıya borç sayılmaz, teknenin maliyetine girer.</div>'}</div></section></div>
    <div class="dugmeler">${V.deneme ? '' : `<button type="button" class="btn ikincil" id="kopya">${ikon('kopya', 16)}Başka tekne için de yaz</button>`}<button type="button" class="btn tehlike" id="sil">Fişi sil</button></div>`;
  baglaSatirlar(icerik, yenile);
  $$('[data-bekleyen]').forEach((tr) => (tr.onclick = () => gelisPenceresi(a, Number(tr.dataset.bekleyen), yenile)));
  $$('[data-gelen]').forEach((tr) => (tr.onclick = () => gelenDuzelt(a, a.kalemler.find((m) => m.id === Number(tr.dataset.gelen)), yenile)));
  $$('[data-fis]').forEach((tr) => (tr.onclick = () => fisDuzelt(a.fisler.find((m) => m.id === Number(tr.dataset.fis)), yenile)));
  $$('[data-ata]').forEach((b) => (b.onclick = () => tedarikciAta(a, yenile)));
  $$('[data-ode]').forEach((b) => (b.onclick = () => odemePenceresi(a, { ted: b.dataset.ode }, yenile)));
  $$('[data-vade]').forEach((el) => (el.onchange = async () => {
    const t = a.hesap.find((x) => x.k === el.dataset.vade);
    hataVarsa((await sb.from('maliyet_kalemleri').update({ odeme_gunu: el.value || null }).in('id', t.satirlar.map((m) => m.id))).error);
    bildir(el.value ? 'Ödeme günü nakit planına girdi' : 'Ödeme günü silindi'); yenile();
  }));
  $('#ode').onclick = () => odemePenceresi(a, {}, yenile);
  $('#ek').onclick = () => ekMasraf(a, yenile);
  $('#kopya')?.addEventListener('click', () => tekneyeKopyala(a));
  $('#sil').onclick = async () => {
    if (a.odemeler.length || a.ekler.length) return bildir('Bu fişe ödeme ya da ek masraf girilmiş. Önce onları sil.', true);
    if (!confirm(`${kod} silinsin mi? Değişiklik geçmişinden geri alabilirsin.`)) return;
    hataVarsa((await sb.from('maliyet_kalemleri').delete().eq('kapsam', 'satinalma').eq('kod', kod)).error);
    bildir('Fiş silindi'); location.hash = V.deneme ? `#/tekne/${V.deneme.id}` : '#/satinalma/talepler';
  };
}

// Talep, gönderildi, teslim alındı, kapandı
function yolHtml(a) {
  const n = a.kalemler.length, adim = [[true, 'Talep'], [a.gonderildi, a.gonderildi ? 'Gönderildi' : 'Gönderilmedi'], [a.gelen === n, a.gelen && a.gelen < n ? `${a.gelenUrun} / ${a.urunSayi} geldi` : 'Teslim alındı', a.gelen > 0], [a.bitti, 'Kapandı', a.gelen === n]];
  return `<ol class="yol4">${adim.map(([oldu, ad, simdi]) => `<li class="${oldu ? 'oldu' : simdi ? 'simdi' : ''}"><i>${oldu ? ikon('tamam', 13) : ''}</i>${ad}</li>`).join('')}</ol>`;
}
const tutarHtml = (m) => { const [n, d] = kendiTutari(m); return d === 'EUR' ? `<b>${dv(n)}</b>` : `<b>${dv(n, d)}</b><div class="soluk">${dv(m.gerceklesen)}</div>`; };
// Ürünün listedeki yeri: "Makine dairesi", "Yedek"
const listede = (a, m) => { const s = V.siparisler.find((x) => x.id === a.tekne), k = kodlar(m.sistem), l = (V.kalemler || []).filter((x) => x.sayfa_id === s?.sayfa_id && k.includes(kalemAnahtar(x))); return l.length > 1 ? `${l.length} hat` : l[0] ? [l[0].yer, ekKalem(l[0])].filter(Boolean).join(' · ') : ''; };
function urunSatiri(a, m) {
  const geldi = m.hazir != null, ayni = !geldi || Number(m.hazir) === Number(m.miktar);
  return `<tr data-ac ${geldi ? 'data-gelen' : 'data-bekleyen'}="${m.id}"><th scope="row"><button type="button" class="satir-ac">${esc(m.urun)}</button><div class="soluk">${[m.marka, listede(a, m)].filter(Boolean).map(esc).join(' · ')}<span class="dar-ic">${m.marka || listede(a, m) ? ' · ' : ''}${esc(tedAd(m.tedarikci))}</span></div></th>
    <td class="yalniz-genis">${esc(tedAd(m.tedarikci))}</td><td class="n">${geldi ? `${adetFmt(m.hazir)}${ayni ? '' : ` / ${adetFmt(m.miktar)}`} ${esc(m.birim)}` : esc(mik(m))}</td>
    <td class="n">${!geldi ? '<span class="rozet uyari">Bekleniyor</span>' : m.gerceklesen == null ? '<span class="gec">Tutar yok</span>' : Number(m.gerceklesen) === 0 && a.fisler.length ? '<span class="soluk">Toplamda</span>' : tutarHtml(m)}</td></tr>`;
}
function hesapSatiri(t) {
  const mal = paraKumesi(t.mal), odenen = paraKumesi(t.odenen);
  return `<div class="kalem" style="cursor:default;flex-wrap:wrap"><span class="esnek" style="min-width:150px"><span class="ad">${esc(t.ad)}</span><span class="soluk" style="display:block">${[mal && `${mal} mal`, odenen && `${odenen} ödendi`, t.bekleyen ? `${t.bekleyen} ürünü bekleniyor` : ''].filter(Boolean).join(', ')}</span></span>
    <span class="sag n">${t.borc.length ? `<b class="gec">${parcaYaz(t.borc)} borç</b>` : t.fazla.length ? '' : '<span class="rozet tamam">Ödendi</span>'}${t.fazla.length ? `<div class="${t.borc.length ? 'soluk' : ''}" style="font-weight:${t.borc.length ? 400 : 600}">${parcaYaz(t.fazla)} ${t.bekleyen ? 'peşin ödendi' : 'fazla ödendi'}</div>` : ''}</span>
    ${t.borc.length ? `<label style="margin:0;font-weight:400;font-size:12px;color:var(--soluk);display:flex;align-items:center;gap:6px">Ödeme günü<input type="date" data-vade="${esc(t.k)}" value="${esc(t.vade || '')}" style="width:138px;min-height:30px;padding:2px 7px;font-size:13px"></label><button type="button" class="btn kucuk" data-ode="${esc(t.k)}">Öde</button>` : ''}</div>`;
}

// ------------------------------------------------------------------ mal geldi
// Her ürünün gelen miktarı, tutarı, para birimi ve tedarikçisi ayrıdır; bir ürün birden çok yerden alınabilir, azı gelirse kalanı beklemede kalır.
function gelisPenceresi(a, tek, yenile) {
  const P = a.kalemler.filter((m) => m.hazir == null).map((m) => ({ m, var: tek === m.id, bekle: true, parca: [{ miktar: m.miktar, tutar: null, doviz: 'TRY', ted: m.tedarikci }] }));
  P.sort((x, y) => y.var - x.var);
  const fis = { tutar: null, doviz: 'TRY', ted: null };
  modal(`<h2>Mal geldi</h2><p class="soluk" style="margin:0">${esc(tekneAdi(a.tekne))}, ${esc(a.kod)}. Gelen ürünü işaretle; tutarı ve kimden alındığını yanına yaz.</p>
    <div class="satir" style="margin-top:8px"><label for="gl-gun" style="margin:0">Geldiği gün</label><input id="gl-gun" type="date" value="${bugun()}" style="width:150px">${P.length > 1 ? '<span class="esnek"></span><button type="button" class="metin-btn" id="gl-hepsi">Hepsi geldi</button>' : ''}</div>
    <div id="gl-liste" style="margin-top:6px"></div>
    <details class="ek" id="gl-fis"><summary>Ürün ürün yazma, fişin toplamını yaz</summary><p class="soluk" style="margin:0 0 6px">İşaretlediğin, tutarını boş bıraktığın ürünlerin toplamı.</p>
      <div style="display:grid;grid-template-columns:1fr 66px 1.2fr;gap:8px"><input id="ft" inputmode="decimal" autocomplete="off" placeholder="Toplam" aria-label="Fiş toplamı">${paraSec('id="fd"', 'TRY', 'Toplamın para birimi')}<button type="button" class="sec-alan bosta" id="fted"><span>Kimden</span>${ikon('asagi', 15)}</button></div></details>
    <div class="canli" id="gl-canli"></div>
    <div class="dugmeler"><button type="button" class="btn" data-kaydet>Kaydet</button><button type="button" class="btn acik" data-kaydet="ode">Kaydet, ödemesini de gir</button><button type="button" class="btn ikincil" data-kapat>Vazgeç</button></div>`, (m, kapat) => {
    const gun = () => $('#gl-gun', m).value || bugun(), eur = (n, d) => (n == null ? null : gunEUR(n, d, gun()));
    const secili = () => P.filter((x) => x.var);
    const toplamlar = () => kumele([...secili().flatMap((x) => x.parca.map((p) => [p.tutar, p.doviz])), [fis.tutar, fis.doviz]]);
    const canli = () => {
      const o = toplamlar(), d = DOVIZLER.filter((k) => o[k]), e = d.map((k) => eur(o[k], k)), ku = gunKur(gun());
      $('#gl-canli', m).textContent = !d.length ? '' : e.some((x) => x == null) ? 'Bu günün kuru bulunamadı; tutarı euro olarak yaz.' : `${secili().length} ürün, ${d.map((k) => dv(o[k], k)).join(' + ')}${d.length > 1 || d[0] !== 'EUR' ? ` = ${dv(topla(e))} (${tTarih(ku.gun)} satış kuru)` : ''}`;
      P.forEach((x, i) => {
        const gelen = topla(x.parca, (p) => p.miktar), eksik = Math.round((Number(x.m.miktar) - gelen) * 1000) / 1000, el = $(`[data-eksik="${i}"]`, m);
        el.hidden = !(x.var && eksik > 0 && gelen > 0);
        $('span', el).textContent = `Kalan ${adetFmt(eksik)} ${x.m.birim} gelecek, beklemede kalsın`;
      });
    };
    const ciz = () => {
      $('#gl-liste', m).innerHTML = `<div class="gelen gelen-baslik" aria-hidden="true"><span></span><span>Ürün</span><span>Gelen</span><span>Tutar</span><span>Para</span><span>Tedarikçi</span><span></span></div>${P.map((x, i) => x.parca.map((p, j) => `<div class="gelen ${j ? 'parca' : ''}" ${x.parca.length > 1 && j < x.parca.length - 1 ? 'style="border-bottom:0"' : ''}>${j ? '<span></span>' : `<input type="checkbox" id="g${i}" data-var="${i}" ${x.var ? 'checked' : ''}>`}<label ${j ? '' : `for="g${i}"`}>${j ? 'Aynı ürün, başka yerden' : `${esc(x.m.urun)}<span class="soluk">${esc([x.m.marka, `${mik(x.m)} istendi`].filter(Boolean).join(' · '))}</span>`}</label>
        <input data-gmik="${i}.${j}" inputmode="decimal" aria-label="${esc(x.m.urun)}, gelen miktar" value="${esc(sayiYaz(p.miktar))}"><input data-gtut="${i}.${j}" inputmode="decimal" autocomplete="off" placeholder="Tutar" aria-label="${esc(x.m.urun)}, toplam tutar" value="${esc(sayiYaz(p.tutar))}">${paraSec(`data-gpar="${i}.${j}"`, p.doviz, `${x.m.urun}, para birimi`)}
        <button type="button" class="sec-alan" data-gted="${i}.${j}" aria-label="${esc(x.m.urun)}, tedarikçi"><span>${esc(tedAd(p.ted))}</span>${ikon('asagi', 14)}</button><button type="button" class="kaldir" ${j ? `data-gsil="${i}.${j}" aria-label="Bu satırı çıkar">${ikon('kapat', 15)}` : `data-gbol="${i}" title="Bir kısmı başka yerden alındı" aria-label="Bir kısmı başka yerden alındı">${ikon('arti', 16)}`}</button></div>`).join('') + `<label class="satir soluk" data-eksik="${i}" hidden style="margin:0 0 6px 26px"><input type="checkbox" data-bekle="${i}" ${x.bekle ? 'checked' : ''}><span></span></label>`).join('')}`;
      const yer = (el, k) => { const [i, j] = el.dataset[k].split('.').map(Number); return [P[i], P[i].parca[j], i, j]; };
      $$('[data-var]', m).forEach((c) => (c.onchange = () => { P[c.dataset.var].var = c.checked; canli(); }));
      $$('[data-bekle]', m).forEach((c) => (c.onchange = () => { P[c.dataset.bekle].bekle = c.checked; }));
      $$('[data-gmik]', m).forEach((el) => (el.oninput = () => { yer(el, 'gmik')[1].miktar = sayiOku(el.value); canli(); }));
      $$('[data-gtut]', m).forEach((el) => (el.oninput = () => { const [x, p, i] = yer(el, 'gtut'); p.tutar = sayiOku(el.value); if (el.value.trim()) { x.var = true; $(`[data-var="${i}"]`, m).checked = true; } canli(); }));
      // Para birimi değişince altındaki boş satırlar da aynı birime geçer
      $$('[data-gpar]', m).forEach((el) => (el.onchange = () => {
        const [, p] = yer(el, 'gpar'); let sonra = false;
        for (const x of P) for (const y of x.parca) { if (sonra && y.tutar == null) y.doviz = el.value; if (y === p) { y.doviz = el.value; sonra = true; } }
        $$('[data-gpar]', m).forEach((s) => (s.value = yer(s, 'gpar')[1].doviz));
        if (fis.tutar == null) { fis.doviz = el.value; $('#fd', m).value = el.value; }
        canli();
      }));
      $$('[data-gted]', m).forEach((b) => (b.onclick = () => { const [x, p] = yer(b, 'gted'); tedarikciSec({ baslikMetni: `${x.m.urun} kimden alındı`, secili: p.ted, kod: kodlar(x.m.sistem)[0], once: P.flatMap((y) => y.parca.map((z) => z.ted)).filter(Boolean) }, (ad) => { p.ted = ad; x.var = true; ciz(); }); }));
      $$('[data-gbol]', m).forEach((b) => (b.onclick = () => { const x = P[b.dataset.gbol], kalan = Number(x.m.miktar) - topla(x.parca, (p) => p.miktar); x.var = true; x.parca.push({ miktar: kalan > 0 ? kalan : null, tutar: null, doviz: x.parca[x.parca.length - 1].doviz, ted: '' }); ciz(); $(`[data-gmik="${b.dataset.gbol}.0"]`, m)?.focus(); }));
      $$('[data-gsil]', m).forEach((b) => (b.onclick = () => { const [x, , , j] = yer(b, 'gsil'); x.parca.splice(j, 1); ciz(); }));
      canli();
    };
    ciz();
    $('#gl-gun', m).onchange = canli;
    $('#gl-hepsi', m)?.addEventListener('click', () => { P.forEach((x) => (x.var = true)); ciz(); });
    $('#ft', m).oninput = (e) => { fis.tutar = sayiOku(e.target.value); canli(); };
    $('#fd', m).onchange = (e) => { fis.doviz = e.target.value; canli(); };
    const fisTed = (ad) => { fis.ted = ad; $('#fted span', m).textContent = tedAd(ad); $('#fted', m).classList.remove('bosta'); };
    $('#fted', m).onclick = () => tedarikciSec({ baslikMetni: 'Toplam kime ait', secili: fis.ted }, (ad) => { fisTed(ad); secili().forEach((x) => x.parca.forEach((p) => { if (p.tutar == null && !p.ted) p.ted = ad; })); ciz(); });
    $$('[data-kaydet]', m).forEach((b) => (b.onclick = async () => {
      const l = secili();
      if (!l.length) return bildir('Gelen ürünü işaretle', true);
      const eksik = l.find((x) => x.parca.some((p) => !(p.miktar > 0)));
      if (eksik) return bildir(`Gelen miktarı yaz: ${eksik.m.urun}`, true);
      if ($$('[data-gtut], #ft', m).some((el) => el.value.trim() && sayiOku(el.value) == null)) return bildir('Tutarı sayı olarak yaz', true);
      if (Object.entries(toplamlar()).some(([d, n]) => eur(n, d) == null)) return bildir('Bu günün kuru bulunamadı; tutarı euro olarak yaz', true);
      const bosluk = l.flatMap((x) => x.parca.map((p) => p)).filter((p) => p.tutar == null);
      if (fis.tutar && !bosluk.length) return bildir('Fiş toplamı yalnız tutarı boş ürünler içindir; hepsinin tutarı yazılı', true);
      if (fis.tutar && fis.ted == null) fis.ted = bosluk[0].ted || '';
      const topluda = (p) => fis.tutar && p.tutar == null && tedAnahtar(p.ted) === tedAnahtar(fis.ted);
      if (fis.tutar && !bosluk.some(topluda)) return bildir(`Toplam ${tedAd(fis.ted)} için; ama tutarı boş ürünlerde bu tedarikçi seçili değil`, true);
      $$('[data-kaydet]', m).forEach((x) => (x.disabled = true));
      try {
        const T = () => sb.from('maliyet_kalemleri'), is = [], yeni = [];
        for (const { m: k, parca, bekle } of l) {
          const { id, _kalan, _eur, ...ortak } = k, gelen = topla(parca, (p) => p.miktar), kalan = Math.round((Number(k.miktar) - gelen) * 1000) / 1000, ayri = parca.length > 1 || (kalan > 0 && bekle);
          parca.forEach((p, j) => {
            const y = { hazir: p.miktar, gerceklesen: p.tutar != null ? eur(p.tutar, p.doviz) : topluda(p) ? 0 : null, odenen: p.tutar, doviz: p.tutar != null ? p.doviz : 'EUR', tedarikci: kayitAdi(p.ted), ...(ayri ? { miktar: p.miktar } : {}) };
            if (j) yeni.push({ ...ortak, ...y, notlar: '', plan_toplam: null }); else is.push(T().update(y).eq('id', id));
          });
          if (kalan > 0 && bekle) yeni.push({ ...ortak, miktar: kalan, hazir: null, notlar: '', plan_toplam: k.plan_birim != null ? yuv(k.plan_birim * kalan) : null });
        }
        if (fis.tutar) yeni.push({ kapsam: 'satinalma', siparis_id: a.tekne, model: a.gonderildi ? 'gonderildi' : '', kod: a.kod, sistem: 'fis', bolum: l[0].m.bolum, urun: 'Fiş toplamı', marka: '', tedarikci: kayitAdi(fis.ted), miktar: 1, birim: 'fiş', hazir: 1,
          gerceklesen: eur(fis.tutar, fis.doviz), odenen: fis.tutar, doviz: fis.doviz, odeme_gunu: a.hesap.find((t) => t.k === tedAnahtar(fis.ted))?.vade || null, notlar: `${tTarih(gun())}, ${bosluk.filter(topluda).length} ürün${fis.doviz === 'TRY' ? `, kur ${kurYaz(gunKur(gun()).EUR)}` : ''}`, sira: 900 });
        if (yeni.length) is.push(T().insert(yeni));
        (await Promise.all(is)).forEach((r) => hataVarsa(r.error));
        const g = gun(), alinan = [...new Set([...l.flatMap((x) => x.parca.map((p) => tedAnahtar(p.ted))), ...(fis.tutar ? [tedAnahtar(fis.ted)] : [])])];
        kapat(); bildir(`${l.length} ürün teslim alındı`);
        await yenile();
        if (b.dataset.kaydet === 'ode') odemePenceresi(V.alim.find((x) => x.kod === a.kod) || a, { ted: alinan.length === 1 ? alinan[0] : null, gun: g }, yenile);
      } catch (x) { console.error(x); $$('[data-kaydet]', m).forEach((y) => (y.disabled = false)); }
    }));
  }, 'genis');
}

// Gelmiş ürünü düzeltme
function gelenDuzelt(a, k, yenile) {
  const [n, d] = kendiTutari(k), toplu = Number(k.gerceklesen) === 0 && a.fisler.length;
  formModal(k.urun, [
    { k: 'hazir', l: 'Gelen miktar', t: 'sayi', zorunlu: true, yan: true }, { k: 'tedarikci', l: 'Kimden alındı', t: 'ted', bos: PIYASA },
    { k: 'tutar', l: 'Toplam tutar', t: 'sayi', yan: true, ipucu: toplu ? 'Boşsa fiş toplamının içinde sayılır.' : '' }, { k: 'doviz', l: 'Para birimi', t: 'secim', s: DOVIZLER.map((x) => [x, SIMGE[x]]) },
    { k: 'gun', l: 'Alındığı gün (kur için)', t: 'tarih', ek: true },
  ], { hazir: k.hazir, tedarikci: k.tedarikci, tutar: n, doviz: n == null ? 'TRY' : d, gun: bugun() }, async (y) => {
    const ayni = n === y.tutar && (y.tutar == null || d === y.doviz), e = y.tutar == null ? null : gunEUR(y.tutar, y.doviz, y.gun || bugun());
    if (!ayni && y.tutar != null && e == null) { bildir('O günün kuru bulunamadı; tutarı euro olarak yaz', true); throw new Error('kur'); }
    hataVarsa((await sb.from('maliyet_kalemleri').update({ hazir: y.hazir, tedarikci: kayitAdi(y.tedarikci), ...(ayni ? {} : { gerceklesen: y.tutar != null ? e : toplu ? 0 : null, odenen: y.tutar, doviz: y.tutar != null ? y.doviz : 'EUR' }) }).eq('id', k.id)).error);
    bildir('Kaydedildi'); yenile();
  }, async () => {
    hataVarsa((await sb.from('maliyet_kalemleri').update({ hazir: null, gerceklesen: null, odenen: null, doviz: 'EUR' }).eq('id', k.id)).error);
    bildir('Ürün yeniden beklemeye alındı'); yenile();
  }, { alt: `<p class="soluk" style="margin:0">${esc([k.marka, `${mik(k)} istendi`].filter(Boolean).join(' · '))}</p>`, silYazi: 'Gelmedi say', silSor: 'Bu ürün gelmedi sayılsın, tutarı silinsin mi?' });
}
function fisDuzelt(f, yenile) {
  const [n, d] = kendiTutari(f);
  formModal('Fiş toplamı', [{ k: 'tutar', l: 'Toplam', t: 'sayi', zorunlu: true, yan: true }, { k: 'doviz', l: 'Para birimi', t: 'secim', s: DOVIZLER.map((x) => [x, SIMGE[x]]) }, { k: 'tedarikci', l: 'Kimden', t: 'ted', bos: PIYASA }, { k: 'gun', l: 'Alındığı gün (kur için)', t: 'tarih', ek: true }],
    { tutar: n, doviz: d, tedarikci: f.tedarikci, gun: bugun() }, async (y) => {
      const ayni = n === y.tutar && d === y.doviz, e = gunEUR(y.tutar, y.doviz, y.gun || bugun());
      if (!ayni && e == null) { bildir('O günün kuru bulunamadı; tutarı euro olarak yaz', true); throw new Error('kur'); }
      hataVarsa((await sb.from('maliyet_kalemleri').update({ tedarikci: kayitAdi(y.tedarikci), ...(ayni ? {} : { gerceklesen: e, odenen: y.tutar, doviz: y.doviz }) }).eq('id', f.id)).error);
      bildir('Kaydedildi'); yenile();
    }, async () => { hataVarsa((await sb.from('maliyet_kalemleri').delete().eq('id', f.id)).error); bildir('Fiş toplamı silindi'); yenile(); });
}
// Bütün ürünlerin tedarikçisi tek pencerede
function tedarikciAta(a, yenile) {
  const E = new Map(a.kalemler.map((m) => [m.id, m.tedarikci]));
  modal(`<h2>Ürünlerin tedarikçisi</h2><p class="soluk" style="margin:0">Her ürünün kimden alındığını seç; hesap buna göre ayrılır.</p><div id="ta-liste" style="margin-top:8px"></div>
    <div class="dugmeler"><button type="button" class="btn" id="ta-kaydet">Kaydet</button><button type="button" class="btn ikincil" id="ta-hepsi">Hepsine aynısını seç</button><button type="button" class="btn ikincil" data-kapat>Vazgeç</button></div>`, (m, kapat) => {
    const ciz = () => {
      $('#ta-liste', m).innerHTML = a.kalemler.map((k) => { const [n, d] = kendiTutari(k); return `<div class="satir" style="padding:5px 0;border-bottom:1px solid var(--cizgi-acik)"><span class="esnek"><b style="font-weight:600">${esc(k.urun)}</b><span class="soluk" style="display:block">${esc([k.marka, mik(k), n ? dv(n, d) : ''].filter(Boolean).join(' · '))}</span></span><button type="button" class="sec-alan" data-k="${k.id}" style="width:46%;max-width:230px;min-height:32px;padding:3px 9px"><span>${esc(tedAd(E.get(k.id)))}</span>${ikon('asagi', 14)}</button></div>`; }).join('');
      $$('[data-k]', m).forEach((b) => (b.onclick = () => { const k = a.kalemler.find((x) => x.id === Number(b.dataset.k)); tedarikciSec({ baslikMetni: `${k.urun} kimden`, secili: E.get(k.id), kod: kodlar(k.sistem)[0], once: a.hesap.map((t) => t.ad) }, (ad) => { E.set(k.id, ad); ciz(); }); }));
    };
    ciz();
    $('#ta-hepsi', m).onclick = () => tedarikciSec({ baslikMetni: 'Bütün ürünler kimden', once: a.hesap.map((t) => t.ad) }, (ad) => { a.kalemler.forEach((k) => E.set(k.id, ad)); ciz(); });
    $('#ta-kaydet', m).onclick = async (e) => {
      const g = new Map();
      for (const k of a.kalemler) { const y = kayitAdi(E.get(k.id)); if (y !== (k.tedarikci || '')) { if (!g.has(y)) g.set(y, []); g.get(y).push(k.id); } }
      if (!g.size) return kapat();
      e.target.disabled = true;
      try { (await Promise.all([...g].map(([ad, ids]) => sb.from('maliyet_kalemleri').update({ tedarikci: ad }).in('id', ids)))).forEach((r) => hataVarsa(r.error)); kapat(); bildir('Kaydedildi'); yenile(); } catch { e.target.disabled = false; }
    };
  });
}

// ------------------------------------------------------------------ ödeme: önce kime, sonra tutar
export function odemePenceresi(a, { ted = null, gun = null } = {}, sonra) {
  const borclu = a.hesap.filter((t) => t.borc.length);
  let kime = ted ?? (borclu.length === 1 ? borclu[0].k : null), ad = kime == null ? '' : tedAd(kime);
  const satirHtml = (x = {}) => `<div class="odeme-satir"><input data-pt inputmode="decimal" autocomplete="off" placeholder="Tutar" aria-label="Tutar" value="${esc(sayiYaz(x.tutar))}">${paraSec('data-pd', x.doviz || 'TRY', 'Para birimi')}
    <select data-pk aria-label="Nereden ödendi">${KANAL.map(([d, l]) => `<option value="${d}">${l}</option>`).join('')}</select><button type="button" class="kaldir" data-px aria-label="Bu satırı çıkar">${ikon('kapat', 15)}</button></div>`;
  modal(`<h2>Ödeme</h2><p class="soluk" style="margin:0">${esc(tekneAdi(a.tekne))}, ${esc(a.kod)}</p><h3>Kime ödendi</h3><div id="po-kime"></div>
    <h3>Ne kadar</h3><div id="po-liste"></div><button type="button" class="metin-btn" id="po-ekle">Başka para birimiyle de ödendi, satır ekle</button>
    <label for="po-gun" style="margin-top:4px">Ödeme günü</label><input id="po-gun" type="date" value="${esc(gun || bugun())}" style="max-width:180px">
    <label class="satir" id="po-mahsup" hidden style="margin-top:10px"><input type="checkbox"><span></span></label><div class="canli" id="po-canli"></div>
    <div class="dugmeler"><button type="button" class="btn" id="po-kaydet">Ödemeyi kaydet</button><button type="button" class="btn ikincil" data-kapat>Vazgeç</button></div>`, (m, kapat) => {
    const g = () => $('#po-gun', m).value || bugun(), mahsup = $('#po-mahsup input', m);
    const oku = () => $$('.odeme-satir', m).map((r) => ({ el: $('[data-pt]', r), yazi: $('[data-pt]', r).value.trim(), tutar: sayiOku($('[data-pt]', r).value), doviz: $('[data-pd]', r).value, kanal: $('[data-pk]', r).value })).filter((x) => x.yazi);
    const kayitlar = (l, m_) => l.map((x) => ({ karsi_taraf: ad || PIYASA, tutar: x.tutar, doviz: x.doviz, yon: 'cikis', tarih: g(), sozlesme_dovizinde: gunEURKayit(x.tutar, x.doviz, g()), notlar: `Satın alma ${a.kod}${m_ ? ` · ${MAHSUP}` : ''}` }));
    // Yazılan ödeme kaydedilmiş gibi hesaplanır: kalan ya da fazla, kaydetmeden görünür
    const sonuc = (l, m_) => tedarikciHesabi({ ...a, odemeler: [...a.odemeler, ...kayitlar(l, m_)] }).find((t) => t.k === tedAnahtar(ad));
    const canli = () => {
      const l = oku().filter((x) => x.tutar > 0), ku = gunKur(g());
      $$('[data-px]', m).forEach((b) => (b.hidden = $$('.odeme-satir', m).length < 2));
      $('#po-mahsup', m).hidden = true;
      if (!l.length || kime == null) { $('#po-canli', m).textContent = ''; return; }
      const e = l.map((x) => gunEUR(x.tutar, x.doviz, g()));
      if (e.some((x) => x == null)) { $('#po-canli', m).textContent = 'Bu günün kuru bulunamadı.'; return; }
      const duz = sonuc(l, false), ikisi = duz && duz.fazla.length && duz.borc.length && l.some((x) => duz.fazla.some((f) => f.doviz === x.doviz));
      if (ikisi) { $('#po-mahsup', m).hidden = false; $('#po-mahsup span', m).textContent = `Fazla ${parcaYaz(duz.fazla)}, ${parcaYaz(duz.borc)} borca sayılsın`; } else mahsup.checked = false;
      const t = ikisi && mahsup.checked ? sonuc(l, true) : duz;
      $('#po-canli', m).textContent = `${l.map((x) => dv(x.tutar, x.doviz)).join(' + ')}${l.length > 1 || l[0].doviz !== 'EUR' ? ` = ${dv(topla(e))} (${tTarih(ku.gun)} satış kuru)` : ''}. ${!t ? '' : [t.borc.length ? `${parcaYaz(t.borc)} borç kalır` : '', t.fazla.length ? `${parcaYaz(t.fazla)} ${t.bekleyen ? 'peşin ödenmiş olur' : 'fazla ödenmiş olur'}` : ''].filter(Boolean).join(', ') || 'Borç kapanır'}.`;
    };
    const doldur = () => { const t = a.hesap.find((x) => x.k === kime), b = t?.borc || []; $('#po-liste', m).innerHTML = (b.length ? b : [{}]).map(satirHtml).join(''); canli(); };
    const kimeCiz = () => {
      const listede_ = borclu.some((t) => t.k === kime);
      $('#po-kime', m).innerHTML = `${borclu.length ? `<div class="borc-sec" style="margin-top:0">${borclu.map((t) => `<button type="button" data-k="${esc(t.k)}" aria-pressed="${t.k === kime}">${esc(t.ad)}<span>${parcaYaz(t.borc)}</span></button>`).join('')}</div>` : ''}
        <button type="button" class="sec-alan ${kime != null && !listede_ ? '' : 'bosta'}" id="po-baska" style="margin-top:6px"><span>${kime != null && !listede_ ? esc(ad) : borclu.length ? 'Başka bir tedarikçi' : 'Tedarikçi seç'}</span>${ikon('asagi', 15)}</button>`;
      $$('[data-k]', m).forEach((b) => (b.onclick = () => { kime = b.dataset.k; ad = tedAd(kime); kimeCiz(); doldur(); }));
      $('#po-baska', m).onclick = () => tedarikciSec({ baslikMetni: 'Kime ödendi', once: a.hesap.map((t) => t.ad) }, (x) => { ad = x || PIYASA; kime = tedAnahtar(x); kimeCiz(); doldur(); });
    };
    kimeCiz(); doldur();
    m.addEventListener('input', canli);
    $('#po-liste', m).onclick = (e) => { const b = e.target.closest('[data-px]'); if (b) { b.closest('.odeme-satir').remove(); canli(); } };
    $('#po-ekle', m).onclick = () => {
      const var_ = new Set($$('[data-pd]', m).map((x) => x.value));
      $('#po-liste', m).insertAdjacentHTML('beforeend', satirHtml({ doviz: DOVIZLER.find((d) => !var_.has(d)) || 'TRY' }));
      $('.odeme-satir:last-child [data-pt]', m).focus(); canli();
    };
    $('#po-kaydet', m).onclick = async (e) => {
      const l = oku();
      if (kime == null) return bildir('Kime ödendiğini seç', true);
      if (!l.length) return bildir('Ödenen tutarı yaz', true);
      const hatali = l.find((x) => !(x.tutar > 0));
      if (hatali) { bildir('Tutarı sayı olarak yaz', true); hatali.el.focus(); return; }
      e.target.disabled = true;
      try {
        const m_ = mahsup.checked && !$('#po-mahsup', m).hidden;
        hataVarsa((await sb.from('nakit_hareketleri').insert(kayitlar(l, m_).map((k, i) => ({ ...k, kategori: 'Malzeme / satınalma', siparis_id: a.tekne, kanal: l[i].kanal, tl_karsiligi: k.doviz === 'TRY' ? k.tutar : null })))).error);
        kapat(); bildir(`${tedAd(ad)}: ${l.map((x) => dv(x.tutar, x.doviz)).join(' + ')} ödendi`); sonra();
      } catch { e.target.disabled = false; }
    };
  });
}

// ------------------------------------------------------------------ ek masraf: satıcıya borç değil, doğrudan kasadan
const EK = ['Benzin', 'Nakliye', 'Yol', 'Kargo', 'Yemek', 'Diğer'];
function ekMasraf(a, yenile) {
  formModal('Ek masraf', [
    { k: 'tur', l: 'Ne için', t: 'secim', s: EK.map((x) => [x, x]), yan: true }, { k: 'not', l: 'Açıklama' },
    { k: 'tutar', l: 'Tutar', t: 'sayi', zorunlu: true, yan: true }, { k: 'doviz', l: 'Para birimi', t: 'secim', s: DOVIZLER.map((x) => [x, SIMGE[x]]) },
    { k: 'kanal', l: 'Nereden ödendi', t: 'secim', s: [['Nakit', 'Nakit'], ['Banka', 'Banka'], ['Kredi kartı', 'Kredi kartı'], ['yok', 'Henüz ödenmedi']], yan: true }, { k: 'tarih', l: 'Tarih', t: 'tarih', zorunlu: true },
  ], { tur: 'Benzin', doviz: 'TRY', kanal: 'Nakit', tarih: bugun() }, async (y) => {
    if (!(y.tutar > 0)) { bildir('Tutar sıfırdan büyük olmalı', true); throw new Error('tutar'); }
    if (y.tur === 'Diğer' && !y.not) { bildir('Ne masrafı olduğunu yaz', true); throw new Error('açıklama'); }
    const ad = y.tur === 'Diğer' ? y.not : [y.tur, y.not].filter(Boolean).join(', '), ortak = { yon: 'cikis', kategori: 'Malzeme / satınalma', siparis_id: a.tekne, doviz: y.doviz, tutar: y.tutar, notlar: `Ek masraf ${a.kod}` };
    hataVarsa((y.kanal === 'yok' ? await sb.from('nakit_plan').insert({ ...ortak, kalem: ad, vade: y.tarih, durum: 'bekliyor' })
      : await sb.from('nakit_hareketleri').insert({ ...ortak, karsi_taraf: ad, tarih: y.tarih, kanal: y.kanal, sozlesme_dovizinde: gunEURKayit(y.tutar, y.doviz, y.tarih), tl_karsiligi: y.doviz === 'TRY' ? y.tutar : null })).error);
    bildir(y.kanal === 'yok' ? 'Ek masraf nakit planına girdi' : 'Ek masraf kaydedildi'); yenile();
  }, null, { alt: `<p class="soluk" style="margin:0">${esc(tekneAdi(a.tekne))} maliyetine ayrı satır olarak girer, tedarikçiye borç yazılmaz.</p>` });
}

function tekneyeKopyala(a) {
  const l = V.siparisler.filter((s) => s.id !== a.tekne);
  modal(`<h2>Hangi tekne için</h2><p class="soluk" style="margin:4px 0 0">Aynı ürünler o teknenin yeni talebine yazılır; oluşturmadan önce bakarsın.</p>
    <div class="liste" style="margin-top:10px">${l.map((s) => `<button type="button" class="kalem" data-t="${s.id}"><span class="esnek ad">${esc(s.ad)}</span></button>`).join('')}</div>
    <div class="dugmeler"><button type="button" class="btn ikincil" data-kapat>Vazgeç</button></div>`, (m, kapat) => {
    $$('[data-t]', m).forEach((b) => (b.onclick = () => { const t = Number(b.dataset.t); taslagaEkle(t, a); kapat(); location.hash = `#/satinalma?tekne=${t}`; }));
  });
}

// ------------------------------------------------------------------ gönder: WhatsApp ya da e-posta; metin, PDF, Excel, CSV
const telDuzelt = (t) => { const s = String(t || '').replace(/\D/g, '').replace(/^00/, ''); return s.startsWith('0') ? '9' + s : s.length === 10 && s[0] === '5' ? '90' + s : s; };
async function kopyala(metin, mesaj = 'Metin kopyalandı') {
  try { await navigator.clipboard.writeText(metin); bildir(mesaj); }
  catch { modal(`<h2>Talep metni</h2><textarea rows="14" readonly>${esc(metin)}</textarea><div class="dugmeler"><button class="btn ikincil" data-kapat>Kapat</button></div>`, (m) => $('textarea', m).select()); }
}
const DOSYA = [['pdf', 'PDF', 'Tablo, yazdırılabilir'], ['xlsx', 'Excel', 'Açılıp düzenlenebilir'], ['csv', 'CSV', 'Başka programa aktarmak için']];
async function gonderPenceresi(a0, yenile) {
  const F = await import('./siparisdosya.js'); // metin ve dosyaların hiçbirinde fiyat yok
  const bekleyen = a0.kalemler.filter((m) => m.hazir == null), a = { ...a0, satirlar: bekleyen.length ? bekleyen : a0.kalemler };
  const e = encodeURIComponent, konu = `Satın alma talebi ${a.kod}, ${tekneAdi(a.tekne)}`, telefon = matchMedia('(pointer: coarse)').matches;
  const tel = telDuzelt(ayar('satinalmaci_tel')), posta = (ayar('satinalmaci_eposta') || '').replace(/[\s<>"?&]/g, '');
  const metin = F.siparisMetni(a), duzMetin = F.siparisMetni(a, false);
  // Adrese sığmayacak kadar uzun liste panoya kopyalanır, mesaj boş açılır
  const yol = (tam, bos, sinir) => (tam.length <= sinir ? [tam, false] : [bos, true]);
  const wa = yol(telefon && metin.length > 2000 ? `whatsapp://send?${tel ? `phone=${tel}&` : ''}text=${e(metin)}` : `https://wa.me/${tel}?text=${e(metin)}`, tel ? `https://wa.me/${tel}` : 'https://web.whatsapp.com/', telefon ? 1e5 : 7000);
  const mail = yol(`mailto:${posta}?subject=${e(konu)}&body=${e(duzMetin.replace(/\n/g, '\r\n'))}`, `mailto:${posta}?subject=${e(konu)}`, telefon ? 1e5 : 1900);
  const gmail = yol(`https://mail.google.com/mail/?view=cm&fs=1&to=${e(posta)}&su=${e(konu)}&body=${e(duzMetin)}`, `https://mail.google.com/mail/?view=cm&fs=1&to=${e(posta)}&su=${e(konu)}`, 7000);
  const bag = ([h, uzun], ad, ik, sinif, dis) => `<a class="btn ${sinif}" href="${esc(h)}" data-gonder ${dis ? 'target="_blank" rel="noopener"' : ''} ${uzun ? 'data-uzun' : ''}>${ikon(ik, 17)}${ad}</a>`;
  modal(`<h2>Talebi gönder</h2><p class="soluk" style="margin:0">${esc(a.kod)}, ${esc(tekneAdi(a.tekne))}, ${a.satirlar.length} ürün${bekleyen.length && bekleyen.length < a0.kalemler.length ? ' (yalnız bekleyenler)' : ''}. Mesajda ve dosyalarda fiyat yazmaz.</p>
    <h3>Mesaj olarak</h3><div class="dugmeler" style="margin-top:0">${bag(wa, 'WhatsApp', 'mesaj', '', true)}${bag(mail, 'E-posta', 'posta', 'ikincil')}${telefon ? '' : bag(gmail, 'Gmail', 'posta', 'ikincil', true)}<button type="button" class="btn ikincil" id="g-kopya">${ikon('kopya', 16)}Kopyala</button></div>
    <h3>Dosya olarak</h3><div class="liste">${DOSYA.map(([k, ad, not]) => `<div class="kalem" style="cursor:default"><span class="esnek"><span class="ad">${ad}</span><span class="soluk" style="display:block">${not}</span></span>
      ${k === 'pdf' ? `<button type="button" class="btn ikincil kucuk" data-yazdir aria-label="PDF, yazdır" title="Yazdır">${ikon('yazici', 17)}</button>` : ''}<button type="button" class="btn kucuk" data-paylas="${k}" hidden>Paylaş</button><button type="button" class="btn ikincil kucuk" data-indir="${k}" disabled>İndir</button></div>`).join('')}</div>
    <p class="soluk" id="g-ipucu" style="margin:8px 0 0">Dosyalar hazırlanıyor…</p>
    <label class="satir" style="margin-top:10px;font-weight:600"><input type="checkbox" id="g-durum" ${a0.gonderildi ? 'checked' : ''}> Satın almacıya gönderildi</label>
    <div class="dugmeler"><button type="button" class="btn ikincil" data-kapat>Kapat</button></div>`, async (m) => {
    // WhatsApp, e-posta ya da paylaşma seçilince talep "Gönderildi" olur; gönderilmediyse kutudan geri alınır
    const isaretle = async (v) => {
      if (a0.gonderildi === v) return;
      a0.gonderildi = v; $('#g-durum', m).checked = v;
      hataVarsa((await sb.from('maliyet_kalemleri').update({ model: v ? 'gonderildi' : '' }).eq('kapsam', 'satinalma').eq('kod', a.kod)).error);
      yenile();
    };
    $('#g-durum', m).onchange = (x) => isaretle(x.target.checked);
    $$('[data-gonder]', m).forEach((b) => b.addEventListener('click', () => isaretle(true)));
    $('#g-kopya', m).onclick = () => kopyala(duzMetin);
    $('[data-yazdir]', m).onclick = () => yazdir(F.siparisBelgesi(a));
    $$('[data-uzun]', m).forEach((b) => b.addEventListener('click', () => kopyala(duzMetin, 'Liste uzun olduğu için metin kopyalandı. Açılan mesaja yapıştır.')));
    // Dosyalar baştan hazırlanır; paylaşma menüsü ancak dokunur dokunmaz açılabiliyor
    const hazir = {};
    await Promise.all([['pdf', F.siparisPdf], ['xlsx', F.siparisExcel], ['csv', F.siparisCsv]].map(async ([k, f]) => { try { hazir[k] = await f(a); } catch (x) { console.error(x); } }));
    const olur = (k) => { try { return !!hazir[k] && !!navigator.share && !!navigator.canShare?.({ files: [hazir[k]] }); } catch { return false; } };
    for (const [k] of DOSYA) {
      const p = $(`[data-paylas="${k}"]`, m), i = $(`[data-indir="${k}"]`, m);
      if (!hazir[k]) { i.textContent = 'Hazırlanamadı'; continue; }
      p.hidden = !olur(k); i.disabled = false;
      p.onclick = async () => { try { await navigator.share({ files: [hazir[k]], title: konu }); isaretle(true); } catch (x) { if (x.name !== 'AbortError') bildir('Paylaşılamadı. İndir düğmesini kullan.', true); } };
      i.onclick = () => { indir(hazir[k]); bildir('İndirildi'); };
    }
    $('#g-ipucu', m).textContent = !olur('pdf') ? 'Dosyayı indir, sonra yukarıdan açtığın WhatsApp ya da e-posta mesajına ekle.'
      : `Paylaş deyince WhatsApp'ı ya da e-postayı seçersin, dosya eklenmiş gelir.${olur('xlsx') ? '' : ' Excel bu cihazda doğrudan paylaşılmıyor: İndir, sonra mesaja dosya olarak ekle.'}`;
  });
}
