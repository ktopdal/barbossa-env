// Barbossa ERP - hatırlatmalar: günü yaklaşan ödeme ve alacaklar, senetler (yalnızca yönetici)
import { sb, $, $$, icerik, esc, ikon, baslik, bekci, bildir, hataVarsa, modal, genisYazi } from './ortak.js';
import { V, yukle, gercekte, ayar, ayarSayi, ayarYaz, bugun, gunEkle, ayAdi, gunAy, tamGun, dv, eu, topla, katAdi, sipAd, musteri, kalemKisa, notMetni, DOVIZLER, SIMGE } from './veri.js';
import { formModal, planOde, planFormu, planBul, kartOdemesi, maliyetFormu, tekneSecenek } from './formlar.js';
import { duzenliPenceresi } from './duzenli.js';
import { bilgilendirmeler, bilgiAraligi } from './bilgi.js';
import { bilgiSatirlari, bagla as bilgiBagla } from './ozet.js';

const ONCE = [[0, 'Aynı gün'], [1, '1 gün önce'], [3, '3 gün önce'], [7, '1 hafta önce'], [14, '2 hafta önce'], [-1, 'Hatırlatma']];
const farkGun = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
export const senetMi = (p) => /senet/i.test(`${p.kalem || ''} ${p.notlar || ''}`);
// Hatırlatma ayarları tek kayıttadır: { once: { '48': 7 }, ertele: { '48': '2026-12-31' } }; anahtar plan satırının (ya da türeyen satırın) kimliği
const kayitli = () => { try { return JSON.parse(ayar('hatirlatma') || '{}'); } catch { return {}; } };
export async function hatirlatmaYaz(f) {
  const k = kayitli(), g = V.h.today;
  k.once = k.once || {}; k.ertele = k.ertele || {};
  f(k);
  for (const [id, gun] of Object.entries(k.ertele)) if (gun <= g) delete k.ertele[id];
  await ayarYaz('hatirlatma', JSON.stringify(k));
}

// ------------------------------------------------------------------ resmî tatil: senedin parası tatili izleyen ilk iş günü istenir
const SABIT = ['01-01', '04-23', '05-01', '05-19', '07-15', '08-30', '10-29'];
const DINI = ['2027-03-09', '2027-03-10', '2027-03-11', '2027-05-16', '2027-05-17', '2027-05-18', '2027-05-19']; // her yıl Diyanet takviminden eklenir
const tatilMi = (g) => [0, 6].includes(new Date(g + 'T00:00:00Z').getUTCDay()) || SABIT.includes(g.slice(5)) || DINI.includes(g);
const isGunu = (g) => { while (tatilMi(g)) g = gunEkle(g, 1); return g; };

// ------------------------------------------------------------------ liste
const adi = (p) => { const s = p.siparis_id && V.siparisler.find((x) => x.id === p.siparis_id); return `${p.yon === 'giris' && s ? `${musteri(s)}, ` : ''}${kalemKisa(p.kalem || katAdi(p.kategori))}`.replace(/^[A-ZÇĞİÖŞÜ]{3,}:\s*/, '').replace(/\s*\(senet\)/i, ''); };
// Günü ve tutarı olan bütün açık kalemler. Karttan kendiliğinden çekilen abonelikler katılmaz
export function hatirlatmalar() {
  const g = V.h.today, k = kayitli(), gen = ayarSayi('hatirlat_gun') ?? 3;
  return V.h.aktifPlan.filter((p) => p.vade && p._alt !== 'karttan').map((p) => {
    const id = String(p.id), senet = senetMi(p), once = k.once?.[id] ?? (senet ? Math.max(7, gen) : gen), ert = k.ertele?.[id] > g ? k.ertele[id] : '';
    return { id, p, senet, giris: p.yon === 'giris', ad: adi(p), kalan: farkGun(g, p.vade), once, ert, aktif: once >= 0 && !ert && gunEkle(p.vade, -once) <= g };
  }).sort((a, b) => a.p.vade.localeCompare(b.p.vade) || (b.p._eur || 0) - (a.p._eur || 0));
}
export const aktifSayi = () => (V.h ? hatirlatmalar().filter((x) => x.aktif).length + bilgilendirmeler().filter((x) => x.aktif).length : 0);

