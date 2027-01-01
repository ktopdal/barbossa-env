// Barbossa ERP - müşteri bilgilendirmeleri: hangi müşteriye özet en son ne zaman gitti, sıradaki ne zaman; özet belgesinin verisi
// Kayıt: nakit_ayarlar 'bilgi:<sipariş>:<gün>' { gun, no, yol: 'pdf' | 'elle', v: belgede yazan her şey, foto: [depodaki yol], odeme: [hareket no] }
import { V, ayar, ayarSayi, kayitlar, tekneOzeti, musteri, bugun, gunEkle, gunAy, tTarih, dv, kurYaz, harEUR, cariE, tahsilatIadesi, tamIade, kalemKisa, bittiMi, yapiliyor, isoGun, topla } from './veri.js';
import { musteriler, siparisMusterisi, stokMu } from './musteri.js';
import { veBagla } from './ortak.js';
import { kisiselKaydi, secimler, girildi, govdeRengi, ustRengi } from './kisisel.js';
import { opsiyonlar, opsiyonKaydi, dahiller, modelHarfi, KABIN } from './opsiyon.js';
import { belgeler } from './belge.js';

const ILETISIM = '0534 085 66 06   barbossa.com.tr'; // sitemizde de yazan müşteri hattı
const farkGun = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
export const bilgiAraligi = () => ayarSayi('bilgi_gun') || 15;
export const bilgiler = (id) => kayitlar(`bilgi:${id}:`).filter((r) => r.gun).sort((a, b) => a.gun.localeCompare(b.gun));

// Sıradaki bilgilendirme: son gidenden 15 gün sonra; hiç gitmediyse şimdi. Teslim edilen ve stok tekneleri izlenmez
export function bilgiDurumu(s, M = musteriler()) {
  const l = bilgiler(s.id), son = l[l.length - 1] || null, g = V.h.today, sonraki = son ? gunEkle(son.gun, bilgiAraligi()) : g;
  let h = {}; try { h = JSON.parse(ayar('hatirlatma') || '{}'); } catch { /* ayar bozuksa susmaz */ }
  const k = `bilgi:${s.id}`, ert = h.ertele?.[k] > g ? h.ertele[k] : '', kapali = h.once?.[k] === -1, izle = !stokMu(s) && M.find((m) => m.siparisler.some((x) => x.id === s.id))?.asama !== 'teslim';
  return { s, k, son, sonraki, sayi: l.length, kalan: farkGun(g, sonraki), ert, kapali, izle, aktif: izle && !kapali && !ert && sonraki <= g };
}
export function bilgilendirmeler() { if (!V.h) return []; const M = musteriler(); return V.siparisler.map((s) => bilgiDurumu(s, M)).filter((x) => x.izle).sort((a, b) => a.sonraki.localeCompare(b.sonraki)); }
export const bilgiYazisi = (x) => (!x.son ? 'Henüz özet gitmedi' : `Son özet ${gunAy(x.son.gun)}${x.kapali ? '' : x.kalan > 0 ? `, sıradaki ${gunAy(x.sonraki)}` : x.kalan === 0 ? ', yenisi bugün' : `, yenisi ${-x.kalan} gün gecikti`}`);

