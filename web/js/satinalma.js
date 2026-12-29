// Barbossa ERP - satınalma: siparişi yaz, satınalmacıya gönder, geleni işle, ödemesini gir
import { sb, D, $, $$, icerik, esc, adetFmt, baslik, bekci, gezinti, bildir, hataVarsa, modal, sayiOku, sayiYaz, trKucuk, indir } from './ortak.js';
import { V, yukle, ekKalem, bugun, gunAy, tTarih, dv, eurDeger, gunEUR, gunKur, kurYaz, topla, sipAd, sipKodlari, kalemAnahtar, sonFiyatlar, ayar, DOVIZLER, SIMGE } from './veri.js';
import { formModal, parcaliOdeme, hareketSatir, baglaSatirlar } from './formlar.js';

const DURUM = { taslak: ['Taslak', ''], verildi: ['Sipariş verildi', 'bilgi'], kismi: ['Bir kısmı geldi', 'uyari'], geldi: ['Geldi', 'tamam'] };
const PIYASA = 'Piyasadan';
const yuv = (n) => Math.round(n * 100) / 100;
const sade = (s) => trKucuk(s).replace(/[ışçğüöâî]/g, (c) => ({ ı: 'i', ş: 's', ç: 'c', ğ: 'g', ü: 'u', ö: 'o', â: 'a', î: 'i' }[c]));
const tekneAdi = (id) => (id ? sipAd(id) : 'Genel');
const mik = (m) => [adetFmt(m.miktar), m.birim].filter(Boolean).join(' ');