// Sabah bildirimi bu listeden yazılır: hangisinin vaktinin geldiğine o sabah sunucudaki program (supabase/functions/gunluk) bakar
export const kuyrukListe = () => ({
  l: hatirlatmalar().filter((x) => x.once >= 0 && x.kalan <= 100).map((x) => { const s = x.giris && x.p.siparis_id && V.siparisler.find((y) => y.id === x.p.siparis_id); return { a: s ? musteri(s) : x.ad.split(',')[0], n: x.p._kalan, d: x.p.doviz, v: x.p.vade, ...(x.giris ? { g: 1 } : {}), ...(x.senet ? { s: 1 } : {}), o: x.once, ...(x.ert ? { e: x.ert } : {}) }; }),
  b: bilgilendirmeler().filter((x) => !x.kapali).map((x) => ({ a: musteri(x.s), g: [x.son ? x.sonraki : '', x.ert].sort().pop() })),
});
// Verilen günün bildiriminde yer alacak kalemler (Web Push sayfası)
export const gunKalemleri = (gun) => hatirlatmalar().filter((x) => x.once >= 0 && !(x.ert && x.ert > gun) && gunEkle(x.p.vade, -x.once) <= gun && !(x.p.vade >= V.h.today && x.p.vade < gun));
let kuyrukBekler = 0;
export function kuyrukYaz() {
  clearTimeout(kuyrukBekler);
  kuyrukBekler = setTimeout(async () => {
    if (!V.h) return;
    const m = gercekte(() => JSON.stringify(kuyrukListe())); // deneme siparişi telefona hiç gitmez
    if (m === ayar('bildirim_kuyrugu')) return;
    const r = await sb.from('nakit_ayarlar').upsert({ anahtar: 'bildirim_kuyrugu', deger: m, aciklama: '' });
    if (!r.error) V.ayar.bildirim_kuyrugu = { anahtar: 'bildirim_kuyrugu', deger: m, aciklama: '' };
  }, 2500);
}

const neZaman = (x) => (x.kalan < 0 ? `${-x.kalan} gün gecikti` : x.kalan === 0 ? 'bugün' : x.kalan === 1 ? 'yarın' : `${x.kalan} gün kaldı`);
const senetGunu = (x) => (x.senet && x.kalan >= 0 && tatilMi(x.p.vade) ? `tatil, ${tamGun(isGunu(x.p.vade))} istenir` : '');
export const satir = (x, dugme = true) => `<div class="kalem" data-hat="${esc(x.id)}" role="button" tabindex="0"><span class="hat-gun ${x.kalan < 0 ? 'gecti' : x.kalan <= 1 ? 'yakin' : ''}"><b>${Number(x.p.vade.slice(8))}</b>${ayAdi(x.p.vade).slice(0, 3)}</span>
    <span class="esnek"><span class="ad">${esc(x.ad)}${x.senet ? ' <span class="rozet uyari">Senet</span>' : ''}</span><span class="soluk" style="display:block"><span class="${x.kalan < 0 ? 'gec' : ''}">${neZaman(x)}</span>${[x.giris ? 'alacak' : 'ödeme', x.p._alt && x.p._alt !== 'ortalama' ? x.p._alt : '', senetGunu(x), x.ert ? `${gunAy(x.ert)} gününe ertelendi` : ''].filter(Boolean).map((y) => ` · ${esc(y)}`).join('')}</span></span>
    <span class="sag" style="white-space:nowrap"><b class="n ${x.giris ? 'arti' : ''}">${x.giris ? '+' : '−'}${dv(x.p._kalan, x.p.doviz)}</b>${x.p.doviz !== 'EUR' && x.p._eur ? `<span class="soluk" style="display:block">${dv(x.p._eur)}</span>` : ''}</span>
    ${dugme ? `<button type="button" class="btn kucuk ikincil yalniz-genis" data-yap="${esc(x.id)}" style="min-width:78px">${yapAdi(x)}</button>` : ''}</div>`;
const yapAdi = (x) => (x.giris ? 'Para geldi' : x.p._personel ? 'Para dağıt' : x.p._alim ? 'Fişi aç' : 'Ödendi');
// Ödendi / geldi: kalemin kendi penceresi açılır
function yap(x, yenile) {
  const p = x.p;
  if (p._personel) location.hash = '#/personel';
  else if (p._alim) location.hash = `#/satinalma/${p._alim}`;
  else if (p._duzenli) duzenliPenceresi(p._duzenli, yenile);
  else if (p._kart) kartOdemesi(yenile);
  else if (p._maliyet) maliyetFormu({ ...V.maliyet.find((m) => m.id === Number(p._maliyet)) }, yenile);
  else planOde(planBul(p.id), yenile);
}
export function satirBagla(kok, yenile, kapat) {
  const bul = (id) => hatirlatmalar().find((x) => x.id === id);
  $$('[data-hat]', kok).forEach((el) => {
    const ac = () => { kapat?.(); pencere(bul(el.dataset.hat), yenile); };
    el.onclick = (e) => { if (!e.target.closest('button')) ac(); };
    el.onkeydown = (e) => { if (e.target === el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); ac(); } };
  });
  $$('[data-yap]', kok).forEach((b) => (b.onclick = () => { kapat?.(); yap(bul(b.dataset.yap), yenile); }));
}

