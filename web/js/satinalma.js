// Barbossa ERP - satın alma: talep yazma, talepler, ödenecekler, hortum ve kablo toplamları
// "Sipariş" yalnız müşterinin tekne siparişidir; buradaki her şey satın alma talebidir.
import { sb, D, $, $$, icerik, esc, ikon, adetFmt, baslik, bekci, gezinti, bildir, hataVarsa, sayiOku, sayiYaz, sade, excelDugme } from './ortak.js';
import { V, PIYASA, AYRAC, yukle, kalemleriYukle, ekKalem, kalemAnahtar, kodlar, topluCins, bugun, gunAy, dv, eurDeger, topla, sipAd, alimNolari, sonFiyatlar, tedAd, tedAnahtar, parcaYaz, paraKumesi, tedarikciBorclari } from './veri.js';
import { formModal, baglaSatirlar } from './formlar.js';
import { opsiyonUrunleri } from './opsiyon.js';
import { odemePenceresi } from './fis.js';
import { listeIndir } from './yedek.js';

export const DURUM = { taslak: ['Taslak', ''], talep: ['Talep', 'uyari'], gonderildi: ['Gönderildi', 'bilgi'], kismi: ['Bir kısmı geldi', 'bilgi'], geldi: ['Teslim alındı', 'tamam'], kapandi: ['Kapandı', 'tamam'] };
export const durumRozeti = (a) => `<span class="rozet ${DURUM[a.durum][1]}">${DURUM[a.durum][0]}</span>`;
export const tekneAdi = (id) => (id ? sipAd(id) : 'Genel');
export const mik = (m) => [adetFmt(m.miktar), m.birim].filter(Boolean).join(' ');
export const kisaAd = (s) => s.ad.match(/^\S+\s+\d+/)?.[0] || s.ad; // Sky 4 AHMET -> Sky 4
export const yuv = (n) => Math.round(n * 100) / 100;
// 40 € borç, 500 TL fazla ödeme: her para birimi ayrı yazılır
export const borcYaz = (a) => paraKumesi(a.hesap.reduce((o, t) => { t.borc.forEach((x) => (o[x.doviz] = (o[x.doviz] || 0) + x.tutar)); return o; }, {}));
export const fazlaYaz = (a) => paraKumesi(a.hesap.reduce((o, t) => { t.fazla.forEach((x) => (o[x.doviz] = (o[x.doviz] || 0) + x.tutar)); return o; }, {}));