export function alimSatir(a, tekneli = true) {
  const [ad, sinif] = DURUM[a.durum];
  const para = a.taslak || !a.toplam ? '' : a.kalan < 0.01 ? `${dv(a.toplam)} ödendi` : a.odenen ? `${dv(a.kalan)} kaldı` : dv(a.toplam);
  return `<a class="kalem" href="${a.taslak ? `#/satinalma?kod=${a.kod}` : `#/satinalma/${a.kod}`}" style="color:inherit;text-decoration:none"><span class="esnek"><span class="ad">${esc([tekneli ? tekneAdi(a.tekne) : '', a.tedarikciler.join(', ')].filter(Boolean).join(', '))}</span>
    <span class="soluk" style="display:block">${gunAy(a.tarih)}, ${a.kalemler.length} kalem, ${a.kod}</span></span><span class="sag"><span class="rozet ${sinif}">${ad}</span>${para ? `<span class="n soluk" style="display:block;margin-top:3px">${para}</span>` : ''}</span></a>`;
}

// ------------------------------------------------------------------ alınabilecekler listesi
async function kaynakYukle(tekne) {
  const s = V.siparisler.find((x) => x.id === tekne);
  const sayfa = s ? s.sayfa_id : D.sayfalar.find((x) => x.tur === 'genel')?.id;
  const r = sayfa ? await sb.from('kalemler').select('*').eq('sayfa_id', sayfa).order('sira').order('id') : { data: [] };
  hataVarsa(r.error);
  const grup = new Map(D.gruplar.map((g) => [g.id, g.ad])), fiyat = sonFiyatlar();
  const l = r.data.map((k) => ({ a: kalemAnahtar(k), urun: k.urun, ek: ekKalem(k), ayr: [k.aciklama.split(/\s*·\s*Bölüm:/)[0].replace(/^Bölüm:.*/, '').replace(/^\[[^\]]*\]\s*(·\s*)?/, ''), k.tedarikci_kodu].filter(Boolean).join(', '), yer: k.aciklama.match(/Bölüm:\s*(.+)$/)?.[1] || '',
    tedarikci: k.tedarikci, miktar: k.adet, birim: k.birim, grup: grup.get(k.grup_id) || 'Donanım', bolum: s ? 'Donanım' : 'Genel' }));
  if (s) {
    for (const m of V.maliyet) {
      if (m.kapsam === 'tekne' && m.siparis_id === s.id && m.bolum !== 'İşçilik' && m.birim !== 'dahil' && (m.plan_toplam == null || Number(m.plan_toplam) !== 0))
        l.push({ a: 't:' + m.urun, urun: m.urun, ayr: m.marka, yer: m.sistem, tedarikci: m.tedarikci, miktar: m.miktar, birim: m.birim, grup: m.bolum === 'Motor Bileşenleri' ? 'Motor ve tahrik' : m.bolum === 'Genel Elektrik' ? 'Motor elektriği' : m.bolum || 'Diğer', bolum: 'Motor, tahrik ve elektrik', fiyat: eurDeger(m.plan_birim, m.doviz) });
      if (m.kapsam === 'kabuk' && m.model === s.model) l.push({ a: 'b:' + m.id, urun: m.urun, ayr: m.marka, yer: m.sistem, tedarikci: m.tedarikci, miktar: m.miktar, birim: m.birim, grup: 'Kabuk malzemesi', bolum: 'Kabuk malzemesi', fiyat: eurDeger(m.plan_birim, m.doviz) });
    }
  }
  for (const k of l) { if (fiyat.has(k.a)) k.fiyat = fiyat.get(k.a); if (k.fiyat != null) k.fiyat = yuv(k.fiyat); }
  return l;
}
const satirYap = (k) => ({ a: k.a, urun: k.urun, ayr: k.ayr || '', tedarikci: k.tedarikci || '', miktar: k.miktar ?? null, birim: k.birim || '', fiyat: k.fiyat ?? null, bolum: k.bolum });

// Yazılmakta olan yeni siparişler bu cihazda kendiliğinden saklanır (tekne başına bir tane)
const YEREL = 'barbossa-siparis';
const yerel = (() => { try { return JSON.parse(localStorage.getItem(YEREL)) || {}; } catch { return {}; } })();
yerel.yeni = yerel.yeni || {};
const sakla = () => { try { localStorage.setItem(YEREL, JSON.stringify(yerel)); } catch { /* saklanamadı: ekranda duruyor */ } };

// ------------------------------------------------------------------ sipariş yaz
export async function gorSiparisYaz(q) {
  const gecerli = bekci(), p = new URLSearchParams(q || ''), kod = p.get('kod');
  baslik(kod ? 'Siparişi düzenle' : 'Yeni sipariş', { geri: !!kod, alt: kod ? esc(kod) : 'Kalemleri seç, siparişi oluştur. Göndermek isteğe bağlı.', eylem: '<a class="btn ikincil" href="#/satinalma/siparisler">Verilen siparişler</a>' });
  await yukle();
  if (!gecerli()) return;
  let E;
  if (kod) {
    const a = V.alim.find((x) => x.kod === kod);
    if (!a) { icerik.innerHTML = '<div class="bos">Sipariş bulunamadı.</div>'; return; }
    E = { kod, taslak: a.taslak, tekne: a.tekne || 0, not: a.not, satirlar: a.kalemler.map((m) => ({ id: m.id, geldi: m.hazir != null, a: m.sistem, urun: m.urun, ayr: m.marka, tedarikci: m.tedarikci, miktar: m.miktar, birim: m.birim, fiyat: m.plan_birim, bolum: m.bolum })) };
  } else {
    let t = p.has('tekne') ? Number(p.get('tekne')) : yerel.tekne ?? V.siparisler[0]?.id ?? 0;
    if (t && !V.siparisler.some((s) => s.id === t)) t = V.siparisler[0]?.id ?? 0;
    yerel.tekne = t;
    E = yerel.yeni[t] = yerel.yeni[t] || { kod: null, tekne: t, satirlar: [], not: '' };
    sakla();
  }
  const kaynak = await kaynakYukle(E.tekne);
  if (!gecerli()) return;
  const degisti = () => { if (!E.kod) sakla(); };

  // Bu tekne için daha önce verilenler
  const once = new Map();
  for (const a of V.alim) if (!a.taslak && (a.tekne || 0) === E.tekne && a.kod !== E.kod) for (const m of a.kalemler) if (m.sistem && once.get(m.sistem) !== 'geldi') once.set(m.sistem, m.hazir != null ? 'geldi' : 'verildi');

  const gruplar = [...new Set(kaynak.map((k) => k.grup))], tedler = [...new Set(kaynak.map((k) => k.tedarikci).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr'));
  icerik.innerHTML = `<div class="siparis-sayfa">
    ${E.kod ? `<p style="margin:0 0 14px"><b>${esc(tekneAdi(E.tekne))}</b> için</p>` : `<div class="sekmeler" role="group" aria-label="Tekne">${[...V.siparisler.map((s) => [s.id, s.ad]), [0, 'Genel']].map(([id, ad]) => `<button type="button" data-tekne="${id}" aria-pressed="${id === E.tekne}">${esc(ad)}${id !== E.tekne && yerel.yeni[id]?.satirlar.length ? ` (${yerel.yeni[id].satirlar.length})` : ''}</button>`).join('')}</div>`}
    <div class="iki">
      <section class="genisce"><div class="bb-satir"><h2>Alınacaklar</h2></div><div class="kutu dolgu">
        ${kaynak.length ? `<div class="ikili-alan"><div><label for="ara" style="margin-top:0">Ara</label><input id="ara" type="search" autocomplete="off" placeholder="Kalem ya da tedarikçi"></div>
          <div class="ara-grup"><label for="grup" style="margin-top:0">Göster</label><select id="grup"><option value="">Hepsi</option><optgroup label="Bölüm">${gruplar.map((g) => `<option value="g:${esc(g)}">${esc(g)}</option>`).join('')}</optgroup><optgroup label="Tedarikçi">${tedler.map((t) => `<option value="t:${esc(t)}">${esc(t)}</option>`).join('')}<option value="t:">Tedarikçisi yazılmamış</option></optgroup></select></div></div>
          <div class="satir"><span class="esnek soluk" id="sayac"></span><button type="button" class="metin-btn" id="hepsi">Hepsini seç</button></div><div id="liste"></div>`
    : `<p class="soluk" style="margin:0 0 12px">${E.tekne ? 'Bu teknenin malzeme listesi henüz yok.' : 'Ortak kullanılan malzeme için hazır liste yok.'} Ürünleri aşağıdan tek tek ekleyebilirsin.</p>`}
        <button type="button" class="btn ikincil" id="yeni-urun" style="margin-top:14px">Listede olmayan ürün ekle</button></div></section>
      <section id="sip-panel"><div class="ic"><div class="bb-satir"><h2>Sipariş</h2><button type="button" class="btn ikincil kucuk sip-kapat" id="sip-kapat">Listeye dön</button></div><div class="kutu dolgu" id="siparis"></div></div></section>
    </div></div>
    <div id="sip-bar" hidden><button type="button" class="btn tam" id="sip-ac"></button></div>`;

  // --- sol liste
  const gorunen = () => {
    const kel = sade($('#ara').value).split(/\s+/).filter(Boolean), g = $('#grup').value;
    return kaynak.filter((k) => (!g || (g[0] === 'g' ? k.grup === g.slice(2) : (k.tedarikci || '') === g.slice(2))) && kel.every((w) => (k._ara = k._ara || sade(`${k.urun} ${k.ayr} ${k.tedarikci} ${k.grup} ${k.yer} ${k.a}`)).includes(w)));
  };
  const listeCiz = () => {
    const l = gorunen(), sec = new Set(E.satirlar.map((x) => x.a));
    let son = null;
    $('#liste').innerHTML = l.map((k) => {
      const bas = k.grup !== son && gruplar.length > 1 ? `<h3 style="margin:16px 0 2px">${esc(k.grup)}</h3>` : '';
      son = k.grup;
      const o = once.get(k.a);
      return `${bas}<label class="secim"><input type="checkbox" data-a="${esc(k.a)}" ${sec.has(k.a) ? 'checked' : ''}><span class="esnek">${esc(k.urun)}${k.ayr || k.tedarikci ? `<span class="soluk">${esc([k.ayr, k.tedarikci].filter(Boolean).join(' · '))}</span>` : ''}</span>${o ? `<span class="rozet ${o === 'geldi' ? 'tamam' : 'bilgi'}">${o === 'geldi' ? 'Geldi' : 'Verildi'}</span>` : k.ek ? `<span class="rozet">${k.ek}</span>` : ''}<span class="mik">${esc(mik(k))}</span></label>`;
    }).join('') || '<div class="bos">Bulunamadı. Listede yoksa aşağıdan ekle.</div>';
    const secilmemis = l.filter((k) => !sec.has(k.a) && !once.has(k.a) && !k.ek); // yedek ve opsiyoneller topluca seçilmez
    $('#sayac').textContent = `${l.length} kalem`;
    $('#hepsi').hidden = !secilmemis.length;
    $('#hepsi').textContent = `${l.length === kaynak.length ? 'Hepsini' : 'Görünenleri'} seç (${secilmemis.length})`;
    $('#hepsi').onclick = () => { E.satirlar.push(...secilmemis.map(satirYap)); degisti(); listeCiz(); sagCiz(); };
    $$('[data-a]').forEach((c) => (c.onchange = () => {
      const i = E.satirlar.findIndex((x) => x.a === c.dataset.a);
      if (c.checked && i < 0) E.satirlar.push(satirYap(kaynak.find((k) => k.a === c.dataset.a)));
      if (!c.checked && i >= 0) {
        if (E.satirlar[i].geldi) { c.checked = true; return bildir('Bu kalem geldi; siparişten çıkarılamaz', true); }
        E.satirlar.splice(i, 1);
      }
      degisti(); sagCiz();
    }));
  };
  if (kaynak.length) { $('#ara').oninput = listeCiz; $('#grup').onchange = listeCiz; listeCiz(); }

  // --- sağ: sipariş
  const toplam = () => {
    const fiyatli = E.satirlar.filter((x) => x.fiyat != null && x.miktar != null), el = $('#sip-toplam');
    if (el) el.innerHTML = fiyatli.length ? `<span class="esnek">Beklenen tutar${fiyatli.length < E.satirlar.length ? `, ${fiyatli.length} fiyatlı kalem` : ''}</span><b class="n">${dv(topla(fiyatli, (x) => x.fiyat * x.miktar))}</b>` : '';
  };
  const sagCiz = () => {
    const n = E.satirlar.length, g = new Map();
    E.satirlar.forEach((x, i) => { const t = x.tedarikci || PIYASA; if (!g.has(t)) g.set(t, []); g.get(t).push([x, i]); });
    const sirali = [...g].sort((a, b) => (a[0] === PIYASA) - (b[0] === PIYASA));
    $('#sip-bar').hidden = !n;
    $('#sip-ac').textContent = `${n} kalem seçildi, siparişi gör`;
    if (!n) $('#sip-panel').classList.remove('acik');
    $('#siparis').innerHTML = !n ? '<p class="soluk" style="margin:0">Listeden kalem seç. Seçtiklerin tedarikçiye göre burada toplanır.</p>' : `
      <div class="soluk">${esc(tekneAdi(E.tekne))} için, ${gunAy(E.kod ? V.alim.find((a) => a.kod === E.kod).tarih : bugun(), true)}</div>
      ${sirali.map(([t, l]) => `<div class="sip-grup"><h3>${esc(t)}</h3><div class="sip-baslik"><span>Ürün</span><span>Miktar</span><span>Birim €</span><span></span></div>
        ${l.map(([x, i]) => `<div class="sip-satir"><button type="button" class="satir-ac" data-duz="${i}" style="border:0;background:none;padding:0;text-align:left"><b style="font-weight:500">${esc(x.urun)}</b>${x.ayr ? `<span class="soluk" style="display:block">${esc(x.ayr)}</span>` : ''}</button>
          <input data-mik="${i}" inputmode="decimal" value="${esc(sayiYaz(x.miktar))}" aria-label="${esc(x.urun)}, miktar${x.birim ? ` (${esc(x.birim)})` : ''}" title="${esc(x.birim)}" ${x.geldi ? 'disabled' : ''}>
          <input data-fiy="${i}" inputmode="decimal" value="${esc(sayiYaz(x.fiyat))}" aria-label="${esc(x.urun)}, birim fiyat euro" ${x.geldi ? 'disabled' : ''}>
          ${x.geldi ? '<span></span>' : `<button type="button" class="kaldir" data-kal="${i}" aria-label="${esc(x.urun)} çıkar">×</button>`}</div>`).join('')}</div>`).join('')}
      <div class="satir" id="sip-toplam" style="margin-top:12px"></div>
      <label for="sip-not">Satınalmacıya not</label><textarea id="sip-not" rows="2" placeholder="Örnek: Bu markayı bulamazsan önce bana sor">${esc(E.not)}</textarea>
      <div class="dugmeler"><button type="button" class="btn" id="gonder">${E.kod && !E.taslak ? 'Değişiklikleri kaydet' : 'Sipariş oluştur'}</button>${!E.kod || E.taslak ? '<button type="button" class="btn ikincil" id="taslak">Taslak kaydet</button>' : ''}
        ${E.kod ? '' : '<button type="button" class="metin-btn" id="temizle">Temizle</button>'}</div>
      <p class="soluk" style="margin:14px 0 0">Göndermek istersen, oluşturduktan sonra "Gönder" düğmesi WhatsApp ya da e-postayı sorar. Mal gelince tutarı ${E.tekne ? 'bu teknenin' : 'ortak giderin'} maliyetine işlenir.</p>`;
    toplam();
    if (!n) return;
    $$('[data-mik]').forEach((el) => (el.oninput = () => { E.satirlar[el.dataset.mik].miktar = sayiOku(el.value); degisti(); toplam(); }));
    $$('[data-fiy]').forEach((el) => (el.oninput = () => { E.satirlar[el.dataset.fiy].fiyat = sayiOku(el.value); degisti(); toplam(); }));
    $$('[data-kal]').forEach((b) => (b.onclick = () => { E.satirlar.splice(Number(b.dataset.kal), 1); degisti(); sagCiz(); if (kaynak.length) listeCiz(); }));
    $$('[data-duz]').forEach((b) => (b.onclick = () => urunFormu(E.satirlar[b.dataset.duz])));
    $('#sip-not').oninput = (e) => { E.not = e.target.value; degisti(); };
    $('#gonder').onclick = (e) => bitir(e.target, false);
    $('#taslak')?.addEventListener('click', (e) => bitir(e.target, true));
    $('#temizle')?.addEventListener('click', () => { if (!confirm('Seçtiklerin silinsin mi?')) return; E.satirlar = []; E.not = ''; degisti(); sagCiz(); if (kaynak.length) listeCiz(); });
  };
  const urunFormu = (x) => {
    if (x?.geldi) return;
    formModal(x ? x.urun : 'Listede olmayan ürün', [
      { k: 'urun', l: 'Ürün', zorunlu: true }, { k: 'ayr', l: 'Ölçü, marka ya da kod' },
      { k: 'miktar', l: 'Miktar', t: 'sayi', yan: true, zorunlu: true }, { k: 'birim', l: 'Birim' },
      { k: 'tedarikci', l: 'Tedarikçi (boşsa piyasadan)', yan: true }, { k: 'fiyat', l: 'Birim fiyat (€)', t: 'sayi' },
      { k: 'bolum', l: 'Maliyette nereye yazılsın', t: 'secim', s: (E.tekne ? ['Donanım', 'Motor, tahrik ve elektrik', 'Kabuk malzemesi', 'Diğer'] : ['Genel']).map((b) => [b, b]) },
    ], x || { miktar: 1, birim: 'adet', bolum: E.tekne ? 'Donanım' : 'Genel' }, async (y) => {
      if (x) Object.assign(x, y); else E.satirlar.push({ a: '', ...y });
      degisti(); sagCiz();
    }, null, { dugme: x ? 'Tamam' : 'Siparişe ekle' });
  };
  const bitir = async (dugme, taslak) => {
    const eksik = E.satirlar.findIndex((x) => !(x.miktar > 0));
    if (!taslak && eksik >= 0) { bildir(`Miktarı yaz: ${E.satirlar[eksik].urun}`, true); $(`[data-mik="${eksik}"]`).focus(); return; }
    dugme.disabled = true;
    try {
      const yeniKod = await siparisKaydet(E, taslak);
      if (!E.kod) { delete yerel.yeni[E.tekne]; sakla(); }
      if (taslak) { bildir('Taslak kaydedildi'); location.hash = '#/satinalma/siparisler'; return; }
      bildir(!E.kod || E.taslak ? 'Sipariş oluşturuldu' : 'Değişiklikler kaydedildi');
      location.hash = `#/satinalma/${yeniKod}`;
    } catch { dugme.disabled = false; }
  };
  sagCiz();
  $('[data-tekne][aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  $('#yeni-urun').onclick = () => urunFormu(null);
  $('#sip-ac').onclick = () => $('#sip-panel').classList.add('acik');
  $('#sip-kapat').onclick = () => $('#sip-panel').classList.remove('acik');
  $('#sip-panel').onclick = (e) => { if (e.target.id === 'sip-panel') e.target.classList.remove('acik'); };
  $$('[data-tekne]').forEach((b) => (b.onclick = () => { const h = `#/satinalma?tekne=${b.dataset.tekne}`; history.replaceState(null, '', h); gezinti.no++; gorSiparisYaz(h.split('?')[1]); }));
}