const S = { suz: '' };
const SUZ = { '': ['Hepsi', () => true], odeme: ['Ödemeler', (x) => !x.giris], alacak: ['Alacaklar', (x) => x.giris], senet: ['Senetler', (x) => x.senet], ozet: ['Müşteri özeti', () => false] };
export async function gorHatirlatma(suz) {
  const gecerli = bekci();
  if (suz) S.suz = suz;
  baslik('Hatırlatmalar', { geri: false, alt: genisYazi('Ödeyeceklerin, alacakların ve müşteriye gidecek özetler, günü en yakın olan üstte.'), eylem: `<button type="button" class="btn" id="h-ekle">${ikon('arti', 17)}Hatırlatma ekle</button>` });
  await yukle();
  if (!gecerli()) return;
  const yenile = () => gorHatirlatma(), hepsi = hatirlatmalar(), g = V.h.today, bilgi = bilgilendirmeler(), bilgiGun = bilgi.filter((x) => x.aktif);
  $('#h-ekle').onclick = () => hatirlatmaFormu(yenile);
  const yedi = hepsi.filter((x) => x.kalan <= 7), ver = yedi.filter((x) => !x.giris), al = yedi.filter((x) => x.giris), senet = hepsi.filter((x) => x.senet), gec = hepsi.filter((x) => x.kalan < 0), top = (l) => eu(topla(l, (x) => x.p._eur));
  const kutu = (ad, b, a, cls = '') => `<div class="sayi-kutu ${cls}"><div class="e">${ad}</div><b>${b}</b><div class="a">${a}</div></div>`;
  const kume = (l) => DOVIZLER.map((d) => [topla(l.filter((x) => x.p.doviz === d), (x) => x.p._kalan), d]).filter(([n]) => n).map(([n, d]) => dv(n, d)).join(' + ');
  const l = hepsi.filter(SUZ[S.suz][1]).filter((x) => x.kalan <= 60);
  const grup = [['Geciken', (x) => x.kalan < 0], ['Bugün', (x) => x.kalan === 0], ['7 gün içinde', (x) => x.kalan > 0 && x.kalan <= 7], [`${gunAy(gunEkle(g, 8))} ile ${gunAy(gunEkle(g, 60))} arası`, (x) => x.kalan > 7]];
  icerik.innerHTML = `<div class="sayilar">${kutu('7 gün içinde ödenecek', kume(ver) || 'Yok', ver.length ? `${top(ver)}, ${ver.length} ödeme` : '', 'vurgu')}${kutu('7 gün içinde gelecek', kume(al) || 'Yok', al.length ? `${gec.some((x) => x.giris) ? 'gecikenler dahil, ' : ''}${al.length} alacak` : '')}
      ${kutu('Senetler', kume(senet) || 'Yok', senet[0] ? `${senet.length} senet, ilki ${gunAy(senet[0].p.vade)}` : 'Senet yazılmadı')}${kutu('Gecikti', gec.length ? String(gec.length) : 'Yok', gec.length ? `<span class="gec">${kume(gec)}</span>` : 'Günü geçen kalem yok')}</div>
    <div class="suzgec" role="group" aria-label="Süzgeç">${Object.entries(SUZ).map(([k, [ad, f]]) => `<button type="button" data-hsuz="${k}" aria-pressed="${S.suz === k}">${ad} ${k === 'ozet' ? bilgiGun.length : hepsi.filter(f).filter((x) => x.kalan <= 60).length}</button>`).join('')}</div>
    ${S.suz === 'ozet' ? `<div class="liste">${bilgiSatirlari(bilgi) || '<div class="kalem soluk" style="cursor:default">Müşterisi olan sipariş yok.</div>'}</div>` : `${grup.map(([ad, f], i) => { const x = l.filter(f), once = i === 2 && !S.suz && bilgiGun.length ? `<section class="bolum"><h2>Müşteriye özet günü geldi</h2><div class="liste">${bilgiSatirlari(bilgiGun)}</div></section>` : ''; return once + (x.length ? `<section class="bolum"><h2>${ad}</h2><div class="liste">${x.map((y) => satir(y)).join('')}</div></section>` : ''); }).join('') || '<div class="bos">Önümüzdeki 60 günde bu türden bir kalem yok.</div>'}`}
    <p class="soluk" style="margin:10px 0 0">Nakit planındaki her kalem burada görünür, zamanı gelenler sabah <a href="#/app/bildirim">telefona bildirim</a> olarak da gider. ${ayarSayi('hatirlat_gun') ?? 3} gün kala zilde sayılmaya başlar, senetler ${Math.max(7, ayarSayi('hatirlat_gun') ?? 3)} gün kala. Müşteri özeti son gidenden ${bilgiAraligi()} gün sonra çıkar. Satıra dokunup günü değiştirebilir ya da erteleyebilirsin.</p>`;
  $$('[data-hsuz]').forEach((b) => (b.onclick = () => { S.suz = b.dataset.hsuz; yenile(); }));
  satirBagla(icerik, yenile); bilgiBagla(icerik, yenile);
}

