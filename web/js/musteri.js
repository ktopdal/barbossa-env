// Barbossa ERP - müşteriler: adaydan teslime aşamalar, iletişim, müşteri carisi
// Yazışma Kommo'da kalır; buraya yalnız ciddi görüşülen ve sipariş veren müşteri girer.
import { $, $$, icerik, esc, ikon, baslik, bekci, bildir, sade, dosyaMetni, indir, excelDugme, genisYazi } from './ortak.js';
import { V, yukle, denemeler, tekneOzeti, kayitlar, kayitYaz, kayitSil, musteri, gunAy, tTarih, gunEkle, bugun, dv, eu, topla, harEUR, alinanKur, yolOzeti } from './veri.js';
import { formModal, paraGirisi, hareketSatir, yolSatiri, planSatir, baglaSatirlar } from './formlar.js';
import { iletisimDugmeleri } from './tedarikci.js';
import { yeniTekne } from './tekne.js';
import { listeIndir } from './yedek.js';
import { bilgiDurumu } from './bilgi.js';
import { bilgiSatirlari, bagla as bilgiBagla } from './ozet.js';

export const ASAMA = { aday: 'Aday', teklif: 'Teklif verildi', sozlesme: 'Sözleşme aşamasında', siparis: 'Siparişi var', teslim: 'Teslim edildi', vazgecti: 'Vazgeçti' };
const KAYNAK = ['', 'Fuar', 'Instagram', 'WhatsApp', 'Tavsiye', 'Web sitesi', 'sahibinden', 'Eski müşteri', 'Diğer'];
export const stokMu = (s) => /^stok$/.test(sade(musteri(s)));

// Kart açılmış müşteriler ve kartı olmayan sipariş sahipleri tek listede
export function musteriler() {
  const l = kayitlar('musteri:').filter((r) => r.ad).map((r) => ({ key: 'm' + r._k.slice(8), kayit: r, ad: r.ad, siparisler: V.siparisler.filter((s) => (r.siparisler || []).includes(s.id)) }));
  const bagli = new Set(l.flatMap((x) => x.siparisler.map((s) => s.id)));
  for (const s of V.siparisler) {
    if (bagli.has(s.id) || stokMu(s)) continue;
    const ad = musteri(s), var_ = l.find((x) => sade(x.ad) === sade(ad));
    if (var_) var_.siparisler.push(s); else l.push({ key: 's' + s.id, kayit: null, ad, siparisler: [s] });
  }
  for (const x of l) {
    x.asama = x.siparisler.length ? (x.kayit?.asama === 'teslim' ? 'teslim' : 'siparis') : x.kayit?.asama in ASAMA && x.kayit.asama !== 'siparis' ? x.kayit.asama : 'aday';
    x.ozet = x.siparisler.map(tekneOzeti); x.kalan = topla(x.ozet, (t) => t.kalan); x.geciken = topla(x.ozet, (t) => t.geciken);
  }
  return l.sort((a, b) => a.ad.localeCompare(b.ad, 'tr'));
}
export const siparisMusterisi = (id) => musteriler().find((x) => x.siparisler.some((s) => s.id === id));

