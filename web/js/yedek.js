// Barbossa ERP - yedek: bütün kayıtları tek Excel dosyasına indirir ve o dosyadan geri yükler; listeleri Excel olarak verir
import { sb, D, $, hepsiniGetir, hataVarsa, sayfalarYukle, indir, modal, esc, bildir, dosyaMetni } from './ortak.js';
import { xlsx, xlsxOku, gunOku } from './excel.js';
import { gunluksuz } from './gunluk.js';
import { V, yukle, gercekte, tekneOzeti, bugun, gunAy, sipAd, harEUR, ayarYaz } from './veri.js';

const GUN_ALANI = new Set(['tarih', 'vade', 'teslim_hedefi', 'odeme_gunu']);
// Tablo -> satırlar; önde okunur ek kolonlar, ardından veritabanındaki bütün alanlar
const tablo = (l, ek = {}) => {
  if (!l.length) return [['Kayıt yok']];
  const alan = [...new Set(l.flatMap((r) => Object.keys(r).filter((k) => k[0] !== '_')))];
  const hucre = (k, v) => (v !== null && typeof v === 'object' ? JSON.stringify(v) : typeof v === 'string' && !GUN_ALANI.has(k) ? { v, metin: true } : v);
  return [[...Object.keys(ek), ...alan], ...l.map((r) => [...Object.values(ek).map((f) => f(r)), ...alan.map((k) => hucre(k, r[k]))])];
};
const saatDakika = () => { const t = new Date(); return `${String(t.getHours()).padStart(2, '0')}${String(t.getMinutes()).padStart(2, '0')}`; };
// Telefonda paylaş menüsü (Dosyalar, WhatsApp, e-posta), bilgisayarda doğrudan indirme. Vazgeçilirse false döner.
async function ver(dosya) {
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [dosya] })) {
    try { await navigator.share({ files: [dosya] }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  }
  indir(dosya);
  return true;
}
// Ekrandaki listeyi Excel olarak verir
export async function listeIndir(ad, baslik, satirlar) {
  const blob = xlsx([[ad.replace(/_/g, ' ').slice(0, 31), [baslik, ...satirlar]]]);
  if (await ver(new File([blob], `Barbossa_${dosyaMetni(ad)}_${bugun()}_${saatDakika()}.xlsx`, { type: blob.type }))) bildir('Excel dosyası hazır');
}

const EK_TABLO = ['kalemler', 'sayfa_notlari', 'paketler', 'talepler', 'talep_hareketleri', 'profiller', 'usta_gruplari:kullanici_id', 'kalem_fiyatlari:kalem_id', 'talep_fiyatlari:talep_id'];
async function yedekDosyasi() {
  const [, , dk, ...t] = await Promise.all([yukle(), sayfalarYukle(), sb.from('nakit_ayarlar').select('*').like('anahtar', 'deneme:%').order('anahtar'), ...EK_TABLO.map((x) => { const [ad, sira] = x.split(':'); return hepsiniGetir(ad, '*', sira || 'id'); })]);
  [dk, ...t].forEach((r) => hataVarsa(r.error));
  const [kalem, not, paket, talep, talepHar, kisi, ustaGrup, kalemFiyat, talepFiyat] = t.map((r) => r.data);
  const sayfaAd = (id) => D.sayfalar.find((s) => s.id === id)?.ad || '', grupAd = (id) => D.gruplar.find((g) => g.id === id)?.ad || '';
  const tekne = { tekne: (r) => sipAd(r.siparis_id) }, liste = { liste: (r) => sayfaAd(r.sayfa_id) }, saat = saatDakika();
  const deneme = dk.data.length ? [['Deneme kayıtları', tablo(dk.data)]] : []; // hiçbir toplama karışmaz; yedekten dönülünce o da geri gelir
  const blob = gercekte(() => xlsx([
    ['Özet', [['Bilgi', 'Değer', 'Para'], ['Yedek tarihi', bugun(), `saat ${saat.slice(0, 2)}.${saat.slice(2)}`], ['Elimizde kalan', V.h.kasaEUR, '€'], ['Kasadaki TL', V.h.kasa.TRY || 0, 'TL'], ['Müşterilerden alacak', V.siparisler.reduce((a, s) => a + (tekneOzeti(s).kalan || 0), 0), '€'],
      ...V.siparisler.map((s) => [`${s.ad}, kalan alacak`, tekneOzeti(s).kalan, '€'])]],
    ['Siparişler', tablo(V.siparisler, { 'tahsil edilen': (s) => tekneOzeti(s).tahsil, 'kalan alacak': (s) => tekneOzeti(s).kalan })],
    ['Para hareketleri', tablo(V.hareket, { ...tekne, 'euro karşılığı': harEUR })],
    ['Plan', tablo(V.plan, { ...tekne, 'kalan tutar': (p) => p._kalan })],
    ['Satın alma', tablo(V.maliyet.filter((m) => m.kapsam === 'satinalma'), tekne)],
    ['Maliyet ve üretim', tablo(V.maliyet.filter((m) => m.kapsam !== 'satinalma'), tekne)],
    ['Envanter', tablo(kalem, { ...liste, grup: (k) => grupAd(k.grup_id) })],
    ['Envanter fiyatları', tablo(kalemFiyat)], ['Liste notları', tablo(not, liste)], ['Paketler', tablo(paket, liste)],
    ['Usta talepleri', tablo(talep, liste)], ['Talep geçmişi', tablo(talepHar)], ['Talep fiyatları', tablo(talepFiyat)],
    ['Listeler', tablo(D.sayfalar)], ['Ürün grupları', tablo(D.gruplar)], ['Kullanıcılar', tablo(kisi)], ['Usta grupları', tablo(ustaGrup)], ['Ayarlar', tablo(Object.values(V.ayar))], ...deneme,
  ]));
  return [new File([blob], `Barbossa_ERP_Yedek_${bugun()}_${saat}.xlsx`, { type: blob.type }), `${bugun()} ${saat.slice(0, 2)}:${saat.slice(2)}`];
}
export async function yedekIndir() {
  const [dosya, zaman] = await yedekDosyasi();
  if (!await ver(dosya)) return null;
  await ayarYaz('son_yedek', zaman);
  return dosya.name;
}

// ------------------------------------------------------------------ yedekten dönme
// Sayfalar adından değil kolonlarından tanınır; eski yedekler de okunur. Kimlik numaraları veritabanınca verildiği için geri gelen satırların bağlantıları yeni numaralara çevrilir.
const TABLO = [
  ['urun_gruplari', 'Ürün grubu', (k) => k.has('ad') && k.has('sira') && !k.has('tur') && !k.has('model') && !k.has('sayfa_id')], ['sayfalar', 'Malzeme listesi', (k) => k.has('tur') && k.has('aktif')], ['siparisler', 'Sipariş', (k) => k.has('sozlesme_bedeli')],
  ['nakit_plan', 'Planlanan para', (k) => k.has('vade') && k.has('ozel_kur')], ['nakit_hareketleri', 'Para hareketi', (k) => k.has('karsi_taraf')], ['maliyet_kalemleri', 'Satın alma, maliyet ve üretim satırı', (k) => k.has('kapsam')],
  ['kalemler', 'Envanter ürünü', (k) => k.has('grup_id') && k.has('tedarikci_kodu')], ['kalem_fiyatlari', 'Envanter fiyatı', (k) => k.has('kalem_id') && k.has('birim_fiyat')], ['sayfa_notlari', 'Liste notu', (k) => k.has('durum_notu')], ['paketler', 'Paket', (k) => k.has('opsiyonel')],
  ['nakit_ayarlar', 'Ayar, müşteri, tedarikçi, personel, düzenli ödeme, opsiyon ve kişiselleştirme kartı', (k) => k.has('anahtar')],
];
const SIP_ANAHTAR = /^(bilgi|opsiyon|kisisel|belge|teslim):(\d+)(.*)$/; // bir siparişe ait kayıtların anahtarı
const SAYILMAZ = new Set(['olusturma', 'olusturan']), BAG = { sayfa_id: 'sayfalar', grup_id: 'urun_gruplari', siparis_id: 'siparisler', plan_id: 'nakit_plan', kalem_id: 'kalemler' };
const anahtar = (t) => (t === 'nakit_ayarlar' ? 'anahtar' : t === 'kalem_fiyatlari' ? 'kalem_id' : 'id'), bos = (v) => v == null || v === '';
const ayniMi = (a, b) => (bos(a) && bos(b)) || String(a) === String(b) || (!bos(a) && !bos(b) && Number.isFinite(Number(a)) && Math.abs(Number(a) - Number(b)) < 1e-9);

export async function yedekOku(dosya) {
  const s = await xlsxOku(dosya), y = {};
  for (const satirlar of Object.values(s)) {
    const b = satirlar[0] || [], k = new Set(b), t = TABLO.find(([, , f]) => f(k));
    if (!t || !k.has(anahtar(t[0]))) continue;
    const ilk = b.indexOf(anahtar(t[0])); // önündeki kolonlar yalnız okumak içindir
    (y[t[0]] = y[t[0]] || []).push(...satirlar.slice(1).filter((r) => !bos(r[ilk])).map((r) => Object.fromEntries(b.map((ad, i) => [ad, r[i] ?? null]).slice(ilk).map(([ad, v]) => [ad, GUN_ALANI.has(ad) && typeof v === 'number' ? gunOku(v) : v]))));
  }
  if (!y.siparisler || !y.nakit_hareketleri || !y.kalemler) throw new Error('Bu dosya programın indirdiği yedek değil');
  const simdi = {}, fark = {};
  for (const [t] of TABLO) {
    if (!y[t]) continue;
    const r = t === 'nakit_ayarlar' ? await sb.from(t).select('*').not('anahtar', 'like', 'gecmis:%').not('anahtar', 'like', 'bildirim_giden:%') : await hepsiniGetir(t, '*', anahtar(t));
    hataVarsa(r.error);
    const a = anahtar(t), atla = (x) => t === 'nakit_ayarlar' && /^(son_yedek|kur_ing|kur_tcmb|bildirim_son|bildirim_kuyrugu)$|^bildirim_giden:/.test(x.anahtar), var_ = new Map((simdi[t] = r.data).map((x) => [String(x[a]), x])), yedekte = new Set(y[t].map((x) => String(x[a])));
    fark[t] = { ekle: y[t].filter((x) => !var_.has(String(x[a])) && !atla(x)), sil: r.data.filter((x) => !yedekte.has(String(x[a])) && !atla(x)),
      degis: y[t].filter((x) => var_.has(String(x[a])) && !atla(x)).map((x) => { const e = var_.get(String(x[a])), d = Object.keys(x).filter((k) => k in e && !SAYILMAZ.has(k) && !(t === 'kalem_fiyatlari' && k === 'fiyat') && !ayniMi(x[k], e[k])); return d.length ? { a: e[a], y: Object.fromEntries(d.map((k) => [k, !bos(x[k]) ? x[k] : typeof e[k] === 'string' && !GUN_ALANI.has(k) && t !== 'nakit_ayarlar' ? '' : null])) } : null; }).filter(Boolean) };
  }
  return fark;
}

async function uygula(fark, ilerle) {
  const yeniNo = {}; // tablo -> eski numara -> yeni numara
  const bagla = (t, x) => {
    const y = { ...x };
    for (const [k, hedef] of Object.entries(BAG)) if (k in y && yeniNo[hedef]?.has(String(y[k]))) y[k] = yeniNo[hedef].get(String(y[k]));
    if (t === 'maliyet_kalemleri' && y.sistem) y.sistem = String(y.sistem).replace(/\bb:(\d+)/g, (h, n) => (yeniNo[t]?.has(n) ? 'b:' + yeniNo[t].get(n) : h));
    if (t === 'nakit_ayarlar' && /^musteri:/.test(y.anahtar || '') && y.deger) { try { const m = JSON.parse(y.deger); if (m.siparisler) { m.siparisler = m.siparisler.map((n) => yeniNo.siparisler?.get(String(n)) ?? n); y.deger = JSON.stringify(m); } } catch { /* olduğu gibi kalır */ } }
    if (t === 'nakit_ayarlar') { const m = String(y.anahtar || '').match(SIP_ANAHTAR), no = m && yeniNo.siparisler?.get(m[2]); if (no) y.anahtar = `${m[1]}:${no}${m[3]}`; }
    return y;
  };
  let n = 0;
  const say = (x) => { n += x; ilerle(n); };
  for (const [t] of [...TABLO].reverse()) { // önce silinecekler: alt kayıtlardan başlayarak
    const l = fark[t]?.sil || [], a = anahtar(t);
    for (let i = 0; i < l.length; i += 200) { hataVarsa((await sb.from(t).delete().in(a, l.slice(i, i + 200).map((x) => x[a]))).error); say(Math.min(200, l.length - i)); }
  }
  for (const [t] of TABLO) {
    const f = fark[t], a = anahtar(t);
    if (!f) continue;
    yeniNo[t] = new Map();
    // Kabuk malzemesi, onu gösteren satın alma satırlarından önce girer
    const l = t === 'maliyet_kalemleri' ? [...f.ekle].sort((x, y) => (x.kapsam === 'satinalma') - (y.kapsam === 'satinalma')) : f.ekle;
    const obek = t === 'maliyet_kalemleri' ? [l.filter((x) => x.kapsam !== 'satinalma'), l.filter((x) => x.kapsam === 'satinalma')] : [l];
    for (const o of obek) for (let i = 0; i < o.length; i += 200) {
      const p = o.slice(i, i + 200), alan = [...new Set(p.flatMap((x) => Object.keys(x).filter((k) => !bos(x[k]) && !(a === 'id' && k === 'id') && k !== 'olusturan')))];
      const satir = p.map((x) => { const y = bagla(t, x); return Object.fromEntries(alan.map((k) => [k, bos(y[k]) ? undefined : y[k]]).filter(([, v]) => v !== undefined)); });
      // Alanları farklı satırlar ayrı ayrı gider; boş alanlara veritabanının kendi boş değeri yazılsın
      const kume = new Map();
      satir.forEach((y, j) => { const k = Object.keys(y).join(); if (!kume.has(k)) kume.set(k, []); kume.get(k).push([y, p[j]]); });
      for (const g of kume.values()) { const r = await sb.from(t).insert(g.map(([y]) => y)).select(a); hataVarsa(r.error); if (a === 'id') g.forEach(([, e], j) => yeniNo[t].set(String(e.id), r.data[j].id)); }
      say(p.length);
    }
    for (let i = 0; i < f.degis.length; i += 12) { (await Promise.all(f.degis.slice(i, i + 12).map((x) => sb.from(t).update(bagla(t, x.y)).eq(a, x.a)))).forEach((r) => hataVarsa(r.error)); say(Math.min(12, f.degis.length - i)); }
  }
  await baglariYenile(yeniNo);
}

// Yeniden açılan tekne ya da kabuk malzemesi yeni numara alır; ona bakan, değişmemiş satırlar da yeni numarayı göstersin
async function baglariYenile(yeniNo) {
  const mal = yeniNo.maliyet_kalemleri, sip = yeniNo.siparisler, yeniler = new Set([...(mal?.values() || [])].map(String));
  if (mal?.size) {
    const r = await sb.from('maliyet_kalemleri').select('id,sistem').like('sistem', '%b:%');
    hataVarsa(r.error);
    for (const x of r.data) { const y = x.sistem.replace(/\bb:(\d+)/g, (h, n) => (mal.has(n) && !yeniler.has(n) ? 'b:' + mal.get(n) : h)); if (y !== x.sistem) hataVarsa((await sb.from('maliyet_kalemleri').update({ sistem: y }).eq('id', x.id)).error); }
  }
  if (sip?.size) {
    const r = await sb.from('nakit_ayarlar').select('*').like('anahtar', 'musteri:%');
    hataVarsa(r.error);
    for (const x of r.data) { let m; try { m = JSON.parse(x.deger); } catch { continue; } const l = (m.siparisler || []).map((n) => sip.get(String(n)) ?? n); if (String(l) !== String(m.siparisler || [])) hataVarsa((await sb.from('nakit_ayarlar').update({ deger: JSON.stringify({ ...m, siparisler: l }) }).eq('anahtar', x.anahtar)).error); }
    const o = await sb.from('nakit_ayarlar').select('anahtar').or('anahtar.like.bilgi:%,anahtar.like.opsiyon:%,anahtar.like.kisisel:%,anahtar.like.belge:%,anahtar.like.teslim:%');
    hataVarsa(o.error);
    for (const { anahtar: a } of o.data) { const [, on, no, son] = a.match(SIP_ANAHTAR) || []; if (sip.has(no) && ![...sip.values()].map(String).includes(no)) hataVarsa((await sb.from('nakit_ayarlar').update({ anahtar: `${on}:${sip.get(no)}${son}` }).eq('anahtar', a)).error); }
  }
}

export async function yedekYukle(dosya, sonra) {
  let fark;
  bildir('Dosya okunuyor…');
  try { fark = await yedekOku(dosya); } catch (e) { bildir(e.message, true); return; }
  const l = TABLO.filter(([t]) => fark[t] && (fark[t].ekle.length || fark[t].sil.length || fark[t].degis.length)), n = l.reduce((x, [t]) => x + fark[t].ekle.length + fark[t].sil.length + fark[t].degis.length, 0);
  $('#bildirim').hidden = true;
  if (!n) { modal(`<h2>Fark yok</h2><p>Bu yedekteki kayıtlarla programdakiler aynı. Yüklenecek bir şey yok.</p><div class="dugmeler"><button class="btn" data-kapat>Tamam</button></div>`); return; }
  const gun = dosya.name.match(/(\d{4}-\d\d-\d\d)_(\d\d)(\d\d)/);
  modal(`<h2>Yedeğe dönülsün mü?</h2><p style="margin:4px 0 8px">${gun ? `${gunAy(gun[1], true)}, ${gun[2]}.${gun[3]} yedeği. ` : `${esc(dosya.name)}. `}Program o günkü hâline döner; aşağıdakiler değişir.</p>
    <div class="kutu"><table class="t"><thead><tr><th scope="col">Kayıt</th><th scope="col" class="n">Geri gelecek</th><th scope="col" class="n">Silinecek</th><th scope="col" class="n">Değişecek</th></tr></thead><tbody>${l.map(([t, ad]) => `<tr><th scope="row">${ad}</th><td class="n">${fark[t].ekle.length || ''}</td><td class="n">${fark[t].sil.length ? `<b class="gec">${fark[t].sil.length}</b>` : ''}</td><td class="n">${fark[t].degis.length || ''}</td></tr>`).join('')}</tbody></table></div>
    <p class="soluk" style="margin:8px 0 0">Önce şimdiki hâlin yedeği iner; yanlış dosyaysa onunla geri dönersin.</p>
    <div class="dugmeler"><button type="button" class="btn tehlike" id="yy">Yedeğe dön</button><button type="button" class="btn ikincil" data-kapat>Vazgeç</button></div>`, (m, kapat) => {
    $('#yy', m).onclick = async (e) => {
      e.target.disabled = true; e.target.textContent = 'Şimdiki hâl yedekleniyor…';
      try {
        const [once] = await yedekDosyasi();
        indir(once);
        await gunluksuz(() => uygula(fark, (x) => { e.target.textContent = `Yükleniyor, ${x} / ${n}`; }));
        const z = new Date().toISOString();
        await sb.from('nakit_ayarlar').insert({ anahtar: `gecmis:${z}:yedek`, deger: JSON.stringify({ z, t: 'yedek', i: 'yedek', n, l: [{ ad: dosya.name }] }), aciklama: '' });
        V.kalemler = null; await sayfalarYukle(); const g = await sb.from('urun_gruplari').select('*').order('sira'); D.gruplar = g.data || D.gruplar;
        kapat(); bildir('Program yedekteki hâline döndü'); sonra();
      } catch (x) { console.error(x); e.target.textContent = 'Yarıda kaldı, yeniden dene'; e.target.disabled = false; fark = await yedekOku(dosya); }
    };
  });
}