// Tek hatırlatma: ödendi, ertele, kaç gün önce
function pencere(x, yenile) {
  if (!x) return;
  const p = x.p, plan = !p._personel && !p._alim && !p._duzenli && !p._kart && !p._maliyet, not = plan ? notMetni(p.notlar) : '';
  modal(`<h2>${esc(x.ad)}</h2><p class="soluk" style="margin:3px 0 0">${esc([x.senet ? 'Senet' : '', x.giris ? 'Alacak' : 'Ödeme', sipAd(p.siparis_id)].filter(Boolean).join(' · '))}</p>
    <p class="orta" style="margin:10px 0 0">${dv(p._kalan, p.doviz)}</p><div class="${x.kalan < 0 ? 'gec' : 'soluk'}">${tamGun(p.vade)}, ${neZaman(x)}${senetGunu(x) ? `<br>${esc(senetGunu(x))}` : ''}</div>
    ${not && not !== String(p.tutar) ? `<p class="soluk" style="margin:8px 0 0">${esc(not)}</p>` : ''}
    <div class="dugmeler"><button type="button" class="btn" id="hz-yap" data-kapat>${yapAdi(x)}</button>${plan ? '<button type="button" class="btn ikincil" id="hz-duz" data-kapat>Düzenle</button>' : ''}<button type="button" class="btn ikincil" data-kapat>Kapat</button></div>
    <label for="hz-once">Ne zaman hatırlatsın</label><select id="hz-once">${ONCE.map(([n, a]) => `<option value="${n}" ${x.once === n ? 'selected' : ''}>${a}</option>`).join('')}${ONCE.some(([n]) => n === x.once) ? '' : `<option value="${x.once}" selected>${x.once} gün önce</option>`}</select>
    <div style="font-weight:600;font-size:13px;margin:12px 0 5px">Ertele</div><div class="suzgec" style="margin:0">${[[1, 'Yarın'], [3, '3 gün sonra'], [7, '1 hafta sonra']].map(([n, a]) => `<button type="button" data-ert="${n}">${a}</button>`).join('')}${x.ert ? '<button type="button" data-ert="0">Ertelemeyi kaldır</button>' : ''}</div>
    <p class="soluk" style="margin:6px 0 0">${x.ert ? `${gunAy(x.ert)} gününe kadar susuyor. ` : ''}Ertelemek vadeyi değiştirmez, yalnız hatırlatmayı o güne kadar susturur.</p>`, (m, kapat) => {
    $('#hz-yap', m).onclick = () => yap(x, yenile);
    $('#hz-duz', m)?.addEventListener('click', () => planFormu({ ...planBul(p.id) }, yenile));
    $('#hz-once', m).onchange = async (e) => { await hatirlatmaYaz((k) => { k.once[x.id] = Number(e.target.value); }); bildir(e.target.value === '-1' ? 'Bu kalem hatırlatılmayacak' : 'Kaydedildi'); yenile(); };
    $$('[data-ert]', m).forEach((b) => (b.onclick = async () => { const n = Number(b.dataset.ert); await hatirlatmaYaz((k) => { if (n) k.ertele[x.id] = gunEkle(V.h.today, n); else delete k.ertele[x.id]; }); kapat(); bildir(n ? `${gunAy(gunEkle(V.h.today, n))} gününe ertelendi` : 'Erteleme kalktı'); yenile(); }));
  });
}