export function musteriFormu(x, sonra) {
  const r = x.kayit || {}, yeni = !x.ad;
  const bosta = V.siparisler.filter((s) => !stokMu(s) && (x.siparisler?.includes(s) || !musteriler().some((m) => m.kayit && m.siparisler.includes(s))));
  formModal(yeni ? 'Yeni müşteri' : r._k ? 'Müşteriyi düzenle' : `${x.ad}, müşteri bilgileri`, [
    { k: 'ad', l: 'Ad soyad ya da firma', zorunlu: true }, { k: 'tel', l: 'Telefon', yan: true }, { k: 'eposta', l: 'E-posta' },
    { k: 'asama', l: 'Aşama', t: 'secim', s: Object.entries(ASAMA).filter(([k]) => k !== 'siparis' || x.siparisler?.length), yan: true }, { k: 'takip', l: 'Ne zaman aranacak', t: 'tarih' },
    { k: 'model', l: 'İlgilendiği model', yan: true }, { k: 'teklif', l: 'Verilen teklif (€)', t: 'sayi' },
    { k: 'kaynak', l: 'Nereden geldi', t: 'secim', s: KAYNAK.map((k) => [k, k || 'Yazılmadı']), yan: !!bosta.length }, ...(bosta.length ? [{ k: 'bag', l: 'Siparişi', t: 'secim', s: [['', 'Yok'], ...bosta.map((s) => [s.id, s.ad])] }] : []),
    { k: 'not', l: 'Not', t: 'uzun' }, { k: 'adres', l: 'Adres', ek: true }, { k: 'vergi', l: 'Vergi dairesi ve no', ek: true },
  ], { asama: x.asama || 'aday', ...r, ad: x.ad || '', bag: x.siparisler?.[0]?.id ?? '', asama_: '' }, async (y) => {
    const ayni = musteriler().find((m) => m.kayit && m.kayit._k !== r._k && sade(m.ad) === sade(y.ad));
    if (ayni) { bildir(`${ayni.ad} zaten kayıtlı`, true); throw new Error('ad'); }
    const { bag, ...d } = y, ids = new Set((x.siparisler || []).map((s) => s.id));
    if (bosta.length) { if (!bag) ids.clear(); else if (!ids.has(Number(bag))) { ids.clear(); ids.add(Number(bag)); } }
    const k = await kayitYaz('musteri:', { ...r, ...d, siparisler: [...ids], acilis: r.acilis || bugun() });
    bildir('Kaydedildi'); sonra('m' + k.slice(8));
  }, null, { alt: r._k || yeni ? '' : '<p class="soluk" style="margin:0">Siparişi var, iletişim bilgileri henüz yazılmamış.</p>' });
}