// Yalnız değişen satırlar yazılır; gelen mal ve ödeme bilgisine dokunulmaz
async function siparisKaydet(E, taslak) {
  let kod = E.kod;
  if (!kod) {
    await yukle(); // öteki cihazda verilmiş numarayı da gör
    const g = bugun(), on = `S${g.slice(2, 4)}${g.slice(5, 7)}${g.slice(8, 10)}-`;
    const kullanilan = [...V.alim.map((a) => a.kod), ...V.hareket.flatMap((h) => sipKodlari(h.notlar))].filter((k) => k.startsWith(on)).map((k) => Number(k.split('-')[1]));
    kod = on + (Math.max(0, ...kullanilan) + 1);
  }
  const satirlar = E.satirlar.map((x, i) => ({ id: x.id, kapsam: 'satinalma', siparis_id: E.tekne || null, model: taslak ? 'taslak' : '', kod, sistem: x.a || '', bolum: x.bolum || 'Diğer', urun: x.urun, marka: x.ayr || '', tedarikci: x.tedarikci || '',
    miktar: x.miktar ?? null, birim: x.birim || '', plan_birim: x.fiyat ?? null, plan_toplam: x.fiyat != null && x.miktar != null ? yuv(x.fiyat * x.miktar) : null, doviz: 'EUR', notlar: i ? '' : E.not.trim(), sira: i + 1 }));
  const eski = V.maliyet.filter((m) => m.kapsam === 'satinalma' && m.kod === kod && m.sistem !== 'fis');
  const yeni = satirlar.filter((s) => !s.id).map(({ id, ...s }) => s);
  satirlar.forEach((s) => { if (s.id) delete s.doviz; }); // gelen kalemin para birimi korunur
  const degisen = satirlar.filter((s) => s.id && Object.keys(s).some((k) => (eski.find((m) => m.id === s.id)?.[k] ?? null) !== (s[k] ?? null)));
  const silinen = eski.filter((m) => m.hazir == null && !satirlar.some((s) => s.id === m.id)).map((m) => m.id);
  if (yeni.length) hataVarsa((await sb.from('maliyet_kalemleri').insert(yeni)).error);
  (await Promise.all(degisen.map(({ id, ...s }) => sb.from('maliyet_kalemleri').update(s).eq('id', id)))).forEach((r) => hataVarsa(r.error));
  if (silinen.length) hataVarsa((await sb.from('maliyet_kalemleri').delete().in('id', silinen)).error);
  return kod;
}