// ------------------------------------------------------------------ belgede yazacaklar: iç not, maliyet ve tedarikçi girmez; tahmini bitiş günü, geçmediyse girer
const taksitAdi = (k) => { const a = kalemKisa(k || 'Taksit').replace(/tahsilatı?$/i, 'ödemesi').replace(/^son taksit.*$/i, 'Son taksit'); return a[0].toLocaleUpperCase('tr-TR') + a.slice(1); };
const liste = (l) => (l.some((x) => x.includes(',')) ? l.join('; ') : veBagla(l));
export function ozetVerisi(s, { not = '', gun = bugun() } = {}) {
  const t = tekneOzeti(s), kart = siparisMusterisi(s.id)?.kayit || {}, d = s.para_birimi, kesim = tTarih(V.h.kesim);
  const l = bilgiler(s.id), once = l.filter((x) => x.gun < gun).pop() || null, bugunku = l.find((x) => x.gun === gun);
  // Hesap dökümü: sözleşme, önce alınanlar, sonra tek tek gelenler; uzarsa eskileri tek satırda
  const gelen = t.gelenler.filter((h) => h.kategori !== 'İade').map((h) => ({ h, e: cariE(h) })).reverse(), eski = gelen.length > 8 ? gelen.splice(0, gelen.length - 7) : [];
  let kalan = t.bedel ?? (t.kalan ?? 0) + topla([...eski, ...gelen], (x) => x.e);
  const dokum = [t.bedel != null ? { gun: '', ad: 'Sözleşme bedeli', odenen: null, kalan } : { gun: kesim, ad: 'Devreden bakiye', odenen: null, kalan }], alinan = Number(s.onceden_alinan) || 0;
  const dus = (g, ad, e, iso) => { kalan = Math.round((kalan - e) * 100) / 100; dokum.push({ gun: g, ad, odenen: e, kalan, ...(iso ? { iso } : {}) }); };
  if (alinan && t.bedel != null) dus(`${kesim} öncesi`, 'Alınan ödemeler', alinan);
  if (eski.length) dus(`${tTarih(eski[eski.length - 1].h.tarih)} ve önce`, `${eski.length} ödeme`, topla(eski, (x) => x.e));
  for (const { h, e } of gelen) dus(tTarih(h.tarih), tahsilatIadesi(h) ? 'İade' : h.doviz === d ? 'Ödeme' : `${dv(h.tutar, h.doviz)}${h.doviz === 'TRY' && e ? ` (kur ${kurYaz(h.tutar / e)})` : ''}`, e, h.yon === 'giris' && !tamIade(h) ? h.tarih : '');
  // Ödeme günleri: önce ödenmişler düşer, yine sığmazsa sondakiler toplanır
  let plan = t.taksitler.filter((p) => p.tutar != null && p.durum !== 'opsiyonel').map((p) => ({ ad: taksitAdi(p.kalem), gun: p.vade, tutar: Number(p.tutar), kalan: p._kalan }));
  while (plan.length > 9 && plan[0].kalan <= 0) plan.shift();
  if (plan.length > 9) { const son = plan.splice(8); plan.push({ ad: `Sonraki ${son.length} taksit`, gun: son[0].gun, tutar: topla(son, (x) => x.tutar), kalan: topla(son, (x) => x.kalan) }); }
  const plansiz = Math.round(((t.kalan ?? 0) - topla(t.acikTaksit, (p) => p._kalan)) * 100) / 100;
  if (plansiz >= 1) plan.push({ ad: 'Kalan bakiye', gun: null, tutar: plansiz, kalan: plansiz });
  const satir = (m) => ({ k: m.kod || m.urun, ad: m.urun, h: m.hazir == null ? null : Number(m.hazir), ...(bittiMi(m) && isoGun(m.marka) && m.marka <= gun ? { gun: m.marka } : {}), ...(yapiliyor(m) && isoGun(m.birim) ? { bas: m.birim } : {}), ...(yapiliyor(m) && isoGun(m.marka) && m.marka >= gun ? { bit: m.marka } : {}) });
  const v = { no: bugunku?.no ?? (once?.no || l.filter((x) => x.gun < gun).length) + 1, gun, once: once?.gun || null, sonraki: gunEkle(gun, bilgiAraligi()), ad: kart.ad || musteri(s), model: s.model || s.ad, motor: s.motor || (V.maliyet.some((m) => m.kapsam === 'tekne' && m.siparis_id === s.id && /^Müşteriye ait/.test(m.urun)) ? 'Motor müşteriye ait' : ''),
    teslim: s.teslim_hedefi || null, para: d, bedel: t.bedel, odenen: t.tahsil, kalan: t.kalan, gecen: t.geciken, dokum: t.kalan == null ? [] : dokum, plan: t.kalan == null ? [] : plan, parcalar: t.parcalar.map(satir), asamalar: t.asamalar.map(satir), not: not.trim(), iletisim: ILETISIM };
  Object.assign(v, secimVerisi(s));
  v.donem = donemde(v, once, t, gun);
  return { v, odeme: t.gelenler.map((h) => h.id) };
}
// Kişiselleştirme ve opsiyon sayfaları; girilmemişse mektup tek sayfa kalır.
// Görünümler: yandan; birinci sayfanın boş kutularına girecekler; kişiselleştirme sayfası; opsiyon sayfası; opsiyon sayfası yoksa kişiselleştirme sayfası
const FOTO = {
  s: ['side', ['aft', 'cabin'], ['aft', 'salon', 'galley', 'bath'], ['top', 'cabin'], ['aft', 'salon', 'galley', 'bath']],
  f: ['fly', ['cabin'], ['cabin', 'galley', 'bath'], ['salon'], ['salon', 'galley', 'cabin', 'bath']],
  a: ['alya', ['a8-cockpit'], ['a8-cockpit', 'a8-galley', 'a8-bath'], ['a8-interior', 'a8-helm'], ['a8-cockpit', 'a8-interior', 'a8-galley', 'a8-helm']],
};
export const ilkSayfaGorunumleri = (model) => (FOTO[modelHarfi(model)] || [, []])[1];
export const butunGorunumler = (model) => [...new Set((FOTO[modelHarfi(model)] || []).flat())];
// ilk: birinci sayfada kullanılan görünümler; onlar arka sayfalarda yinelenmez
export function gorunumPayla(model, ilk = [], opsiyonlu = true) {
  const [yan, , iki, uc, tek] = FOTO[modelHarfi(model)] || ['', [], [], [], []], f = (opsiyonlu ? iki : tek).filter((g) => !ilk.includes(g)).slice(0, 3);
  return { f: yan ? [yan, ...f] : [], e: opsiyonlu ? uc.filter((g) => !ilk.includes(g) && !f.includes(g)) : [] };
}
function secimVerisi(s) {
  const y = {}, { _k, ...r } = kisiselKaydi(s.id), o = opsiyonlar(s), kabin = KABIN[opsiyonKaydi(s.id).kabin] || '', b = belgeler(s.id).map((x) => x.ad);
  if (girildi(s)) {
    y.kisi = { r, ...gorunumPayla(s.model, [], !!o.length), l: secimler(s).map((x) => ({ k: x.k, ...(x.no ? { no: x.no } : {}), ad: x.ad, ...(x.c ? { d: x.c.ad, ...(x.c.kod ? { kod: x.c.kod } : {}), ...(x.c.renk ? { renk: x.c.renk } : {}), ...(x.c.gorsel ? { g: x.c.gorsel } : {}) } : x.son ? { son: x.son } : {}) })) };
    if (govdeRengi(r)) y.renk = { g: govdeRengi(r), u: ustRengi(r) };
  }
  if (o.length) y.ops = { l: o.map((x) => ({ k: x.k, ad: x.ad, not: x.not })), dahil: [...dahiller(s.model), ...(kabin ? [{ ad: `Misafir kabini: ${kabin}`, not: '' }] : [])] };
  if (b.length) y.belge = b;
  return y;
}
// Son özetten bu yana değişenler; ilk özette son 15 günün ödemeleri ve bitiş günü yazılmış işler
function donemde(v, once, t, gun) {
  const l = [], eski = new Map([...(once?.v?.parcalar || []), ...(once?.v?.asamalar || [])].map((x) => [x.k, Number(x.h) || 0])), sinir = gunEkle(gun, -bilgiAraligi());
  const yeni = (x) => (once?.v ? Number(x.h) >= 1 && !(eski.get(x.k) >= 1) : Number(x.h) >= 1 && x.gun >= sinir), adlar = (ad, cok, x) => { if (x.length) l.push(`${x.length > 1 ? cok : ad}: ${liste(x.map((y) => y.ad))}.`); };
  adlar('Hazır olan parça', 'Hazır olan parçalar', v.parcalar.filter(yeni));
  adlar('Biten aşama', 'Biten aşamalar', v.asamalar.filter(yeni));
  const baslayan = (x) => Number(x.h) > 0 && Number(x.h) < 1 && (once?.v ? !(eski.get(x.k) > 0) : x.bas >= sinir);
  adlar('Yapımına başlanan parça', 'Yapımına başlanan parçalar', v.parcalar.filter(baslayan));
  adlar('Başlayan aşama', 'Başlayan aşamalar', v.asamalar.filter(baslayan));
  const yeniPara = t.gelenler.filter((h) => h.kategori !== 'İade' && (once?.odeme ? !once.odeme.includes(h.id) : h.tarih >= sinir)).reverse(), gelen = yeniPara.filter((h) => h.yon === 'giris');
  // Seçimler: öncekinden beri yeni ya da değişen, ve sizden beklenenler
  const kucuk = (x) => x.ad.toLocaleLowerCase('tr-TR').replace(/ \(.*\)$/, ''), eskiK = new Map((once?.v?.kisi?.l || []).map((x) => [x.k, `${x.d || ''}${x.kod || ''}`])), sec = (v.kisi?.l || []).filter((x) => x.d && once?.v && eskiK.get(x.k) !== `${x.d}${x.kod || ''}`);
  if (sec.length) l.push(eskiK.size ? `Seçimlerinizde değişen: ${liste(sec.map((x) => `${kucuk(x)} ${x.d}`))}.` : 'Renk ve malzeme seçimleriniz işlendi; ayrıntısı arka sayfada.');
  const eskiO = new Set((once?.v?.ops?.l || []).map((x) => x.k)), ops = once?.v ? (v.ops?.l || []).filter((x) => !eskiO.has(x.k)) : [];
  if (ops.length) l.push(eskiO.size || ops.length < 4 ? `Eklenen opsiyon: ${liste(ops.map((x) => x.ad))}.` : `${ops.length} opsiyonunuz işlendi; listesi arka sayfada.`);
  if (gelen.length > 2) l.push(`${gelen.length} ödeme alındı, toplam ${dv(topla(gelen, (h) => harEUR(h)), v.para)}.`); else for (const h of gelen) l.push(`${gunAy(h.tarih)}: ${dv(harEUR(h) ?? 0, v.para)} ödeme alındı.`);
  for (const h of yeniPara.filter(tahsilatIadesi)) l.push(`${gunAy(h.tarih)}: ${dv(harEUR(h) ?? 0, v.para)} iade edildi.`);
  const bekle = (v.kisi?.l || []).filter((x) => !x.d), gunler = new Set(bekle.map((x) => x.son || '')), ortak = gunler.size === 1 && [...gunler][0];
  if (bekle.length) l.push(`Sizden beklenen seçim: ${liste(bekle.map((x) => `${kucuk(x)}${x.son && !ortak ? ` (en geç ${gunAy(x.son)})` : ''}`))}.${ortak ? ` En geç ${gunAy(ortak)}.` : ''}`);
  return l;
}