// Yeni ödeme, alacak ya da senet: nakit planına da girer, iki yere yazılmaz
export function hatirlatmaFormu(sonra, ilk = {}) {
  const gen = ayarSayi('hatirlat_gun') ?? 3;
  formModal('Hatırlatma ekle', [
    { k: 'yon', l: 'Ödeme mi, alacak mı', t: 'secim', s: [['cikis', 'Ödeme, biz vereceğiz'], ['giris', 'Alacak, bize gelecek']], yan: true }, { k: 'vade', l: 'Günü', t: 'tarih', zorunlu: true },
    { k: 'kalem', l: 'Kime ya da kimden, ne için', zorunlu: true },
    { k: 'tutar', l: 'Tutar', t: 'sayi', zorunlu: true, yan: true }, { k: 'doviz', l: 'Para birimi', t: 'secim', s: DOVIZLER.map((d) => [d, SIMGE[d]]) },
    { k: 'senet', l: 'Senet var', t: 'onay' },
    { k: 'once', l: 'Ne zaman hatırlatsın', t: 'secim', sayi: true, s: [['', `Senetse 1 hafta, değilse ${gen} gün önce`], ...ONCE.slice(0, 5)] },
    { k: 'siparis_id', l: 'Tekne', t: 'secim', s: tekneSecenek(), sayi: true, ek: true }, { k: 'notlar', l: 'Not', t: 'uzun', ek: true },
  ], { yon: 'cikis', doviz: 'TRY', vade: gunEkle(bugun(), 7), ...ilk }, async (y) => {
    if (!(y.tutar > 0)) { bildir('Tutar sıfırdan büyük olmalı', true); throw Object.assign(new Error('tutar'), { alan: 'tutar' }); }
    const { senet, once, ...d } = y, r = await sb.from('nakit_plan').insert({ ...d, kalem: `${y.kalem}${senet && !/senet/i.test(y.kalem) ? ' (senet)' : ''}`, kategori: y.yon === 'cikis' ? 'Borç ödemesi' : y.siparis_id ? 'Sipariş tahsilatı' : 'Diğer kesin giriş', durum: 'kesin' }).select('id');
    hataVarsa(r.error);
    if (once != null) await hatirlatmaYaz((k) => { k.once[r.data[0].id] = once; });
    bildir('Hatırlatma yazıldı, nakit planına da girdi'); sonra();
  });
}

// Programın o günkü ilk açılışında, zamanı gelmiş hatırlatmalar bir kez pencerede çıkar
let gosterilen = '';
export function gunlukHatirlatma(yenile) {
  const l = hatirlatmalar().filter((x) => x.aktif), g = V.h.today, bilgi = bilgilendirmeler().filter((x) => x.aktif);
  if (!(l.length + bilgi.length) || $('.modal-arka') || gosterilen === g) return;
  try { if (localStorage.getItem('barbossa-hatirlatma') === g) { gosterilen = g; return; } localStorage.setItem('barbossa-hatirlatma', g); } catch { /* depolama kapalı: bu açılışta bir kez gösterilir */ }
  gosterilen = g;
  const ver = l.filter((x) => !x.giris), al = l.filter((x) => x.giris), blok = (ad, x) => (x.length ? `<h2 class="bb" style="margin:12px 0 6px;font-size:14px">${ad}</h2><div class="liste">${x.slice(0, 8).map((y) => satir(y, false)).join('')}</div>${x.length > 8 ? `<p class="soluk" style="margin:4px 0 0">ve ${x.length - 8} kalem daha</p>` : ''}` : '');
  modal(`<h2>Bugünün hatırlatmaları</h2>${blok('Ödenecek', ver)}${blok('Alınacak', al)}${bilgi.length ? `<h2 class="bb" style="margin:12px 0 6px;font-size:14px">Müşteriye özet gidecek</h2><div class="liste"><a class="kalem" href="#/${bilgi.length > 1 ? 'hatirlatma/ozet' : `ozet/${bilgi[0].s.id}`}" data-kapat><span style="color:var(--ana)">${ikon('ozet', 22)}</span><span class="esnek ad">${esc(bilgi.map((x) => musteri(x.s)).join(', '))}</span></a></div>` : ''}
    <div class="dugmeler"><button type="button" class="btn" data-kapat>Tamam</button><a class="btn ikincil" href="#/hatirlatma" data-kapat>Hepsini gör</a></div>`, (m, kapat) => satirBagla(m, yenile, kapat));
}