// ------------------------------------------------------------------ siparişi gönder: WhatsApp ya da e-posta; metin, PDF, Excel, CSV
const gruplu = (a) => {
  const g = new Map();
  for (const m of a.satirlar) { const t = m.tedarikci || PIYASA; if (!g.has(t)) g.set(t, []); g.get(t).push(m); }
  return [...g].sort((x, y) => (x[0] === PIYASA) - (y[0] === PIYASA));
};
const telDuzelt = (t) => { const s = String(t || '').replace(/\D/g, '').replace(/^00/, ''); return s.startsWith('0') ? '9' + s : s.length === 10 && s[0] === '5' ? '90' + s : s; };
async function kopyala(metin, mesaj = 'Metin kopyalandı') {
  try { await navigator.clipboard.writeText(metin); bildir(mesaj); }
  catch { modal(`<h2>Sipariş metni</h2><textarea rows="14" readonly>${esc(metin)}</textarea><div class="dugmeler"><button class="btn ikincil" data-kapat>Kapat</button></div>`, (m) => $('textarea', m).select()); }
}

const DOSYA = [['pdf', 'PDF', 'Excel görünümünde tablo'], ['xlsx', 'Excel', 'Açılıp düzenlenebilir'], ['csv', 'CSV', 'Başka programa aktarmak için']];
async function gonderPenceresi(a) {
  const F = await import('./siparisdosya.js'); // metin ve dosyaların hiçbirinde fiyat yok
  const e = encodeURIComponent, konu = `Sipariş ${a.kod}, ${tekneAdi(a.tekne)}`, telefon = matchMedia('(pointer: coarse)').matches;
  const tel = telDuzelt(ayar('satinalmaci_tel')), posta = (ayar('satinalmaci_eposta') || '').replace(/[\s<>"?&]/g, '');
  const metin = F.siparisMetni(a), duzMetin = F.siparisMetni(a, false);
  // Adrese sığmayacak kadar uzun liste panoya kopyalanır, mesaj boş açılır
  const yol = (tam, bos, sinir) => (tam.length <= sinir ? [tam, false] : [bos, true]);
  const wa = yol(telefon && metin.length > 2000 ? `whatsapp://send?${tel ? `phone=${tel}&` : ''}text=${e(metin)}` : `https://wa.me/${tel}?text=${e(metin)}`, tel ? `https://wa.me/${tel}` : 'https://web.whatsapp.com/', telefon ? 1e5 : 7000);
  const mail = yol(`mailto:${posta}?subject=${e(konu)}&body=${e(duzMetin.replace(/\n/g, '\r\n'))}`, `mailto:${posta}?subject=${e(konu)}`, telefon ? 1e5 : 1900);
  const gmail = yol(`https://mail.google.com/mail/?view=cm&fs=1&to=${e(posta)}&su=${e(konu)}&body=${e(duzMetin)}`, `https://mail.google.com/mail/?view=cm&fs=1&to=${e(posta)}&su=${e(konu)}`, 7000);
  const bag = ([h, uzun], ad, sinif, dis) => `<a class="btn ${sinif}" href="${esc(h)}" ${dis ? 'target="_blank" rel="noopener"' : ''} ${uzun ? 'data-uzun' : ''}>${ad}</a>`;
  modal(`<h2>Siparişi gönder</h2><p class="soluk" style="margin:0">${esc(a.kod)}, ${esc(tekneAdi(a.tekne))}. Mesajda ve dosyalarda fiyat yazmaz.</p>
    <h3>Mesaj olarak</h3><div class="dugmeler" style="margin-top:0">${bag(wa, 'WhatsApp', '', true)}${bag(mail, 'E-posta', 'ikincil')}${telefon ? '' : bag(gmail, 'Gmail', 'ikincil', true)}<button type="button" class="btn ikincil" id="g-kopya">Kopyala</button></div>
    <h3>Dosya olarak</h3><div class="liste">${DOSYA.map(([k, ad, not]) => `<div class="kalem" style="cursor:default"><span class="esnek"><span class="ad">${ad}</span><span class="soluk" style="display:block">${not}</span></span>
      <button type="button" class="btn kucuk" data-paylas="${k}" hidden>Paylaş</button><button type="button" class="btn ikincil kucuk" data-indir="${k}" disabled>İndir</button></div>`).join('')}</div>
    <p class="soluk" id="g-ipucu" style="margin:10px 0 0">Dosyalar hazırlanıyor…</p>
    <div class="dugmeler"><button type="button" class="btn ikincil" data-kapat>Kapat</button></div>`, async (m) => {
    $('#g-kopya', m).onclick = () => kopyala(duzMetin);
    $$('[data-uzun]', m).forEach((b) => b.addEventListener('click', () => kopyala(duzMetin, 'Liste uzun olduğu için metin kopyalandı. Açılan mesaja yapıştır.')));
    // Dosyalar baştan hazırlanır; paylaşma menüsü ancak dokunur dokunmaz açılabiliyor
    const hazir = {};
    await Promise.all([['pdf', F.siparisPdf], ['xlsx', F.siparisExcel], ['csv', F.siparisCsv]].map(async ([k, f]) => { try { hazir[k] = await f(a); } catch (x) { console.error(x); } }));
    const olur = (k) => { try { return !!hazir[k] && !!navigator.share && !!navigator.canShare?.({ files: [hazir[k]] }); } catch { return false; } };
    for (const [k] of DOSYA) {
      const p = $(`[data-paylas="${k}"]`, m), i = $(`[data-indir="${k}"]`, m);
      if (!hazir[k]) { i.textContent = 'Hazırlanamadı'; continue; }
      p.hidden = !olur(k); i.disabled = false;
      p.onclick = async () => { try { await navigator.share({ files: [hazir[k]], title: konu }); } catch (x) { if (x.name !== 'AbortError') bildir('Paylaşılamadı. İndir düğmesini kullan.', true); } };
      i.onclick = () => { indir(hazir[k]); bildir('İndirildi'); };
    }
    $('#g-ipucu', m).textContent = !olur('pdf') ? 'Dosyayı indir, sonra yukarıdan açtığın WhatsApp ya da e-posta mesajına ekle.'
      : `Paylaş deyince WhatsApp'ı ya da e-postayı seçersin, dosya eklenmiş gelir.${olur('xlsx') ? '' : ' Excel bu cihazda doğrudan paylaşılmıyor: İndir, sonra mesaja dosya olarak ekle.'}`;
  });
}

// ------------------------------------------------------------------ verilen siparişler
let suzgec = 'acik';
export async function gorSiparisler() {
  const gecerli = bekci();
  baslik('Verilen siparişler', { eylem: '<a class="btn" href="#/satinalma">Sipariş yaz</a>' });
  await yukle();
  if (!gecerli()) return;
  const ciz = () => {
    const say = { acik: V.alim.filter((a) => !a.bitti), biten: V.alim.filter((a) => a.bitti), hepsi: V.alim };
    const l = say[suzgec];
    icerik.innerHTML = `<div class="sekmeler" role="group" aria-label="Süzgeç">${[['acik', 'Açık'], ['biten', 'Biten'], ['hepsi', 'Hepsi']].map(([k, a]) => `<button type="button" data-suz="${k}" aria-pressed="${k === suzgec}">${a} (${say[k].length})</button>`).join('')}</div>
      ${l.length ? `<div class="liste">${l.map((a) => alimSatir(a)).join('')}</div>` : `<div class="kutu dolgu soluk">${suzgec === 'biten' ? 'Gelip ödemesi biten sipariş yok.' : 'Açık sipariş yok.'}</div>`}`;
    $$('[data-suz]').forEach((b) => (b.onclick = () => { suzgec = b.dataset.suz; ciz(); }));
  };
  ciz();
}

// ------------------------------------------------------------------ tek sipariş: gelen mal ve ödeme
export async function gorSiparis(kod) {
  const gecerli = bekci();
  if (!$('#altbaslik').textContent.includes(kod)) baslik('Sipariş', { alt: esc(kod) });
  await yukle();
  if (!gecerli()) return;
  const a = V.alim.find((x) => x.kod === kod);
  if (!a) { baslik('Sipariş'); icerik.innerHTML = '<div class="bos">Sipariş bulunamadı. <a href="#/satinalma/siparisler">Siparişlere dön</a></div>'; return; }
  if (a.taslak) { location.replace(`#/satinalma?kod=${kod}`); return; }
  const yenile = () => gorSiparis(kod);
  baslik(`${tekneAdi(a.tekne)} siparişi`, { alt: `${gunAy(a.tarih, true)}, ${a.kalemler.length} kalem, ${a.kod} <span class="rozet ${DURUM[a.durum][1]}">${DURUM[a.durum][0]}</span>`,
    eylem: `<a class="btn ikincil" href="#/satinalma?kod=${kod}">Düzenle</a><button type="button" class="btn" id="gonder-ac">Gönder</button>` });
  $('#gonder-ac').onclick = () => gonderPenceresi(a);
  const duzelt = new Set();
  const ciz = () => {
    icerik.innerHTML = `${a.not ? `<div class="ipucu" style="margin-bottom:14px"><b>Not:</b> ${esc(a.not)}</div>` : ''}
      ${gruplu(a).map(([t, l], i) => grupHtml(t, l, i, duzelt.has(t))).join('')}
      <section class="bolum"><h2>Ödeme</h2><div class="kutu dolgu"><div class="para-ust">
          <div><div class="soluk">Tutar</div><div class="orta">${a.toplam ? dv(a.toplam) : 'Fiyat yok'}</div></div>
          <div><div class="soluk">Ödenen</div><div class="orta">${dv(a.odenen)}</div></div>
          <div><div class="soluk">Kalan</div><div class="orta">${dv(a.kalan)}</div></div></div>
        ${a.fiyatsiz ? `<div class="soluk" style="margin-top:6px">${a.fiyatsiz} kalemin fiyatı henüz yok.</div>` : ''}
        ${a.kalan >= 0.01 ? `<label for="vade">Kalan ne zaman ödenecek</label><input id="vade" type="date" value="${esc(a.vade || '')}" style="max-width:220px"><div class="soluk">Gün yazılırsa nakit planına girer.</div>` : ''}
        <div class="dugmeler"><button type="button" class="btn" id="ode">Ödeme gir</button></div></div>
        ${a.odemeler.length ? `<div class="liste" style="margin-top:12px">${a.odemeler.map((h) => hareketSatir(h, { teknesiz: true })).join('')}</div>` : ''}</section>
      <div class="dugmeler"><button type="button" class="btn ikincil" id="kopya">Başka tekne için de yaz</button><button type="button" class="btn tehlike" id="sil">Siparişi sil</button></div>`;
    baglaSatirlar(icerik, yenile);
    gruplu(a).forEach(([t, l], i) => grupBagla(a, t, l, i, yenile, () => { duzelt.add(t); ciz(); }));
    $('#ode').onclick = () => siparisOdemesi(a, a.tedarikciler.filter((t) => t !== PIYASA).join(', ') || PIYASA, kalanParcalar(a), yenile);
    $('#vade')?.addEventListener('change', async (e) => {
      hataVarsa((await sb.from('maliyet_kalemleri').update({ odeme_gunu: e.target.value || null }).eq('kapsam', 'satinalma').eq('kod', kod)).error);
      bildir('Kaydedildi'); yenile();
    });
    $('#kopya').onclick = () => tekneyeKopyala(a);
    $('#sil').onclick = async () => {
      if (a.odemeler.length) return bildir('Bu siparişe ödeme girilmiş. Önce ödemeyi sil.', true);
      if (!confirm(`${kod} siparişi silinsin mi? Geri alınamaz.`)) return;
      hataVarsa((await sb.from('maliyet_kalemleri').delete().eq('kapsam', 'satinalma').eq('kod', kod)).error);
      bildir('Sipariş silindi'); location.hash = '#/satinalma/siparisler';
    };
  };
  ciz();
}
// Gelen kalemin tutarı kendi para birimiyle saklanır: odenen + doviz; gerceklesen aynı tutarın o günkü euro karşılığıdır
const paraSec = (ozellik, secili, etiket) => `<select ${ozellik} aria-label="${esc(etiket)}">${DOVIZLER.map((d) => `<option value="${d}" ${d === secili ? 'selected' : ''}>${SIMGE[d]}</option>`).join('')}</select>`;
const kendiTutari = (m) => (m.odenen != null ? [Number(m.odenen), m.doviz] : Number(m.gerceklesen) > 0 ? [Number(m.gerceklesen), 'EUR'] : [null, 'TRY']);
const tutarHtml = (m) => { const [n, d] = kendiTutari(m); return d === 'EUR' ? dv(n) : `${dv(n, d)}<span class="soluk" style="display:block">${dv(m.gerceklesen)}</span>`; };
const parcaTopla = (l) => { const t = new Map(); for (const [n, d] of l) if (n) t.set(d, yuv((t.get(d) || 0) + n)); return [...t].map(([doviz, tutar]) => ({ doviz, tutar })); };
// Siparişin ödenmemiş kısmı, para birimlerine göre; başka para birimiyle ödendiyse kalan tek satır euro
function kalanParcalar(a) {
  const l = parcaTopla([...a.satirlar.map((m) => (m.gerceklesen != null ? kendiTutari(m) : [Number(m.plan_toplam) || 0, 'EUR'])), ...a.odemeler.map((h) => [-Number(h.tutar), h.doviz])]).filter((x) => Math.abs(x.tutar) > 0.004);
  return !a.kalan ? [] : l.some((x) => x.tutar < 0) ? [{ doviz: 'EUR', tutar: a.kalan }] : l;
}
const siparisOdemesi = (a, kime, parcalar, sonra, gun) => parcaliOdeme({ kime, parcalar, gun, alt: `${a.kod}, ${tekneAdi(a.tekne)}`, borc: a.kalan, sabit: { kategori: 'Malzeme / satınalma', siparis_id: a.tekne, notlar: `Sipariş ${a.kod}` } }, sonra);

function grupHtml(t, satirlar, i, duzelt) {
  const l = satirlar.filter((m) => m.sistem !== 'fis'), fisler = satirlar.filter((m) => m.sistem === 'fis');
  const acik = l.filter((m) => m.hazir == null), gelen = l.filter((m) => m.hazir != null), giris = duzelt ? l : acik;
  const fis = duzelt ? parcaTopla(fisler.map(kendiTutari)) : [], fisOn = fis.length === 1 ? fis[0] : fis.length ? { doviz: 'EUR', tutar: yuv(topla(fisler, (m) => m.gerceklesen)) } : { doviz: 'TRY', tutar: null };
  const satir = (m) => { const [n, d] = kendiTutari(m); return `<div class="gelen"><input type="checkbox" id="g${m.id}" data-gel="${m.id}" ${m.hazir != null ? 'checked' : ''}><label for="g${m.id}">${esc(m.urun)}<span class="soluk">${esc([m.marka, mik(m) + ' istendi'].filter(Boolean).join(' · '))}</span></label>
    <input data-gmik="${m.id}" inputmode="decimal" aria-label="${esc(m.urun)}, gelen miktar" value="${esc(sayiYaz(m.hazir ?? m.miktar))}"><input data-gtut="${m.id}" inputmode="decimal" aria-label="${esc(m.urun)}, toplam tutar" placeholder="Tutar" value="${esc(sayiYaz(n))}">${paraSec(`data-gpar="${m.id}"`, d, `${m.urun}, para birimi`)}</div>`; };
  return `<section class="bolum" data-grup="${i}"><div class="bb-satir"><h2>${esc(t)}</h2>${giris.length > 1 ? '<button type="button" class="metin-btn" data-hepsi>Hepsi geldi</button>' : ''}${gelen.length && !duzelt ? '<button type="button" class="metin-btn" data-duzelt>Düzelt</button>' : ''}</div>
    <div class="kutu" style="padding-bottom:${giris.length ? 14 : 4}px">
    ${duzelt ? '' : gelen.map((m) => `<div class="satir geldi-satir"><span class="esnek"><b>${esc(m.urun)}</b><span class="soluk">${esc([m.marka, [adetFmt(m.hazir), m.birim].filter(Boolean).join(' ') + (Number(m.hazir) !== Number(m.miktar) ? ` geldi, ${mik(m)} istenmişti` : ' geldi')].filter(Boolean).join(' · '))}</span></span><span class="n sag">${m.gerceklesen == null ? '<span class="gec">Tutar yok</span>' : Number(m.gerceklesen) === 0 && fisler.length ? '<span class="soluk">Toplamda</span>' : tutarHtml(m)}</span></div>`).join('')}
    ${duzelt ? '' : fisler.map((f) => `<div class="satir geldi-satir"><span class="esnek"><b>Toplam olarak yazılan</b>${f.notlar ? `<span class="soluk">${esc(f.notlar)}</span>` : ''}</span><span class="n sag"><b>${tutarHtml(f)}</b></span></div>`).join('')}
    ${giris.length ? `<div class="gelen gelen-baslik" aria-hidden="true"><span></span><span>Ürün</span><span>Gelen</span><span>Toplam tutar</span><span>Para</span></div>${giris.map(satir).join('')}
      <div class="gelen-alt"><div class="ft"><label for="ft${i}" id="ftl${i}">Fiş toplamı</label><input id="ft${i}" inputmode="decimal" autocomplete="off" value="${esc(sayiYaz(fisOn.tutar))}"></div>
        <div class="fd"><label for="fd${i}">Para</label>${paraSec(`id="fd${i}"`, fisOn.doviz, 'Toplamın para birimi')}</div>
        <div class="fg"><label for="fg${i}">Geldiği gün</label><input id="fg${i}" type="date" value="${bugun()}"></div></div>
      <div class="soluk" style="margin-top:6px" id="fi${i}"></div><div class="canli" id="fc${i}"></div>
      <div class="dugmeler"><button type="button" class="btn" data-geldi>${duzelt ? 'Kaydet' : 'Geldi olarak kaydet'}</button>${duzelt ? '' : '<button type="button" class="btn ikincil" data-geldi="ode">Geldi, ödemesini de gir</button>'}</div>` : ''}</div></section>`;
}

function grupBagla(a, t, satirlar, i, yenile, duzeltAc) {
  const k = $(`[data-grup="${i}"]`), l = satirlar.filter((m) => m.sistem !== 'fis'), fisler = satirlar.filter((m) => m.sistem === 'fis');
  $('[data-duzelt]', k)?.addEventListener('click', duzeltAc);
  if (!$('[data-geldi]', k)) return;
  const gun = () => $('#fg' + i).value || bugun(), eur = (n, d) => (n == null ? null : gunEUR(n, d, gun()));
  const giris = l.filter((m) => $(`[data-gel="${m.id}"]`, k)), duzeltme = giris.some((m) => m.hazir != null);
  const oku = () => giris.map((m) => ({ m, var: $(`[data-gel="${m.id}"]`, k).checked, miktar: sayiOku($(`[data-gmik="${m.id}"]`, k).value) ?? m.miktar, tutar: sayiOku($(`[data-gtut="${m.id}"]`, k).value), doviz: $(`[data-gpar="${m.id}"]`, k).value }));
  const kalanOku = () => [sayiOku($('#ft' + i).value), $('#fd' + i).value];
  const parcalar = () => parcaTopla([...oku().filter((x) => x.var).map((x) => [x.tutar, x.doviz]), kalanOku()]);
  const canli = () => {
    const yazili = oku().some((x) => x.var && x.tutar), p = parcalar(), e = p.map((x) => eur(x.tutar, x.doviz)), ku = gunKur(gun());
    $('#ftl' + i).textContent = yazili ? 'Kalanların toplamı' : 'Fiş toplamı';
    $('#fi' + i).textContent = yazili ? 'Tutarını yazmadığın ürün kaldıysa toplamlarını buraya yaz.' : 'Ürün ürün yazmak istemezsen yalnız fişin toplamını yaz.';
    $('#fc' + i).textContent = !p.length || (p.length === 1 && p[0].doviz === 'EUR') ? '' : e.some((x) => x == null) ? 'Bu günün kuru bulunamadı; tutarı euro olarak yaz.'
      : `${p.map((x) => dv(x.tutar, x.doviz)).join(' + ')} = ${dv(topla(e))} (${tTarih(ku.gun)} satış kuru)`;
  };
  k.addEventListener('input', (e) => {
    const v = e.target;
    if (v.dataset.gtut && v.value.trim()) $(`[data-gel="${v.dataset.gtut}"]`, k).checked = true; // tutar yazılan kalem gelmiştir
    // Para birimi değişince altındaki boş satırlar da aynı birime geçer
    if (v.dataset.gpar) {
      let sonra = false;
      for (const m of giris) { if (sonra && !$(`[data-gtut="${m.id}"]`, k).value.trim()) $(`[data-gpar="${m.id}"]`, k).value = v.value; if (String(m.id) === v.dataset.gpar) sonra = true; }
      if (!$('#ft' + i).value.trim()) $('#fd' + i).value = v.value;
    }
    canli();
  });
  canli();
  $('[data-hepsi]', k)?.addEventListener('click', () => { $$('[data-gel]', k).forEach((c) => (c.checked = true)); canli(); });
  $$('[data-geldi]', k).forEach((b) => (b.onclick = async () => {
    const hepsi = oku(), secili = hepsi.filter((x) => x.var), acilan = hepsi.filter((x) => !x.var && x.m.hazir != null);
    if (!secili.length && !acilan.length) return bildir('Gelen kalemleri işaretle', true);
    const eksik = secili.find((x) => !(x.miktar > 0));
    if (eksik) return bildir(`Gelen miktarı yaz: ${eksik.m.urun}`, true);
    const [kalan, kalanDoviz] = kalanOku(), odenecek = parcalar();
    if (odenecek.some((x) => eur(x.tutar, x.doviz) == null)) return bildir('Bu günün kuru bulunamadı; tutarı euro olarak yaz', true);
    const yaz = [];
    for (const { m, miktar, tutar, doviz } of secili) {
      const [n0, d0] = kendiTutari(m), ayni = m.hazir != null && n0 === tutar && (tutar == null || d0 === doviz);
      if (ayni && tutar != null) { if (Number(m.hazir) !== miktar) yaz.push([m.id, { hazir: miktar }]); continue; } // tutarı değişmeyenin euro karşılığı da değişmez
      yaz.push([m.id, { hazir: miktar, gerceklesen: tutar != null ? eur(tutar, doviz) : kalan ? 0 : null, odenen: tutar, doviz: tutar != null ? doviz : 'EUR' }]);
    }
    const eskiFis = parcaTopla(fisler.map(kendiTutari)), fisAyni = duzeltme && eskiFis.length === 1 && eskiFis[0].tutar === kalan && eskiFis[0].doviz === kalanDoviz;
    b.disabled = true;
    try {
      const T = () => sb.from('maliyet_kalemleri');
      const ayni = new Map(); // aynı değerleri alan kalemler tek istekte yazılır
      for (const [id, y] of yaz) { const x = JSON.stringify(y); if (!ayni.has(x)) ayni.set(x, [y, []]); ayni.get(x)[1].push(id); }
      const is = [...ayni.values()].map(([y, ids]) => T().update(y).in('id', ids));
      if (acilan.length) is.push(T().update({ hazir: null, gerceklesen: null, odenen: null, doviz: 'EUR' }).in('id', acilan.map((x) => x.m.id)));
      if (duzeltme && fisler.length && !fisAyni) is.push(T().delete().in('id', fisler.map((f) => f.id)));
      if (kalan && !fisAyni) is.push(T().insert({ kapsam: 'satinalma', siparis_id: a.tekne, model: '', kod: a.kod, sistem: 'fis', bolum: l[0].bolum, urun: 'Fiş toplamı', tedarikci: l[0].tedarikci, miktar: 1, birim: 'fiş', hazir: 1,
        gerceklesen: eur(kalan, kalanDoviz), odenen: kalan, doviz: kalanDoviz, odeme_gunu: a.vade, notlar: `${tTarih(gun())} fişi${kalanDoviz === 'TRY' ? `, kur ${kurYaz(gunKur(gun()).EUR)}` : ''}`, sira: 900 + i }));
      (await Promise.all(is)).forEach((r) => hataVarsa(r.error));
      bildir('Kaydedildi');
      const g = gun();
      await yenile();
      if (b.dataset.geldi === 'ode') siparisOdemesi(V.alim.find((x) => x.kod === a.kod) || a, t, odenecek, yenile, g);
    } catch { b.disabled = false; }
  }));
}

function tekneyeKopyala(a) {
  const l = V.siparisler.filter((s) => s.id !== a.tekne);
  modal(`<h2>Hangi tekne için</h2><p class="soluk" style="margin:4px 0 0">Aynı kalemler yeni bir siparişe yazılır; göndermeden önce bakarsın.</p>
    <div class="liste" style="margin-top:12px">${l.map((s) => `<button type="button" class="kalem" data-t="${s.id}" style="width:100%;border-left:0;border-right:0;border-bottom:0;background:none;text-align:left"><span class="esnek ad">${esc(s.ad)}</span></button>`).join('')}</div>
    <div class="dugmeler"><button class="btn ikincil" data-kapat>Vazgeç</button></div>`, (m, kapat) => {
    $$('[data-t]', m).forEach((b) => (b.onclick = async () => {
      const t = Number(b.dataset.t), kaynak = new Map((await kaynakYukle(t)).map((k) => [k.a, k])), fiyat = sonFiyatlar();
      const E = yerel.yeni[t] = yerel.yeni[t] || { kod: null, tekne: t, satirlar: [], not: '' };
      const var_ = new Set(E.satirlar.map((x) => x.a).filter(Boolean));
      for (const x of a.kalemler) {
        if (x.sistem && var_.has(x.sistem)) continue;
        E.satirlar.push({ a: kaynak.has(x.sistem) ? x.sistem : '', urun: x.urun, ayr: x.marka, tedarikci: x.tedarikci, miktar: x.miktar, birim: x.birim, fiyat: fiyat.has(x.sistem) ? yuv(fiyat.get(x.sistem)) : x.plan_birim, bolum: x.bolum });
      }
      if (!E.not) E.not = a.not;
      sakla(); kapat();
      location.hash = `#/satinalma?tekne=${t}`;
    }));
  });
}