export function alimSatir(a, tekneli = true) {
  const borc = a.taslak ? '' : borcYaz(a);
  return `<a class="kalem" href="${a.taslak ? `#/satinalma?kod=${a.kod}` : `#/satinalma/${a.kod}`}"><span class="esnek"><span class="ad">${esc(tekneli ? tekneAdi(a.tekne) : a.tedarikciler.join(', '))}</span>
    <span class="soluk" style="display:block">${gunAy(a.tarih)}, ${a.urunSayi} ürün${tekneli ? `, ${esc(a.tedarikciler.join(', '))}` : ''}, ${a.kod}</span></span><span class="sag">${durumRozeti(a)}${borc ? `<span class="n gec" style="display:block;font-size:12.5px;margin-top:2px">${borc} borç</span>` : a.toplam && !a.taslak ? `<span class="n soluk" style="display:block;margin-top:2px">${dv(a.toplam)}</span>` : ''}</span></a>`;
}

// ------------------------------------------------------------------ alınabilecekler: teknenin listesi, motor ve elektrik, kabuk malzemesi
// Aynı cins hortum ve kablolar tek satırda toplanır; hangi hatlara gittiği satırın altında yazar.
// Müşterinin seçtiği opsiyonların ürünleri en üstte ayrı gruptur; ürün listede "Opsiyonel" diye duruyorsa o satır kullanılır, iki kez yazılmaz.
export const OPS = 'Opsiyonlar';
export function alinacaklar(tekne) {
  const s = V.siparisler.find((x) => x.id === tekne), sayfa = s ? s.sayfa_id : D.sayfalar.find((x) => x.tur === 'genel')?.id;
  const ops = s ? opsiyonUrunleri(s) : [], secilen = new Set(ops.map((u) => u.a));
  const grup = new Map(D.gruplar.map((g) => [g.id, g.ad])), fiyat = sonFiyatlar(), l = [], cins = new Map();
  const ekle = (k, kaynak) => {
    const c = topluCins(kaynak);
    if (!c) { l.push(k); return; }
    const hat = { ad: c.hat || k.urun, miktar: Number(k.miktar) || 0, yer: k.yer, kod: k.a };
    const b = cins.get(c.a);
    if (!b) { const y = { ...k, urun: c.urun, olcu: c.olcu, marka: '', yer: '', cins: c, hatlar: [hat] }; cins.set(c.a, y); l.push(y); return; }
    b.a += AYRAC + k.a; b.miktar = yuv((Number(b.miktar) || 0) + (Number(k.miktar) || 0)); b.ted = b.ted || k.ted; b.hatlar.push(hat);
    if (b.fiyat == null) b.fiyat = k.fiyat;
  };
  for (const u of ops) l.push({ a: u.a, urun: u.urun, olcu: u.olcu, marka: '', yer: u.o.ad, liste: '', ted: u.kalem?.tedarikci || '', miktar: u.miktar, birim: u.birim, grup: OPS, bolum: OPS, not: u.o.not });
  for (const k of (V.kalemler || []).filter((x) => x.sayfa_id === sayfa && !secilen.has(kalemAnahtar(x)))) ekle({ a: kalemAnahtar(k), urun: k.urun, olcu: [k.olcu, k.tedarikci_kodu].filter(Boolean).join(', '), marka: k.marka, yer: k.yer, liste: ekKalem(k), ted: k.tedarikci, miktar: k.adet, birim: k.birim, grup: grup.get(k.grup_id) || 'Donanım', bolum: s ? 'Donanım' : 'Genel', not: k.not }, k);
  if (s) for (const m of V.maliyet) {
    const tekneye = m.kapsam === 'tekne' && m.siparis_id === s.id && m.bolum !== 'İşçilik' && m.birim !== 'dahil' && (m.plan_toplam == null || Number(m.plan_toplam) !== 0) && !/^(Egzoz|Motor) (setine|fiyatına) dahil/.test(m.notlar), kabuk = m.kapsam === 'kabuk' && m.model === s.model;
    if (tekneye) ekle({ a: 't:' + m.urun, urun: m.urun, olcu: m.marka, marka: '', yer: m.sistem, liste: '', ted: m.tedarikci, miktar: m.miktar, birim: m.birim, grup: m.bolum === 'Motor Bileşenleri' ? 'Motor ve tahrik' : m.bolum === 'Genel Elektrik' ? 'Motor elektriği' : m.bolum || 'Diğer', bolum: 'Motor, tahrik ve elektrik', fiyat: eurDeger(m.plan_birim, m.doviz), not: m.notlar }, { ...m, olcu: m.marka });
    if (kabuk) l.push({ a: 'b:' + m.id, urun: m.urun, olcu: m.marka, marka: '', yer: m.sistem, liste: '', ted: m.tedarikci, miktar: Number(m.hedef) || m.miktar, birim: m.birim, grup: 'Kabuk malzemesi', bolum: 'Kabuk malzemesi', fiyat: eurDeger(m.plan_birim, m.doviz), not: m.notlar });
  }
  for (const k of l) { for (const x of kodlar(k.a)) if (fiyat.has(x)) k.fiyat = fiyat.get(x); if (k.fiyat != null) k.fiyat = yuv(k.fiyat); }
  return l;
}
// Bu tekne için kod kod: istendi mi, geldi mi
export function istenenler(tekne, haric) {
  const once = new Map();
  for (const a of V.alim) if (!a.taslak && (a.tekne || 0) === (tekne || 0) && a.kod !== haric) for (const m of a.kalemler) for (const k of kodlar(m.sistem)) if (once.get(k) !== 'geldi') once.set(k, m.hazir != null ? 'geldi' : 'istendi');
  return once;
}
const halk = (once, k) => { const l = kodlar(k.a).map((x) => once.get(x)); return l.every((x) => x === 'geldi') ? 'geldi' : l.some(Boolean) ? 'istendi' : ''; };
const satirYap = (k) => ({ a: k.a, urun: k.urun, ayr: [k.olcu, k.marka].filter(Boolean).join(', '), tedarikci: k.ted || '', miktar: k.miktar ?? null, birim: k.birim || '', fiyat: k.fiyat ?? null, bolum: k.bolum });

// Yazılmakta olan talepler bu cihazda kendiliğinden saklanır (tekne başına bir tane)
const YEREL = 'barbossa-siparis';
const yerel = (() => { try { return JSON.parse(localStorage.getItem(YEREL)) || {}; } catch { return {}; } })();
yerel.yeni = yerel.yeni || {};
const sakla = () => { try { localStorage.setItem(YEREL, JSON.stringify(yerel)); } catch { /* saklanamadı: ekranda duruyor */ } };
// Bir fişin ürünlerini başka teknenin yazılmakta olan talebine ekler
export function taslagaEkle(tekne, a) {
  const kaynak = new Map(alinacaklar(tekne).map((k) => [k.a, k])), E = yerel.yeni[tekne] = yerel.yeni[tekne] || { kod: null, tekne, satirlar: [], not: '' };
  const var_ = new Set(E.satirlar.map((x) => x.a).filter(Boolean));
  for (const x of a.kalemler) {
    if (x.sistem && var_.has(x.sistem)) continue;
    if (x.sistem) var_.add(x.sistem);
    E.satirlar.push({ a: kaynak.has(x.sistem) ? x.sistem : '', urun: x.urun, ayr: x.marka, tedarikci: x.tedarikci, miktar: x.miktar, birim: x.birim, fiyat: kaynak.get(x.sistem)?.fiyat ?? x.plan_birim, bolum: x.bolum });
  }
  if (!E.not) E.not = a.not;
  sakla();
}

// ------------------------------------------------------------------ satın alma ekranı ve sekmeleri
const sekmeler = (secili) => {
  if (V.deneme) return ''; // öteki sekmeler gerçek kayıtları gösterir
  const say = { talepler: V.alim.filter((a) => !a.bitti).length, odenecek: tedarikciBorclari().filter((b) => b.borcE > 0).length };
  return `<nav class="sekmeler" aria-label="Satın alma bölümleri">${[['yeni', 'Yeni talep', '#/satinalma'], ['talepler', 'Talepler', '#/satinalma/talepler'], ['odenecek', 'Ödenecekler', '#/satinalma/odenecek'], ['hortum', 'Hortum ve kablo', '#/satinalma/hortum']]
    .map(([k, ad, h]) => `<a href="${h}" ${k === secili ? 'aria-current="page"' : ''}>${ad}${say[k] ? `<span class="adet">${say[k]}</span>` : ''}</a>`).join('')}</nav>`;
};
export async function gorSatinalma(sekme = 'yeni', q = '') {
  const gecerli = bekci(), kod = sekme === 'yeni' ? new URLSearchParams(q || '').get('kod') : '';
  baslik(kod ? 'Talebi düzenle' : 'Satın alma', { geri: !!kod, alt: kod ? esc(kod) : '' });
  await yukle(); await kalemleriYukle();
  if (!gecerli()) return;
  ({ yeni: yeniTalep, talepler, odenecek, hortum })[sekme](q);
  $('.sekmeler [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
}

// ------------------------------------------------------------------ yeni talep: solda ürün listesi, sağda talep
const S = { grup: '', ara: '', fiyatli: (() => { try { return localStorage.getItem('barbossa-fiyatli') === '1'; } catch { return false; } })() };
function yeniTalep(q) {
  const p = new URLSearchParams(q || ''), kod = p.get('kod'), donus = V.deneme ? `#/tekne/${V.deneme.id}` : '#/satinalma/talepler';
  let E;
  if (kod) {
    const a = V.alim.find((x) => x.kod === kod);
    if (!a) { icerik.innerHTML = '<div class="bos">Talep bulunamadı. <a href="#/satinalma/talepler">Taleplere dön</a></div>'; return; }
    E = { kod, taslak: a.taslak, gonderildi: a.gonderildi, tekne: a.tekne || 0, not: a.not, satirlar: a.kalemler.map((m) => ({ id: m.id, geldi: m.hazir != null, a: m.sistem, urun: m.urun, ayr: m.marka, tedarikci: m.tedarikci, miktar: m.miktar, birim: m.birim, fiyat: m.plan_birim, bolum: m.bolum })) };
  } else {
    let t = p.has('tekne') ? Number(p.get('tekne')) : yerel.tekne ?? V.siparisler[0]?.id ?? 0;
    if (t && !V.siparisler.some((s) => s.id === t)) t = V.siparisler[0]?.id ?? 0;
    yerel.tekne = t;
    E = yerel.yeni[t] = yerel.yeni[t] || { kod: null, tekne: t, satirlar: [], not: '' };
    sakla();
  }
  const kaynak = alinacaklar(E.tekne), once = istenenler(E.tekne, E.kod), degisti = () => { if (!E.kod) sakla(); };
  const say = (f) => kaynak.filter(f).length, secim = (deger, ad, n) => (n ? `<option value="${esc(deger)}" ${S.grup === deger ? 'selected' : ''}>${esc(ad)} (${n})</option>` : '');
  const gruplar = [...new Set(kaynak.map((k) => k.grup))], tedler = [...new Map(kaynak.filter((k) => k.ted).map((k) => [tedAnahtar(k.ted), tedAd(k.ted)]))].sort((a, b) => a[1].localeCompare(b[1], 'tr'));
  if (p.has('grup')) S.grup = 'g:' + p.get('grup');
  if (S.grup && !kaynak.some((k) => suz(k))) S.grup = '';
  // Sipariş sayfasından "satın almaya geç": daha istenmemiş opsiyon ürünleri seçili gelir
  if (!kod && p.get('sec') === 'opsiyon') { const var_ = new Set(E.satirlar.flatMap((x) => kodlar(x.a))); E.satirlar.push(...kaynak.filter((k) => k.grup === OPS && !halk(once, k) && !kodlar(k.a).some((x) => var_.has(x))).map(satirYap)); degisti(); history.replaceState(null, '', `#/satinalma?tekne=${E.tekne}`); }
  function suz(k) {
    const g = S.grup, d = g.slice(2);
    return !g || (g[0] === 'g' ? k.grup === d : g[0] === 't' ? (d ? k.ted && tedAnahtar(k.ted) === d : !k.ted) : d === 'yedek' ? !!k.liste : (halk(once, k) || 'yok') === d);
  }
  icerik.innerHTML = `${E.kod ? '' : sekmeler('yeni')}<div class="siparis-sayfa"><div class="iki">
      <section class="genisce"><div class="alim-ust">
          <select id="tekne" aria-label="Hangi tekne için" ${E.kod ? 'disabled' : ''}>${[...V.siparisler.map((s) => [s.id, s.ad]), [0, 'Genel (atölye ve ortak)']].map(([id, ad]) => `<option value="${id}" ${id === E.tekne ? 'selected' : ''}>${esc(ad)}${id !== E.tekne && yerel.yeni[id]?.satirlar.length ? ` (${yerel.yeni[id].satirlar.length} seçili)` : ''}</option>`).join('')}</select>
          <select id="grup" aria-label="Ürün grubu"><option value="">Bütün ürünler (${kaynak.length})</option><optgroup label="Durum">${secim('d:yok', 'Henüz istenmeyenler', say((k) => !halk(once, k)))}${secim('d:istendi', 'İstenenler', say((k) => halk(once, k) === 'istendi'))}${secim('d:geldi', 'Gelenler', say((k) => halk(once, k) === 'geldi'))}${secim('d:yedek', 'Yedek ve opsiyonel', say((k) => k.liste))}</optgroup>
            <optgroup label="Ürün grubu">${gruplar.map((g) => secim('g:' + g, g, say((k) => k.grup === g))).join('')}</optgroup><optgroup label="Tedarikçi">${tedler.map(([k, ad]) => secim('t:' + k, ad, say((x) => x.ted && tedAnahtar(x.ted) === k))).join('')}${secim('t:', 'Tedarikçisi yazılmamış', say((k) => !k.ted))}</optgroup></select>
          <input id="ara" type="search" autocomplete="off" placeholder="Kalem ya da tedarikçi ara" aria-label="Kalem ya da tedarikçi ara" value="${esc(S.ara)}"></div>
        <div class="alim-liste alim-kaydir" id="liste"></div>
        <div class="satir" style="margin-top:8px;flex-wrap:wrap"><span class="esnek soluk" id="sayac"></span><button type="button" class="metin-btn" id="hepsi"></button><button type="button" class="btn ikincil kucuk" id="yeni-urun">${ikon('arti', 15)}Listede olmayan ürün</button></div></section>
      <section id="sip-panel"><div class="ic"><div class="bb-satir"><h2>Satın alma talebi</h2><button type="button" class="btn ikincil kucuk sip-kapat" id="sip-kapat">Listeye dön</button></div><div class="kutu dolgu" id="siparis"></div></div></section>
    </div></div><div id="sip-bar" hidden><button type="button" class="btn tam" id="sip-ac"></button></div>`;

  // --- sol liste
  const secili = () => new Set(E.satirlar.flatMap((x) => kodlar(x.a)));
  const altSatir = (k) => [k.olcu, k.marka, k.hatlar ? (k.hatlar.length > 1 ? `${k.hatlar.length} hattın toplamı` : k.hatlar[0].ad) : k.yer].filter(Boolean).map(esc).concat(k.ted ? `<u>${esc(tedAd(k.ted))}</u>` : []).join(' · ');
  const listeCiz = () => {
    const kel = sade(S.ara).split(' ').filter(Boolean), l = kaynak.filter((k) => suz(k) && kel.every((w) => (k._ara = k._ara || sade(`${k.urun} ${k.olcu} ${k.marka} ${tedAd(k.ted)} ${k.grup} ${k.yer} ${k.a} ${k.not || ''}`)).includes(w))), sec = secili();
    let son = null;
    $('#liste').innerHTML = l.map((k, i) => {
      const bas = k.grup !== son ? `<h3>${esc(k.grup)}<span>${l.filter((x) => x.grup === k.grup).length}</span></h3>` : '', d = halk(once, k), s = kodlar(k.a).some((x) => sec.has(x));
      son = k.grup;
      return `${bas}<label class="secim ${s ? 'secili' : ''}" ${k.hatlar ? `title="${esc(k.hatlar.map((h) => `${h.ad}: ${adetFmt(h.miktar)} m`).join('\n'))}"` : ''}><input type="checkbox" data-i="${i}" ${s ? 'checked' : ''}><span class="esnek"><b>${esc(k.urun)}</b>${altSatir(k) ? `<span class="soluk">${altSatir(k)}</span>` : ''}</span>${d ? `<span class="rozet ${d === 'geldi' ? 'tamam' : 'bilgi'}">${d}</span>` : k.liste ? `<span class="rozet">${k.liste}</span>` : ''}<span class="mik">${esc(mik(k)) || '–'}</span></label>`;
    }).join('') || `<div class="bos">${kaynak.length ? 'Bulunamadı. Listede yoksa aşağıdan ekle.' : E.tekne ? 'Bu teknenin malzeme listesi henüz boş. Ürünü aşağıdan ekleyebilirsin.' : 'Ortak kullanılan malzeme için liste yok. Ürünü aşağıdan ekle.'}</div>`;
    const kalan = l.filter((k) => !kodlar(k.a).some((x) => sec.has(x) || once.has(x)) && !k.liste); // yedek ve opsiyoneller topluca seçilmez
    $('#sayac').textContent = `${l.length} ürün${once.size ? `, ${kaynak.filter((k) => halk(once, k) === 'geldi').length} geldi, ${kaynak.filter((k) => halk(once, k) === 'istendi').length} istendi` : ''}`;
    $('#hepsi').hidden = !kalan.length || kalan.length > 60;
    $('#hepsi').textContent = `Görünen ${kalan.length} ürünü seç`;
    $('#hepsi').onclick = () => { E.satirlar.push(...kalan.map(satirYap)); degisti(); listeCiz(); sagCiz(); };
    $$('[data-i]').forEach((c) => (c.onchange = () => {
      const k = l[c.dataset.i], kod_ = new Set(kodlar(k.a));
      if (c.checked) E.satirlar.push(satirYap(k));
      else {
        const cikan = E.satirlar.filter((x) => kodlar(x.a).some((y) => kod_.has(y)));
        if (cikan.some((x) => x.geldi)) { c.checked = true; return bildir('Bu ürün geldi; talepten çıkarılamaz', true); }
        E.satirlar = E.satirlar.filter((x) => !cikan.includes(x));
        if (!E.kod) yerel.yeni[E.tekne] = E;
      }
      c.closest('.secim').classList.toggle('secili', c.checked);
      degisti(); sagCiz();
    }));
  };

  // --- sağ: talep
  const toplam = () => {
    const f = E.satirlar.filter((x) => x.fiyat != null && x.miktar != null), el = $('#sip-toplam');
    if (el) el.innerHTML = f.length && S.fiyatli ? `<span class="esnek">Beklenen tutar${f.length < E.satirlar.length ? `, ${f.length} fiyatlı ürün` : ''}</span><b class="n">${dv(topla(f, (x) => x.fiyat * x.miktar))}</b>` : '';
  };
  const sagCiz = () => {
    const n = E.satirlar.length, g = new Map();
    E.satirlar.forEach((x, i) => { const t = tedAnahtar(x.tedarikci); if (!g.has(t)) g.set(t, []); g.get(t).push([x, i]); });
    $('#sip-bar').hidden = !n;
    $('#sip-ac').textContent = `${n} ürün seçildi, talebi gör`;
    if (!n) $('#sip-panel').classList.remove('acik');
    $('#siparis').innerHTML = !n ? '<p class="soluk" style="margin:0">Listeden ürün seç, seçtiklerin burada toplanır. Talebi oluşturunca istersen satın almacıya gönderirsin.</p>' : `
      <div class="satir"><span class="esnek"><b>${esc(tekneAdi(E.tekne))}</b><span class="soluk"> · ${n} ürün · ${gunAy(E.kod ? V.alim.find((a) => a.kod === E.kod).tarih : bugun(), true)}</span></span><button type="button" class="metin-btn" id="fiyat-ac">${S.fiyatli ? 'Fiyatları gizle' : 'Beklenen fiyat yaz'}</button></div>
      ${[...g].sort((a, b) => (a[0] === 'piyasa') - (b[0] === 'piyasa')).map(([t, l]) => `<div class="sip-grup"><h3>${esc(tedAd(t))}</h3>
        ${l.map(([x, i]) => `<div class="sip-satir ${S.fiyatli ? 'fiyatli' : ''}"><button type="button" class="metin-btn ic" data-duz="${i}" style="color:inherit"><b style="font-weight:600">${esc(x.urun)}</b>${x.ayr ? `<span class="soluk" style="display:block">${esc(x.ayr)}</span>` : ''}</button>
          <input data-mik="${i}" inputmode="decimal" value="${esc(sayiYaz(x.miktar))}" aria-label="${esc(x.urun)}, miktar" ${x.geldi ? 'disabled' : ''}><span class="soluk">${esc(x.birim)}</span>
          ${S.fiyatli ? `<input data-fiy="${i}" inputmode="decimal" value="${esc(sayiYaz(x.fiyat))}" placeholder="€" aria-label="${esc(x.urun)}, beklenen birim fiyat euro" ${x.geldi ? 'disabled' : ''}>` : ''}
          ${x.geldi ? '<span></span>' : `<button type="button" class="kaldir" data-kal="${i}" aria-label="${esc(x.urun)}, çıkar">${ikon('kapat', 15)}</button>`}</div>`).join('')}</div>`).join('')}
      <div class="satir" id="sip-toplam" style="margin-top:10px"></div>
      <label for="sip-not">Satın almacıya not</label><textarea id="sip-not" rows="2" placeholder="Örnek: Bu markayı bulamazsan önce bana sor">${esc(E.not)}</textarea>
      <div class="dugmeler"><button type="button" class="btn esnek" id="olustur">${E.kod && !E.taslak ? 'Değişiklikleri kaydet' : 'Satın alma talebi oluştur'}</button>${!E.kod || E.taslak ? '<button type="button" class="btn ikincil" id="taslak">Taslak kaydet</button>' : ''}</div>
      ${E.kod ? '' : '<button type="button" class="metin-btn" id="temizle" style="margin-top:6px">Seçtiklerimi temizle</button>'}`;
    toplam();
    if (!n) return;
    $$('[data-mik]').forEach((el) => (el.oninput = () => { E.satirlar[el.dataset.mik].miktar = sayiOku(el.value); degisti(); toplam(); }));
    $$('[data-fiy]').forEach((el) => (el.oninput = () => { E.satirlar[el.dataset.fiy].fiyat = sayiOku(el.value); degisti(); toplam(); }));
    $$('[data-kal]').forEach((b) => (b.onclick = () => { E.satirlar.splice(Number(b.dataset.kal), 1); degisti(); sagCiz(); listeCiz(); }));
    $$('[data-duz]').forEach((b) => (b.onclick = () => urunFormu(E.satirlar[b.dataset.duz])));
    $('#fiyat-ac').onclick = () => { S.fiyatli = !S.fiyatli; try { localStorage.setItem('barbossa-fiyatli', S.fiyatli ? '1' : ''); } catch { /* yoksay */ } sagCiz(); };
    $('#sip-not').oninput = (e) => { E.not = e.target.value; degisti(); };
    $('#olustur').onclick = (e) => bitir(e.target, false);
    $('#taslak')?.addEventListener('click', (e) => bitir(e.target, true));
    $('#temizle')?.addEventListener('click', () => { if (!confirm('Seçtiklerin temizlensin mi?')) return; E.satirlar = []; E.not = ''; degisti(); sagCiz(); listeCiz(); });
  };
  const urunFormu = (x) => {
    if (x?.geldi) return bildir('Bu ürün geldi; fişinden düzeltebilirsin');
    formModal(x ? x.urun : 'Listede olmayan ürün', [
      { k: 'urun', l: 'Ürün', zorunlu: true }, { k: 'ayr', l: 'Ölçü, marka ya da kod' },
      { k: 'miktar', l: 'Miktar', t: 'sayi', yan: true, zorunlu: true }, { k: 'birim', l: 'Birim' },
      { k: 'tedarikci', l: 'Tedarikçi', t: 'ted', yan: true, bos: PIYASA }, { k: 'fiyat', l: 'Beklenen birim fiyat (€)', t: 'sayi' },
      { k: 'bolum', l: 'Maliyette nereye yazılsın', t: 'secim', s: (E.tekne ? ['Donanım', 'Motor, tahrik ve elektrik', 'Kabuk malzemesi', OPS, 'Diğer'] : ['Genel']).map((b) => [b, b]) },
    ], x || { miktar: 1, birim: 'adet', bolum: E.tekne ? 'Donanım' : 'Genel' }, async (y) => {
      if (x) Object.assign(x, y); else E.satirlar.push({ a: '', ...y });
      degisti(); sagCiz();
    }, null, { dugme: x ? 'Tamam' : 'Talebe ekle' });
  };
  const bitir = async (dugme, taslak) => {
    const eksik = E.satirlar.findIndex((x) => !(x.miktar > 0));
    if (!taslak && eksik >= 0) { bildir(`Miktarı yaz: ${E.satirlar[eksik].urun}`, true); $(`[data-mik="${eksik}"]`).focus(); return; }
    dugme.disabled = true;
    try {
      const yeniKod = await talepKaydet(E, taslak);
      if (!E.kod) { delete yerel.yeni[E.tekne]; sakla(); }
      if (taslak) { bildir('Taslak kaydedildi'); location.hash = donus; return; }
      bildir(!E.kod || E.taslak ? 'Satın alma talebi oluşturuldu' : 'Değişiklikler kaydedildi');
      location.hash = `#/satinalma/${yeniKod}`;
    } catch (x) { console.error(x); dugme.disabled = false; }
  };
  listeCiz(); sagCiz();
  $('#ara').oninput = (e) => { S.ara = e.target.value; listeCiz(); };
  $('#grup').onchange = (e) => { S.grup = e.target.value; listeCiz(); $('#liste').scrollTop = 0; };
  $('#tekne').onchange = (e) => { S.grup = ''; S.ara = ''; const h = `#/satinalma?tekne=${e.target.value}`; history.replaceState(null, '', h); gezinti.no++; gorSatinalma('yeni', h.split('?')[1]); };
  $('#yeni-urun').onclick = () => urunFormu(null);
  $('#sip-ac').onclick = () => $('#sip-panel').classList.add('acik');
  $('#sip-kapat').onclick = () => $('#sip-panel').classList.remove('acik');
  $('#sip-panel').onclick = (e) => { if (e.target.id === 'sip-panel') e.target.classList.remove('acik'); };
}