// ------------------------------------------------------------------ aşamalar
let ara = '';
export async function gorMusteriler() {
  const gecerli = bekci();
  baslik('Müşteriler', { geri: false, alt: genisYazi('Yazışma Kommo\'da; burada ciddi görüşülenler ve sipariş verenler durur.'), eylem: `${excelDugme('m-excel')}<a class="btn ikincil" href="#/ozet">${ikon('ozet', 17)}Özetler</a><button type="button" class="btn" id="m-yeni">${ikon('arti', 17)}Yeni müşteri</button>` });
  await yukle();
  if (!gecerli()) return;
  const l = musteriler(), git = (k) => (location.hash = `#/musteri/${k}`), g = bugun();
  $('#m-yeni').onclick = () => musteriFormu({}, git);
  $('#m-excel').onclick = () => listeIndir('Musteriler', ['Müşteri', 'Aşama', 'Telefon', 'E-posta', 'Model', 'Teklif €', 'Sipariş', 'Kalan alacak €', 'Aranacak gün', 'Nereden geldi', 'Not'], l.map((x) => [x.ad, ASAMA[x.asama], x.kayit?.tel, x.kayit?.eposta, x.kayit?.model, x.kayit?.teklif, x.siparisler.map((s) => s.ad).join(', '), x.siparisler.length ? x.kalan : null, x.kayit?.takip, x.kayit?.kaynak, x.kayit?.not]));
  const acik = l.filter((x) => ['aday', 'teklif', 'sozlesme'].includes(x.asama)), takip = l.filter((x) => x.kayit?.takip && x.kayit.takip <= g && x.asama !== 'vazgecti');
  const kart = (x) => {
    const r = x.kayit || {}, gec = r.takip && r.takip <= g;
    return `<a class="kart" href="#/musteri/${x.key}"><b>${esc(x.ad)}</b>${x.siparisler.length ? `<div class="satir"><span class="esnek soluk">${esc(x.siparisler.map((s) => s.ad).join(', '))}</span><b class="n" style="font-size:13px">${eu(x.kalan)}</b></div>${x.geciken ? `<div class="gec" style="font-size:12px">${eu(x.geciken)} gecikti</div>` : ''}`
      : `<div class="soluk">${esc([r.model, r.teklif ? dv(r.teklif) : '', r.kaynak].filter(Boolean).join(' · ')) || 'Bilgi yazılmadı'}</div>`}${r.takip ? `<div class="${gec ? 'gec' : 'soluk'}" style="font-size:12px">${gec ? 'Aranacaktı: ' : 'Aranacak: '}${gunAy(r.takip)}</div>` : ''}</a>`;
  };
  icerik.innerHTML = `<div class="sayilar"><div class="sayi-kutu"><div class="e">Görüşülen</div><b>${acik.length}</b><div class="a">${acik.length ? `teklif toplamı ${eu(topla(acik, (x) => x.kayit?.teklif))}` : 'Aday eklenmedi'}</div></div>
      <div class="sayi-kutu"><div class="e">Siparişi olan</div><b>${l.filter((x) => x.siparisler.length).length}</b><div class="a">${V.siparisler.filter(stokMu).length ? `ayrıca ${V.siparisler.filter(stokMu).length} stok teknesi` : 'Hepsi müşteriye'}</div></div>
      <div class="sayi-kutu"><div class="e">Kalan alacak</div><b>${eu(topla(l, (x) => x.kalan))}</b><div class="a">${topla(l, (x) => x.geciken) ? `<span class="gec">${eu(topla(l, (x) => x.geciken))} gecikti</span>` : 'Geciken yok'}</div></div>
      <div class="sayi-kutu ${takip.length ? 'vurgu' : ''}"><div class="e">Bugün aranacak</div><b>${takip.length}</b><div class="a">${esc(takip.map((x) => x.ad).slice(0, 3).join(', ')) || 'Takip günü gelen yok'}</div></div></div>
    <input class="arama" id="m-ara" type="search" placeholder="Müşteri, telefon ya da model ara" aria-label="Müşteri ara" value="${esc(ara)}"><div id="m-liste"></div>`;
  const ciz = () => {
    const kel = sade(ara).split(' ').filter(Boolean), uyan = l.filter((x) => kel.every((w) => sade(`${x.ad} ${Object.values(x.kayit || {}).join(' ')} ${x.siparisler.map((s) => s.ad + ' ' + s.model).join(' ')}`).includes(w)));
    const kolon = (ad, k) => { const y = uyan.filter((x) => k.includes(x.asama)); return `<section class="kolon ${y.length ? '' : 'bosta'}"><h2><span>${ad}</span><span>${y.length || ''}</span></h2>${y.map(kart).join('') || '<div class="soluk" style="padding:4px 5px">Yok</div>'}</section>`; };
    const vaz = uyan.filter((x) => x.asama === 'vazgecti');
    $('#m-liste').innerHTML = !uyan.length ? '<div class="bos">Bulunamadı.</div>' : `<div class="kolonlar">${kolon('Aday', ['aday'])}${kolon('Teklif verildi', ['teklif'])}${kolon('Sözleşme aşamasında', ['sozlesme'])}${kolon('Sipariş ve teslim', ['siparis', 'teslim'])}</div>
      ${vaz.length ? `<details class="grup" style="margin-top:14px"><summary><span>Vazgeçenler</span><span class="soluk">${vaz.length}</span></summary><div class="liste">${vaz.map((x) => `<a class="kalem" href="#/musteri/${x.key}"><span class="esnek ad">${esc(x.ad)}</span><span class="soluk">${esc(x.kayit?.model || '')}</span></a>`).join('')}</div></details>` : ''}`;
  };
  $('#m-ara').oninput = (e) => { ara = e.target.value; ciz(); };
  ciz();
  icerik.insertAdjacentHTML('beforeend', denemeHtml());
}
// Deneme siparişleri yukarıdaki hiçbir sayıya girmez; en altta ayrı durur
export const denemeHtml = () => { const l = denemeler(); return l.length ? `<section class="bolum"><h2>Deneme</h2><div class="liste">${l.map((s) => `<a class="kalem" href="#/tekne/${s.id}"><span class="esnek"><span class="ad">${esc(musteri(s))}</span><span class="soluk" style="display:block">${esc([s.model, s.teslim_hedefi ? `teslim ${gunAy(s.teslim_hedefi, true)}` : ''].filter(Boolean).join(', '))}. Hiçbir hesaba girmez.</span></span><span class="rozet uyari">Deneme</span></a>`).join('')}</div></section>` : ''; };