// Yalnız değişen satırlar yazılır; gelen mal ve ödeme bilgisine dokunulmaz
async function talepKaydet(E, taslak) {
  let kod = E.kod;
  if (!kod) {
    await yukle(); // öteki cihazda verilmiş numarayı da gör
    const g = bugun(), on = `S${g.slice(2, 4)}${g.slice(5, 7)}${g.slice(8, 10)}-`;
    const kullanilan = alimNolari().filter((k) => k.startsWith(on)).map((k) => Number(k.split('-')[1]));
    kod = on + (Math.max(0, ...kullanilan) + 1);
  }
  const model = taslak ? 'taslak' : E.gonderildi ? 'gonderildi' : '';
  const satirlar = E.satirlar.map((x, i) => ({ id: x.id, kapsam: 'satinalma', siparis_id: E.tekne || null, model, kod, sistem: x.a || '', bolum: x.bolum || 'Diğer', urun: x.urun, marka: x.ayr || '', tedarikci: tedAnahtar(x.tedarikci) === 'piyasa' ? '' : tedAd(x.tedarikci),
    miktar: x.miktar ?? null, birim: x.birim || '', plan_birim: x.fiyat ?? null, plan_toplam: x.fiyat != null && x.miktar != null ? yuv(x.fiyat * x.miktar) : null, doviz: 'EUR', notlar: i ? '' : E.not.trim(), sira: i + 1 }));
  const eski = V.maliyet.filter((m) => m.kapsam === 'satinalma' && m.kod === kod && m.sistem !== 'fis');
  const yeni = satirlar.filter((s) => !s.id).map(({ id, ...s }) => s);
  satirlar.forEach((s) => { if (s.id) delete s.doviz; }); // gelen ürünün para birimi korunur
  const degisen = satirlar.filter((s) => s.id && Object.keys(s).some((k) => (eski.find((m) => m.id === s.id)?.[k] ?? null) !== (s[k] ?? null)));
  const silinen = eski.filter((m) => m.hazir == null && !satirlar.some((s) => s.id === m.id)).map((m) => m.id);
  if (yeni.length) hataVarsa((await sb.from('maliyet_kalemleri').insert(yeni)).error);
  (await Promise.all(degisen.map(({ id, ...s }) => sb.from('maliyet_kalemleri').update(s).eq('id', id)))).forEach((r) => hataVarsa(r.error));
  if (silinen.length) hataVarsa((await sb.from('maliyet_kalemleri').delete().in('id', silinen)).error);
  return kod;
}