// ------------------------------------------------------------------ müşteri sayfası ve carisi
export async function gorMusteri(key) {
  const gecerli = bekci();
  await yukle();
  if (!gecerli()) return;
  const x = musteriler().find((m) => m.key === key) || (key[0] === 's' ? siparisMusterisi(Number(key.slice(1))) : null);
  if (!x) { baslik('Müşteri'); icerik.innerHTML = '<div class="bos">Müşteri bulunamadı. <a href="#/musteriler">Listeye dön</a></div>'; return; }
  const r = x.kayit || {}, yenile = () => gorMusteri(key), sip = x.ozet;
  baslik(x.ad, { alt: `<span class="rozet ${x.asama === 'siparis' ? 'tamam' : x.asama === 'vazgecti' ? '' : 'bilgi'}">${ASAMA[x.asama]}</span> ${esc([r.tel, r.eposta, r.kaynak].filter(Boolean).join(' · ')) || (r._k ? '' : 'İletişim bilgisi yazılmadı')}`,
    eylem: `${iletisimDugmeleri(r)}<button type="button" class="btn ikincil" id="m-duz">${ikon('kalem', 16)}${r._k ? 'Düzenle' : 'Bilgilerini yaz'}</button>${sip.length ? `<button type="button" class="btn ikincil" id="m-tah">Tahsilat gir</button><a class="btn" href="#/ozet/${(sip.find((t) => t.kalan > 0) || sip[0]).s.id}">${ikon('ozet', 17)}Müşteri özeti</a>` : `<button type="button" class="btn" id="m-sip">${ikon('tekne', 17)}Siparişe çevir</button>`}` });
  $('#m-duz').onclick = () => musteriFormu(x, (k) => (k === key ? yenile() : (location.hash = `#/musteri/${k}`)));
  $('#m-tah')?.addEventListener('click', () => paraGirisi(yenile, { siparis_id: (sip.find((t) => t.kalan > 0) || sip[0]).s.id }));
  $('#m-sip')?.addEventListener('click', () => yeniTekne({ musteri: x }));
  const plan = sip.flatMap((t) => t.acikTaksit).sort((a, b) => (a.vade || '9999').localeCompare(b.vade || '9999')), gelen = sip.flatMap((t) => t.gelenler).sort((a, b) => b.tarih.localeCompare(a.tarih));
  icerik.innerHTML = `${sip.length ? `<div class="sayilar"><div class="sayi-kutu"><div class="e">Sözleşme</div><b>${sip.some((t) => t.bedel == null) ? 'Girilmedi' : dv(topla(sip, (t) => t.bedel))}</b><div class="a">${sip.length > 1 ? `${sip.length} sipariş` : esc(sip[0].s.model)}</div></div><div class="sayi-kutu"><div class="e">Tahsil edilen</div><b>${sip.some((t) => t.tahsil == null) ? 'Girilmedi' : dv(topla(sip, (t) => t.tahsil))}</b></div>
      <div class="sayi-kutu vurgu"><div class="e">Kalan alacak</div><b>${dv(x.kalan)}</b><div class="a">${x.geciken ? `<span class="gec">${dv(x.geciken)} gecikti</span>` : 'Geciken yok'}</div></div></div>` : `<div class="sayilar"><div class="sayi-kutu"><div class="e">İlgilendiği model</div><b>${esc(r.model || 'Yazılmadı')}</b></div><div class="sayi-kutu"><div class="e">Verilen teklif</div><b>${r.teklif ? dv(r.teklif) : 'Yok'}</b></div><div class="sayi-kutu ${r.takip && r.takip <= bugun() ? 'vurgu' : ''}"><div class="e">Aranacak gün</div><b>${r.takip ? gunAy(r.takip) : 'Seçilmedi'}</b></div></div>
      <div class="kart"><div class="satir" style="flex-wrap:wrap"><span class="esnek" style="min-width:160px">Aşamayı değiştir</span>${['aday', 'teklif', 'sozlesme', 'vazgecti'].map((k) => `<button type="button" class="btn kucuk ${x.asama === k ? '' : 'ikincil'}" data-asama="${k}">${ASAMA[k]}</button>`).join('')}<button type="button" class="btn kucuk ikincil" data-takip="7">1 hafta sonra ara</button></div></div>`}
    <div class="iki"><section><h2 class="bb">${sip.length ? 'Siparişleri' : 'Siparişi'}</h2><div class="liste">${sip.map((t) => `<a class="kalem" href="#/tekne/${t.s.id}"><span class="esnek"><span class="ad">${esc(t.s.ad)}</span><span class="soluk" style="display:block">${esc([t.durum, t.s.teslim_hedefi ? `teslim ${gunAy(t.s.teslim_hedefi, true)}` : 'teslim günü seçilmedi'].join(', '))}</span></span><b class="n">${dv(t.kalan, t.s.para_birimi)}</b></a>`).join('') || '<div class="kalem soluk" style="cursor:default">Henüz sipariş yok. Anlaşınca "Siparişe çevir" ile tekne açılır.</div>'}</div>
        ${sip.length ? `<h2 class="bb" style="margin-top:16px">Bilgilendirme</h2><div class="liste">${bilgiSatirlari(sip.map((t) => bilgiDurumu(t.s)))}</div>` : ''}${plan.length ? `<h2 class="bb" style="margin-top:16px">Beklenen taksitler</h2><div class="liste">${plan.map(planSatir).join('')}</div>` : ''}</section>
      <section>${sip.length ? `<div class="bb-satir"><h2>Cari hareketleri</h2><button type="button" class="metin-btn ic" id="m-pdf">Yalnız hesap dökümü, PDF</button></div>${yolSatiri(yolOzeti(gelen, topla(sip, (t) => Number(t.s.onceden_alinan) || 0)))}<div class="liste">${gelen.map((h) => hareketSatir(h, { teknesiz: sip.length === 1 })).join('')}${sip.filter((t) => Number(t.s.onceden_alinan)).map((t) => `<div class="kalem" style="cursor:default"><span class="esnek"><span class="ad">Önceden alınan</span><span class="soluk" style="display:block">${tTarih(V.h.kesim)} öncesi${sip.length > 1 ? `, ${esc(t.s.ad)}` : ''}</span></span><b class="arti n">+${dv(t.s.onceden_alinan, t.s.para_birimi)}</b></div>`).join('') || (gelen.length ? '' : '<div class="kalem soluk" style="cursor:default">Henüz tahsilat yok.</div>')}</div>` : ''}
        ${r.not || r.adres || r.vergi ? `<h2 class="bb" style="margin-top:${sip.length ? 16 : 0}px">Notlar</h2><div class="kart" style="white-space:pre-line">${esc([r.not, r.adres && `Adres: ${r.adres}`, r.vergi && `Vergi: ${r.vergi}`].filter(Boolean).join('\n'))}</div>` : ''}</section></div>
    ${r._k && !sip.length ? '<div class="dugmeler"><button type="button" class="btn tehlike" id="m-sil">Müşteriyi sil</button></div>' : ''}`;
  baglaSatirlar(icerik, yenile); bilgiBagla(icerik, yenile);
  $('#m-pdf')?.addEventListener('click', async () => { const d = await hesapOzeti(x); if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [d] })) { try { await navigator.share({ files: [d] }); return; } catch (e) { if (e.name === 'AbortError') return; } } indir(d); bildir('Hesap özeti indi'); });
  const yaz = async (d) => { await kayitYaz('musteri:', { ...r, ...d }); yenile(); };
  $$('[data-asama]').forEach((b) => (b.onclick = () => yaz({ asama: b.dataset.asama })));
  $('[data-takip]')?.addEventListener('click', () => yaz({ takip: gunEkle(bugun(), 7) }));
  $('#m-sil')?.addEventListener('click', async () => { if (!confirm(`${x.ad} silinsin mi? Değişiklik geçmişinden geri alabilirsin.`)) return; await kayitSil(r._k); bildir('Silindi'); location.hash = '#/musteriler'; });
}