// ------------------------------------------------------------------ talepler
const T = { suz: 'acik', tekne: '' };
function talepler() {
  const suz = { acik: ['Açık', (a) => !a.bitti && !a.taslak], bekleyen: ['Mal bekleyen', (a) => !a.taslak && a.gelen < a.kalemler.length], borclu: ['Borcu olan', (a) => !a.taslak && a.hesap.some((t) => t.borc.length)], taslak: ['Taslak', (a) => a.taslak], kapanan: ['Kapanan', (a) => a.bitti], hepsi: ['Hepsi', () => true] };
  const ciz = () => {
    const tekneli = V.alim.filter((a) => T.tekne === '' || String(a.tekne || 0) === T.tekne), l = tekneli.filter(suz[T.suz][1]);
    icerik.innerHTML = `${sekmeler('talepler')}<div class="suzgec-satir"><div class="suzgec" role="group" aria-label="Süzgeç">${Object.entries(suz).map(([k, [ad, f]]) => { const n = tekneli.filter(f).length; return n || k === T.suz || k === 'acik' ? `<button type="button" data-suz="${k}" aria-pressed="${k === T.suz}">${ad} ${n}</button>` : ''; }).join('')}</div>
        <div class="satir"><select id="tl-tekne" aria-label="Tekne"><option value="">Bütün tekneler</option>${[...V.siparisler.map((s) => [s.id, s.ad]), [0, 'Genel']].map(([id, ad]) => `<option value="${id}" ${T.tekne === String(id) ? 'selected' : ''}>${esc(ad)}</option>`).join('')}</select>${excelDugme('tl-excel')}</div></div>
      ${!l.length ? `<div class="kutu dolgu soluk">${T.suz === 'acik' ? 'Açık satın alma talebi yok. Yeni talep sekmesinden ürün seçerek başlarsın.' : 'Bu süzgeçte talep yok.'}</div>` : `<div class="kutu yalniz-genis"><table class="t"><thead><tr><th scope="col">Talep</th><th scope="col">Tekne</th><th scope="col">Tedarikçi</th><th scope="col">Ürün</th><th scope="col">Durum</th><th scope="col" class="n">Mal</th><th scope="col" class="n">Ek masraf</th><th scope="col" class="n">Ödenen</th><th scope="col" class="n">Borç</th></tr></thead><tbody>
        ${l.map((a) => `<tr data-git="${a.taslak ? `#/satinalma?kod=${a.kod}` : `#/satinalma/${a.kod}`}"><th scope="row">${a.kod}<div class="soluk">${gunAy(a.tarih)}</div></th><td>${esc(tekneAdi(a.tekne))}</td><td>${esc(a.tedarikciler.join(', '))}</td><td>${a.urunSayi}${a.gelen && a.gelen < a.kalemler.length ? `<span class="soluk">, ${a.gelenUrun} geldi</span>` : ''}</td><td>${durumRozeti(a)}</td><td class="n">${a.toplam ? dv(a.toplam) : ''}</td><td class="n">${a.ek ? dv(a.ek) : ''}</td><td class="n">${a.odenen ? dv(a.odenen) : ''}</td><td class="n">${borcYaz(a) ? `<b class="gec">${borcYaz(a)}</b>` : ''}${fazlaYaz(a) ? `<div class="soluk">${fazlaYaz(a)} fazla</div>` : ''}</td></tr>`).join('')}</tbody></table></div>
        <div class="liste dar-liste">${l.map((a) => alimSatir(a)).join('')}</div>`}`;
    $$('[data-suz]').forEach((b) => (b.onclick = () => { T.suz = b.dataset.suz; ciz(); }));
    $('#tl-tekne').onchange = (e) => { T.tekne = e.target.value; ciz(); };
    $('#tl-excel').onclick = () => listeIndir('Satin_alma', ['Talep', 'Tarih', 'Tekne', 'Ürün', 'Ölçü, marka', 'Tedarikçi', 'İstenen', 'Gelen', 'Birim', 'Tutar', 'Para', 'Tutar €', 'Durum'], l.flatMap((a) => a.kalemler.map((m) => [a.kod, a.tarih, tekneAdi(a.tekne), m.urun, m.marka, tedAd(m.tedarikci), Number(m.miktar) || null, m.hazir == null ? null : Number(m.hazir), m.birim, m.odenen == null ? null : Number(m.odenen), m.odenen == null ? '' : m.doviz, m.gerceklesen == null ? null : Number(m.gerceklesen), DURUM[a.durum][0]])));
    baglaSatirlar(icerik, () => gorSatinalma('talepler'));
  };
  ciz();
}

// ------------------------------------------------------------------ ödenecekler: tedarikçi tedarikçi, para birimi para birimi
function odenecek() {
  const l = tedarikciBorclari(), borclu = l.filter((b) => b.borcE > 0), fazla = l.filter((b) => paraKumesi(b.fazla)), birim = borclu.reduce((o, b) => { for (const [d, n] of Object.entries(b.borc)) o[d] = (o[d] || 0) + n; return o; }, {});
  const satirlar = borclu.flatMap((b) => b.satirlar.filter((x) => x.t.borc.length)), yakin = satirlar.filter((x) => x.t.vade).sort((x, y) => x.t.vade.localeCompare(y.t.vade))[0];
  icerik.innerHTML = `${sekmeler('odenecek')}<div class="sayilar"><div class="sayi-kutu vurgu"><div class="e">Tedarikçilere borç</div><b>${paraKumesi(birim) || 'Yok'}</b><div class="a">${borclu.length ? `toplamı ${dv(topla(borclu, (b) => b.borcE))}, ${borclu.length} yere` : 'Gelen malın hepsi ödendi'}</div></div>
      <div class="sayi-kutu"><div class="e">En yakın ödeme günü</div><b>${yakin ? gunAy(yakin.t.vade) : 'Yazılmadı'}</b><div class="a">${yakin ? esc(yakin.t.ad) : 'Fişte yazarsan nakit planına girer'}</div></div>
      ${fazla.length ? `<div class="sayi-kutu"><div class="e">Fazla ödenen</div><b>${paraKumesi(fazla.reduce((o, b) => { for (const [d, n] of Object.entries(b.fazla)) o[d] = (o[d] || 0) + n; return o; }, {}))}</b><div class="a">${esc(fazla.map((b) => b.ad).join(', '))}</div></div>` : ''}</div>
    ${borclu.map((b) => `<section class="bolum"><div class="bb-satir"><h2><a href="#/tedarikci/${encodeURIComponent(b.k)}" style="color:inherit;text-decoration:none">${esc(b.ad)}</a></h2><b class="n">${paraKumesi(b.borc)}</b></div><div class="liste">${b.satirlar.filter((x) => x.t.borc.length).map(({ a, t }) => `<div class="kalem" data-git="#/satinalma/${a.kod}" role="button" tabindex="0"><span class="esnek"><span class="ad">${esc(tekneAdi(a.tekne))}</span><span class="soluk" style="display:block">${a.kod}, ${t.vade ? `<span class="${t.vade < bugun() ? 'gec' : ''}">ödeme günü ${gunAy(t.vade)}</span>` : 'ödeme günü yazılmadı'}</span></span><b class="n">${parcaYaz(t.borc)}</b><button type="button" class="btn kucuk" data-ode="${a.kod}" data-ted="${esc(b.k)}">Öde</button></div>`).join('')}</div></section>`).join('') || '<div class="kutu dolgu soluk">Ödenecek borç yok.</div>'}`;
  const yenile = () => gorSatinalma('odenecek');
  baglaSatirlar(icerik, yenile);
  $$('[data-ode]').forEach((b) => (b.onclick = () => odemePenceresi(V.alim.find((a) => a.kod === b.dataset.ode), { ted: b.dataset.ted }, yenile)));
}

// ------------------------------------------------------------------ hortum ve kablo: hat hat yazılanların çap toplamı
function hortum() {
  const g = new Map(), tekneler = V.siparisler.filter((s) => alinacaklar(s.id).some((k) => k.cins));
  for (const s of tekneler) {
    const once = istenenler(s.id);
    for (const k of alinacaklar(s.id)) {
      if (!k.cins) continue;
      if (!g.has(k.cins.a)) g.set(k.cins.a, { ...k.cins, ted: k.ted, tekne: new Map() });
      const kalan = topla(k.hatlar.filter((h) => !once.has(h.kod)), (h) => h.miktar);
      g.get(k.cins.a).tekne.set(s.id, { miktar: k.miktar, kalan, hatlar: k.hatlar, once });
    }
  }
  const cap = (x) => Number(String(x.olcu).replace(',', '.').match(/[\d.]+/)?.[0]) || 0, l = [...g.values()].sort((a, b) => a.tur.localeCompare(b.tur, 'tr') || a.urun.localeCompare(b.urun, 'tr') || cap(a) - cap(b));
  const m = (n) => `${adetFmt(n)} m`;
  const tablo = (tur) => { const x = l.filter((y) => y.tur === tur); return !x.length ? '' : `<section class="bolum"><h2>${tur === 'Hortum' ? 'Hortumlar, çapına göre' : 'Kablolar, kalınlık ve renge göre'}</h2><div class="kutu"><table class="t sabit"><thead><tr><th scope="col">${tur}</th>${tekneler.map((s) => `<th scope="col" class="n">${esc(kisaAd(s))}</th>`).join('')}<th scope="col" class="n">Toplam</th><th scope="col" class="n">Kalan</th></tr></thead><tbody>
      ${x.map((y) => `<tr data-ac data-hat="${esc(y.a)}"><th scope="row"><button type="button" class="satir-ac">${esc(y.olcu)}</button><div class="soluk">${esc(y.urun)}${y.ted ? `, ${esc(tedAd(y.ted))}` : ''}</div></th>${tekneler.map((s) => `<td class="n">${y.tekne.has(s.id) ? m(y.tekne.get(s.id).miktar) : ''}</td>`).join('')}<td class="n"><b>${m(topla([...y.tekne.values()], (t) => t.miktar))}</b></td><td class="n">${topla([...y.tekne.values()], (t) => t.kalan) ? m(topla([...y.tekne.values()], (t) => t.kalan)) : '<span class="rozet tamam">istendi</span>'}</td></tr>
        <tr hidden data-hatlar="${esc(y.a)}"><td colspan="${tekneler.length + 3}">${[...y.tekne].map(([id, t]) => `<div style="padding:3px 0"><b>${esc(sipAd(id))}</b> <span class="soluk">${t.hatlar.map((h) => `${esc(h.ad)} ${m(h.miktar)}${t.once.has(h.kod) ? ` (${t.once.get(h.kod)})` : ''}`).join(' · ')}</span></div>`).join('')}</td></tr>`).join('')}</tbody></table></div></section>`; };
  icerik.innerHTML = `${sekmeler('hortum')}<p class="soluk" style="margin:0 0 4px">Hat hat yazılanlar burada cins ve çapa göre toplanır. Satıra dokununca hatları açılır; kalan, daha istenmemiş metredir.</p>${tablo('Hortum')}${tablo('Kablo')}${l.length ? '' : '<div class="bos">Listelerde metreyle yazılmış hortum ya da kablo yok.</div>'}`;
  $$('[data-hat]').forEach((tr) => (tr.onclick = () => { const x = $$('[data-hatlar]').find((y) => y.dataset.hatlar === tr.dataset.hat); x.hidden = !x.hidden; }));
}