// Müşteriye verilebilecek hesap özeti: sözleşme, ödemeler, kalan ve taksit günleri. İç maliyet yazmaz.
async function hesapOzeti(x) {
  const { Pdf, A4 } = await import('./pdf.js');
  let resim = null;
  try { const r = await fetch('icons/logo-siparis.jpg'); if (r.ok) resim = { en: 270, boy: 477, veri: new Uint8Array(await r.arrayBuffer()) }; } catch { /* logosuz da olur */ }
  const p = new Pdf({ baslik: `Hesap özeti, ${x.ad}`, resim }), K = 40, EN = A4.en - 2 * K, ALT = A4.boy - 50, LAC = '#0E2A3C', SOLUK = '#536371';
  let y = 0;
  const yeniSayfa = () => { p.sayfa(); y = 44; };
  p.sayfa();
  if (resim) p.resimKoy(A4.en - K - 38, 34, 38, 38 * 477 / 270);
  p.yaz(K, 58, 'Hesap özeti', 20, { kalin: true, r: LAC }); p.yaz(K, 79, x.ad, 13, { kalin: true }); p.yaz(K, 96, gunAy(bugun(), true), 11, { r: SOLUK });
  y = 122;
  const satir = (h, { bas = false, kalin = bas } = {}) => {
    const gen = [92, EN - 92 - 120 - 110, 120, 110], m = h.map((v, i) => p.satirlar(v ?? '', gen[i] - 12, 10, kalin)), b = Math.max(...m.map((s) => s.length)) * 13 + 8;
    if (y + b > ALT) yeniSayfa();
    if (bas) p.dolgu(K, y, EN, b, LAC);
    let k = K;
    h.forEach((_, i) => { p.cerceve(k, y, gen[i], b, bas ? LAC : '#B9C6D0'); m[i].forEach((s, j) => p.yaz(i > 1 ? k + gen[i] - 6 : k + 6, y + 14.5 + j * 13, s, 10, { kalin, r: bas ? '#FFFFFF' : '#14222E', sag: i > 1 })); k += gen[i]; });
    y += b;
  };
  for (const t of x.ozet) {
    const d = t.s.para_birimi, once = Number(t.s.onceden_alinan) || 0;
    if (y > ALT - 120) yeniSayfa();
    p.yaz(K, y + 12, t.s.ad, 13, { kalin: true, r: LAC }); y += 20;
    satir(['Tarih', 'Açıklama', 'Ödenen', 'Kalan'], { bas: true });
    let kalan = t.bedel ?? (t.kalan + (t.tahsil || t.yeni || 0));
    satir(['', t.bedel != null ? 'Sözleşme bedeli' : 'Başlangıç borcu', '', dv(kalan, d)], { kalin: true });
    if (once && t.bedel != null) { kalan -= once; satir([`${tTarih(V.h.kesim)} öncesi`, 'Alınan ödemeler', dv(once, d), dv(kalan, d)]); }
    for (const h of [...t.gelenler].reverse()) { const e = harEUR(h) ?? 0; kalan -= e; satir([tTarih(h.tarih), h.doviz === 'EUR' ? 'Ödeme' : `Ödeme, ${dv(h.tutar, h.doviz)}. ${alinanKur(h)}`, dv(e, d), dv(kalan, d)]); }
    satir(['', 'Kalan borç', '', dv(t.kalan, d)], { kalin: true });
    if (t.acikTaksit.length) {
      y += 10; if (y > ALT - 60) yeniSayfa();
      p.yaz(K, y + 10, 'Ödeme günleri', 11, { kalin: true, r: LAC }); y += 16;
      for (const q of t.acikTaksit) satir([q.vade ? tTarih(q.vade) : 'Belirlenecek', q.vade && q.vade < bugun() ? `${q.kalem}, günü geçti` : q.kalem, '', dv(q._kalan, q.doviz)]);
    }
    y += 22;
  }
  p.sayfalar.forEach((s, i) => { p.s = s; p.yaz(K, A4.boy - 24, 'Barbossa Marine & Yacht', 9, { r: SOLUK }); p.yaz(A4.en - K, A4.boy - 24, `${i + 1} / ${p.sayfalar.length}`, 9, { r: SOLUK, sag: true }); });
  const t = new Date(), iki = (n) => String(n).padStart(2, '0');
  const b = p.blob();
  return new File([b], `Hesap_ozeti_${dosyaMetni(x.ad)}_${bugun()}_${iki(t.getHours())}${iki(t.getMinutes())}.pdf`, { type: b.type });
}
