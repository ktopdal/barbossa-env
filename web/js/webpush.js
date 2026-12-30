// Barbossa ERP - Web Push: telefona giden bütün bildirimler, tarih ve saat sırasıyla (yalnızca yönetici)
// Programın kendi bildirimleri ile elle eklenenler aynı listede durur; hangi gün ne gideceğini bildirim-plan.js söyler, sunucudaki gönderen program da aynı dosyayı kullanır.
// Kayıtlar nakit_ayarlar'da: 'bildirim:<no>' eklenen { mesaj, gun, saat, tekrar }, 'bildirim_istisna' tek günlük değişiklik ve silmeler, 'bildirim_giden:<gün>:<no>' gidenler (sunucu yazar).
// Eklenenlerin bir kısmını Barbossa uygulamasının sohbeti ekler (kaynak: 'sohbet'; sunucudaki kapi.ts)
import { sb, $, $$, icerik, esc, ikon, baslik, bekci, bildir, hataVarsa, modal, genisYazi, veBagla, gezinti } from './ortak.js';
import { V, yukle, ayar, ayarYaz, kayitlar, kayitYaz, kayitSil, gunAy, tamGun } from './veri.js';
import { formModal } from './formlar.js';
import { bildirimAc, bildirimYok } from './kurulum.js';
import { kaydirBagla, kaydirKapat, kaydirCikar, kaydirmaBitince } from './kaydir.js';
import { kuyrukListe, gunKalemleri, satir as kalemSatiri, satirBagla as kalemBagla } from './hatirlatma.js';
import { PROGRAM, GUNLER, gunPlani, gunEkle, haftaGunu, dakika, istanbul, sonrakiGun, sure } from './bildirim-plan.js';

const ON = 'bildirim:', TEKRAR = [['', 'Bir kez'], ['gun', 'Her gün'], ['hafta', 'Her hafta, aynı gün']];
const nokta = (s) => s.replace(':', '.');
const oku = (k) => { try { return JSON.parse(ayar(k) || '{}'); } catch { return {}; } };
const kartlar = () => kayitlar(ON).filter((k) => k.gun && k.saat).map((k) => ({ ...k, id: k._k.slice(ON.length) }));
const plan = () => ({ ayar, kuyruk: kuyrukListe(), kartlar: kartlar(), istisna: oku('bildirim_istisna') });
const program = (id) => PROGRAM.find((p) => p.id === id);
const tekrarYaz = (t, gun) => (t === 'gun' ? 'Her gün' : t === 'hafta' ? `Her ${GUNLER[haftaGunu(gun)].toLocaleLowerCase('tr-TR')}` : 'Bir kez');
const gunYaz = (g, an) => (g === an.gun ? 'bugün' : g === gunEkle(an.gun, 1) ? 'yarın' : tamGun(g));
const gecikme = (x, an) => (Date.parse(an.gun) - Date.parse(x.gun)) / 6e4 + dakika(an.saat) - dakika(x.saat); // dakika; eksi ise vakti gelmedi

// ------------------------------------------------------------------ kayıt
// Tek günlük değişiklik: 0 o gün silindi, { saat, metin } yalnız o gün başka. Öbür cihazda değişmiş olabilir, yazmadan önce yeniden okunur
async function istisnaYaz(gun, id, deger) {
  const r = await sb.from('nakit_ayarlar').select('*').eq('anahtar', 'bildirim_istisna');
  hataVarsa(r.error);
  if (r.data[0]) V.ayar.bildirim_istisna = r.data[0];
  const k = oku('bildirim_istisna'), eski = gunEkle(istanbul().gun, -31);
  k[gun] = { ...k[gun], [id]: deger };
  if (deger === undefined) delete k[gun][id];
  await ayarYaz('bildirim_istisna', JSON.stringify(Object.fromEntries(Object.entries(k).filter(([g, o]) => g >= eski && Object.keys(o).length))));
}
// Giden bildirimler: { gün: { no: { z gittiği saat, v planlanan, b başlık, m yazı, n cihaz sayısı, e neden, k 'simdi' } } }. Ortak yüklemeye girmez, bu sayfa açılınca okunur
let GIDEN = {};
async function gidenOku() {
  const r = await sb.from('nakit_ayarlar').select('anahtar, deger').like('anahtar', 'bildirim_giden:%'), y = {};
  if (r.error) return false;
  for (const { anahtar, deger } of r.data) { const [, g, id] = anahtar.split(':'); try { (y[g] ??= {})[id] = JSON.parse(deger); } catch { /* bozuk satır atlanır */ } }
  const degisti = JSON.stringify(y) !== JSON.stringify(GIDEN);
  GIDEN = y;
  return degisti;
}
const kayitVar = (gun, id) => GIDEN[gun]?.[id];

// ------------------------------------------------------------------ silme
const bittiMi = (x, an) => x.gun < an.gun || hal(x, an).d === 'gitti';
// Art arda silinenler aynı kayda yazar (bildirim_istisna); biri öbürünü ezmesin diye sırayla yapılır
let sonYazma = Promise.resolve();
const sirayla = (is) => { const p = sonYazma.then(is); sonYazma = p.catch(() => {}); return p; };
const siliniyor = new Set(); // sunucuda silinmesi süren kartlar, o arada liste yeniden çizilirse görünmez
let silinen = []; // "Geri al" çubuğu dururken silinenlerin geri alma işleri
// Bir günü ya da (hep) bütün tekrarları siler, geri alan işi döndürür. Giden bildirim yalnız listeden kalkar: gönderme kaydı durur, bir daha gitmez
async function kaldir(x, hep) {
  const p = program(x.id), kart = p ? null : kayitlar(ON).find((k) => k._k === ON + x.id), geri = [];
  const buKart = kart && !kart.tekrar && kart.gun === x.gun; // başka güne alınmış bir kezliğin eski kaydı silinirken yeni günü durur
  if (hep && p) { const eski = ayar(p.ayar) || ''; await ayarYaz(p.ayar, 'yok'); geri.push(() => ayarYaz(p.ayar, eski)); }
  else {
    if (buKart || (kart && hep)) { await kayitSil(kart._k); geri.push(() => kayitYaz(ON, kart)); }
    if (!hep && (!buKart || kayitVar(x.gun, x.id))) { const eski = oku('bildirim_istisna')[x.gun]?.[x.id]; await istisnaYaz(x.gun, x.id, 0); geri.push(() => istisnaYaz(x.gun, x.id, eski)); }
  }
  return async () => { for (const g of geri.reverse()) await g(); };
}
async function sil(x, hep, sonra) {
  const an = istanbul(), no = `${x.gun}|${x.id}`;
  if (!hep) siliniyor.add(no);
  let geri;
  try { geri = await sirayla(() => kaldir(x, hep)); } finally { siliniyor.delete(no); }
  if ($('#bildirim').hidden || !$('#bildirim button')) silinen = [];
  silinen.push(geri);
  bildir(silinen.length > 1 ? `${silinen.length} bildirim silindi` : hep ? 'Bütün tekrarları silindi' : bittiMi(x, an) ? 'Listeden silindi' : x.tekrar ? `${gunAy(x.gun)} günü gitmeyecek, öbür günler sürüyor` : 'Silindi', false, { ad: 'Geri al', yap: async () => {
    const l = silinen.reverse(); silinen = [];
    try { for (const g of l) await sirayla(g); bildir('Geri alındı'); } catch { /* hata gösterildi */ }
    sonra();
  } });
}
// Tekrarlayan bildirimin gitmemiş günü kaydırılınca: yalnız o gün mü, hepsi mi
function hangisi(x, an, yap) {
  modal(`<h2>Hangisi silinsin?</h2><p class="soluk" style="margin:3px 0 0">${esc(program(x.id)?.ad || x.metin)}. ${tekrarYaz(x.tekrar, x.gun)}, saat ${nokta(x.saat)}.</p>
    <div class="dugmeler"><button type="button" class="btn" data-hep="">Yalnız ${gunYaz(x.gun, an)}</button><button type="button" class="btn tehlike" data-hep="1">Hepsi</button><button type="button" class="btn ikincil" data-kapat>Vazgeç</button></div>`, (m, kapat) => {
    $$('[data-hep]', m).forEach((b) => (b.onclick = () => { kapat(); yap(!!b.dataset.hep); }));
  });
}

// ------------------------------------------------------------------ liste
const NEDEN = (k) => (!k ? 'Zamanlayıcı o saatte çalışmadı' : k.e === 'yok' ? 'Kayıtlı telefon yoktu' : k.e === 'yarim' ? 'Gönderme yarıda kaldı' : `Telefonun bildirim servisi kabul etmedi${k.e ? ` (${k.e.slice(0, 60)})` : ''}`);
function hal(x, an) {
  const gec = gecikme(x, an);
  if (x.kayit?.n) return { d: 'gitti', y: 'Gitti' };
  if (gec < 0) return { d: 'sirada' };
  if (gec <= sure(x) && x.kayit?.k !== 'simdi') return x.kayit || gec > 3 ? { d: 'bekler', y: 'Bekliyor' } : { d: 'sirada', y: 'Birazdan' };
  return { d: 'gitmedi', y: 'Gitmedi' };
}
function bildirimler(an, ufuk) {
  const v = plan(), kayit = GIDEN, kart = new Map(v.kartlar.map((k) => [k.id, k])), l = [], gorulen = new Set(), // silinmiş bir bildirimin gidememiş kaydı da gizlenir
    gizli = (g, id) => v.istisna[g]?.[id] === 0 || (!program(id) && !kart.has(id) && !kayit[g]?.[id]?.n && kayit[g]?.[id]?.k !== 'simdi');
  const kayittan = (g, id, k) => ({ id, gun: g, tur: program(id)?.tur || 'ozel', saat: k.v, baslik: k.b, metin: k.m, tekrar: program(id) ? 'gun' : kart.get(id)?.tekrar || '', kaynak: k.k === 'simdi' ? 'sohbet' : kart.get(id)?.kaynak || '', kayit: k });
  // Önceki günler gönderme kaydından gelir; hiç denenmemiş bir kezlikler de görünür
  for (const [g, o] of Object.entries(kayit)) if (g < an.gun) for (const [id, k] of Object.entries(o)) if (!gizli(g, id)) l.push(kayittan(g, id, k));
  for (const k of v.kartlar) if (!k.tekrar && k.gun < an.gun && !kayit[k.gun]?.[k.id]) l.push({ id: k.id, gun: k.gun, tur: 'ozel', saat: k.saat, baslik: 'Hatırlatma', metin: k.mesaj, tekrar: '', kaynak: k.kaynak || '' });
  const son = gunEkle(an.gun, ufuk);
  for (let g = an.gun; g <= son; g = gunEkle(g, 1)) {
    const p = gunPlani(g, v, an.gun), o = kayit[g] || {};
    for (const x of p) { gorulen.add(x.id); if (!x.silindi) l.push(o[x.id]?.n ? kayittan(g, x.id, o[x.id]) : { ...x, kayit: o[x.id] }); }
    for (const [id, k] of Object.entries(o)) if (!gizli(g, id) && !p.some((x) => x.id === id)) l.push(kayittan(g, id, k));
  }
  // Listenin bittiği günden sonraki bir kezlikler ve henüz başlamamış tekrarlar ilk günleriyle görünür
  for (const k of v.kartlar) {
    const g = sonrakiGun(k, gunEkle(son, 1)), x = g && (!k.tekrar || !gorulen.has(k.id)) && gunPlani(g, v, an.gun).find((y) => y.id === k.id);
    if (x && !x.silindi) l.push(x);
  }
  const sira = (x) => { const i = PROGRAM.findIndex((p) => p.id === x.id); return i < 0 ? 9 : i; };
  return l.sort((a, b) => a.gun.localeCompare(b.gun) || a.saat.localeCompare(b.saat) || sira(a) - sira(b));
}
function satir(x, an) {
  const h = hal(x, an), oz = x.tur === 'ozel', alt = oz ? (x.kaynak === 'sohbet' ? 'Barbossa sohbetinden' : 'Senin eklediğin') : x.metin.replace(/\n+/g, ' · ');
  const sag = h.d === 'gitti' ? `<span class="rozet tamam">${ikon('tamam', 13)}Gitti</span>` : h.d === 'sirada' ? `<span class="soluk">${h.y || (x.degisti ? 'Yalnız bu gün' : tekrarYaz(x.tekrar, x.gun))}</span>` : `<span class="rozet uyari">${h.y}</span>`;
  return `<div class="kaydir"><button type="button" class="kaydir-dugme" tabindex="-1" aria-hidden="true"><span>${ikon('cop', 16)}Sil</span></button><button type="button" class="kalem bil${oz ? ' ozel' : ''}" data-bil="${x.gun}|${esc(x.id)}"><span class="bil-saat">${nokta(x.saat)}</span><span class="esnek"><span class="ad">${esc(oz ? x.metin : x.baslik)}</span><span class="soluk">${esc(alt)}</span></span>${sag}</button></div>`;
}

// ------------------------------------------------------------------ sayfa
const S = { suz: '', ufuk: 7, onceki: false };
const SUZ = [['', 'Hepsi'], ['ozel', 'Eklediklerim'], ['hatirlatma', 'Ödeme ve alacak'], ['kur', 'Kur']];
const cihazAdi = (e) => (/apple/.test(e) ? 'iPhone' : /google/.test(e) ? 'Chrome' : /mozilla/.test(e) ? 'Firefox' : /windows/.test(e) ? 'Edge' : 'Başka cihaz');
const dokunmatik = matchMedia('(pointer: coarse)').matches;
let izleyen = 0;
export async function gorWebPush() {
  const gecerli = bekci();
  baslik('Web Push', { geri: false, alt: genisYazi('Telefonuna giden bütün bildirimler, tarih ve saat sırasıyla.'), eylem: `<button type="button" class="btn" id="bil-ekle">${ikon('arti', 17)}Bildirim ekle</button>` });
  const [, c] = await Promise.all([yukle(), sb.from('push_abonelikleri').select('endpoint'), gidenOku()]);
  if (!gecerli()) return;
  const yenile = () => (gecerli() ? gorWebPush() : null), cihaz = c.error ? null : c.data.map((x) => cihazAdi(x.endpoint));
  $('#bil-ekle').onclick = () => bildirimFormu({}, yenile);
  const ciz = () => {
    if (!gecerli()) return;
    const an = istanbul(), hepsi = bildirimler(an, S.ufuk).filter((x) => !siliniyor.has(`${x.gun}|${x.id}`)), sec = (x) => !S.suz || x.tur === S.suz;
    // Önceki günler kapalıyken de gitmemiş olan kendi bildirimleri görünür
    const eski = hepsi.filter((x) => x.gun < an.gun && sec(x)), l = hepsi.filter((x) => sec(x) && (x.gun >= an.gun || S.onceki || (x.tur === 'ozel' && !x.kayit?.n && x.kayit?.k !== 'simdi'))), gizlenen = eski.filter((x) => !l.includes(x)).length;
    const gunler = [...new Set(l.map((x) => x.gun))], ek = hepsi.filter((x) => x.tur === 'ozel' && x.gun >= an.gun), silinen = silinenler(an);
    const son = oku('bildirim_son').c, durgun = son && (Date.parse(`${an.gun}T${an.saat}Z`) - Date.parse(`${son.replace(' ', 'T')}Z`)) / 6e4 > 40;
    icerik.innerHTML = `${cihaz && (!cihaz.length || bildirimYok()) ? `<div class="kart bil-uyari"><b>${cihaz.length ? 'Bu telefona bildirim gelmiyor.' : 'Kayıtlı telefon yok, bildirimler hiçbir yere gitmez.'}</b><p class="soluk" style="margin:3px 0 9px">${dokunmatik ? 'Düğmeye bas, telefon izin sorunca izin ver. Bir kez yapman yeter, hemen bir deneme bildirimi gelir.' : 'Programı telefonunda aç, menünün altındaki Diğer APP içinden Web Push\'a gir ve "Bildirimleri aç" düğmesine bas. Bir kez yapman yeter.'}</p><button type="button" class="btn ${dokunmatik ? '' : 'ikincil'}" id="bil-ac">${dokunmatik ? 'Bildirimleri aç' : 'Bu bilgisayarda aç'}</button></div>` : ''}
      ${durgun ? `<div class="kart bil-uyari"><b>Zamanlayıcı çalışmıyor.</b><p class="soluk" style="margin:3px 0 0">En son ${gunAy(son.slice(0, 10))} saat ${nokta(son.slice(11))} çalıştı. O zamandan beri bildirim gitmiyor.</p></div>` : ''}
      <div class="suzgec" role="group" aria-label="Süzgeç">${SUZ.map(([k, a]) => `<button type="button" data-bsuz="${k}" aria-pressed="${S.suz === k}">${a}${k === 'ozel' && ek.length ? ` ${new Set(ek.map((x) => x.id)).size}` : ''}</button>`).join('')}</div>
      ${S.onceki || gizlenen ? `<button type="button" class="btn ikincil kucuk" id="bil-onceki">${S.onceki ? 'Önceki günleri gizle' : `Önceki günleri göster (${gizlenen})`}</button>` : ''}
      ${gunler.map((g) => `<section class="bolum"><h2>${g === an.gun ? 'Bugün, ' : g === gunEkle(an.gun, 1) ? 'Yarın, ' : ''}${tamGun(g)}</h2><div class="liste">${l.filter((x) => x.gun === g).map((x) => satir(x, an)).join('')}</div></section>`).join('') || `<div class="bos">${S.suz === 'ozel' ? 'Eklediğin bildirim yok. Yukarıdaki artı düğmesiyle ekleyebilirsin.' : 'Önümüzdeki günlerde bu türden bir bildirim yok.'}</div>`}
      ${S.ufuk < 60 && (S.suz !== 'ozel' || ek.some((x) => x.tekrar)) ? '<div class="dugmeler"><button type="button" class="btn ikincil" id="bil-ileri">Sonraki iki haftayı da göster</button></div>' : ''}
      ${silinen.length ? `<section class="bolum"><h2>Sildiklerin</h2><div class="liste">${silinen.map((x, i) => `<div class="kalem" style="cursor:default"><span class="esnek"><span class="ad">${esc(x.ad)}</span><span class="soluk" style="display:block">${esc(x.alt)}</span></span><button type="button" class="btn kucuk ikincil" data-geri="${i}">Geri al</button></div>`).join('')}</div></section>` : ''}
      <p class="soluk" style="margin:12px 0 0">Zamanlayıcı her dakika bakar, bildirim seçtiğin dakikada gider.${cihaz?.length ? ` Kayıtlı: ${esc(veBagla([...new Set(cihaz)].map((a) => { const n = cihaz.filter((b) => b === a).length; return n > 1 ? `${n} ${a}` : a; })))}.` : ''} Gidenler 30 gün listede kalır.${dokunmatik ? ' Silmek için kartı sola çek.' : ''}</p>`;
    $('#bil-ac')?.addEventListener('click', async (e) => { const b = e.currentTarget; b.disabled = true; try { await bildirimAc(); } finally { b.disabled = false; if (gecerli()) yenile(); } });
    $$('[data-bsuz]').forEach((b) => (b.onclick = () => { S.suz = b.dataset.bsuz; ciz(); }));
    $('#bil-onceki')?.addEventListener('click', () => { S.onceki = !S.onceki; ciz(); });
    $('#bil-ileri')?.addEventListener('click', () => { S.ufuk += 14; ciz(); });
    $$('[data-bil]').forEach((b) => {
      const [g, id] = b.dataset.bil.split('|'), x = l.find((y) => y.gun === g && y.id === id), k = b.parentElement;
      b.onclick = () => pencere(x, an, yenile);
      const cikar = async (hep) => {
        const cikti = kaydirCikar(k);
        try { await sil(x, hep, yenile); await cikti; } catch { /* hata gösterildi, kart yerine döner */ }
        kaydirmaBitince(ciz);
      };
      kaydirBagla(k, () => { if (x.tekrar && !bittiMi(x, istanbul())) { kaydirKapat(k); hangisi(x, istanbul(), cikar); } else cikar(false); });
    });
    $$('[data-geri]').forEach((b) => (b.onclick = async () => { b.disabled = true; try { await silinen[b.dataset.geri].geri(); bildir('Geri alındı'); yenile(); } catch { b.disabled = false; } }));
  };
  kaydirmaBitince(ciz);
  // Sayfa açıkken gönderilenler kendiliğinden işaretlenir
  clearInterval(izleyen);
  izleyen = setInterval(async () => {
    if (!gecerli()) { clearInterval(izleyen); return; }
    if (document.hidden || $('.modal-arka') || siliniyor.size) return;
    const yazma = gezinti.yazma, [r, degisti] = await Promise.all([sb.from('nakit_ayarlar').select('*').or(`anahtar.eq.bildirim_son,anahtar.like."${ON}*"`), gidenOku()]);
    if (r.error || !gecerli() || $('.modal-arka') || yazma !== gezinti.yazma) return; // o arada bir şey silindiyse okunan eskidir, bir dakika sonra yeniden bakılır
    // Sohbetin az önce eklediği ya da sildiği de listeye yansır
    const yeni = new Set(r.data.map((x) => x.anahtar)), giden = Object.keys(V.ayar).filter((k) => k.startsWith(ON) && !yeni.has(k)), fark = giden.length || r.data.some((x) => x.anahtar !== 'bildirim_son' && ayar(x.anahtar) !== x.deger);
    giden.forEach((k) => delete V.ayar[k]);
    r.data.forEach((x) => (V.ayar[x.anahtar] = x));
    if (degisti || fark) kaydirmaBitince(ciz);
  }, 60000);
}
// Kapatılan program bildirimleri ve henüz vakti gelmemiş, tek gün için silinenler
function silinenler(an) {
  const v = plan(), l = PROGRAM.filter((p) => ayar(p.ayar) === 'yok').map((p) => ({ ad: p.ad, alt: 'Her gün, tamamen kapalı', geri: () => ayarYaz(p.ayar, '') }));
  for (const g of Object.keys(v.istisna).filter((x) => x >= an.gun).sort()) for (const x of gunPlani(g, v, an.gun)) if (x.silindi && gecikme(x, an) < 0) l.push({ ad: x.tur === 'ozel' ? x.metin : program(x.id).ad, alt: `Yalnız ${gunYaz(g, an)}, saat ${nokta(x.saat)}`, geri: () => istisnaYaz(g, x.id, undefined) });
  return l;
}

// ------------------------------------------------------------------ tek bildirim
function pencere(x, an, yenile) {
  if (!x) return;
  const h = hal(x, an), p = program(x.id), kart = p ? null : kartlar().find((k) => k.id === x.id), seri = p ? ayar(p.ayar) !== 'yok' : !!kart, tekrarli = !!x.tekrar, bitti = bittiMi(x, an);
  const icinde = x.tur === 'hatirlatma' && !bitti && !x.degisti ? gunKalemleri(x.gun) : [];
  const durum = h.d === 'gitti' ? `<b class="arti">Gitti</b>, saat ${nokta(x.kayit.z)}, ${x.kayit.n} cihaza` : h.d === 'gitmedi' ? `<b class="gec">Gitmedi.</b> ${esc(NEDEN(x.kayit))}.` : h.d === 'bekler' ? `<b class="gec">Henüz gitmedi.</b> ${x.kayit ? `${esc(NEDEN(x.kayit))}. ` : ''}15 dakikada bir yeniden deneniyor.` : '';
  modal(`<h2>${esc(p ? p.ad : x.kaynak === 'sohbet' ? 'Barbossa sohbetinden gelen bildirim' : 'Senin eklediğin bildirim')}</h2><p class="soluk" style="margin:3px 0 0">${tamGun(x.gun)}, saat ${nokta(x.saat)} · ${tekrarYaz(x.tekrar, x.gun)}${x.degisti ? ' · yalnız bu gün değiştirildi' : ''}</p>
    <div class="bil-on"><b>${esc(x.baslik)}</b><span>${esc(x.metin)}</span></div>
    ${durum ? `<p style="margin:9px 0 0">${durum}</p>` : ''}${x.tur === 'kur' && !bitti ? '<p class="soluk" style="margin:9px 0 0">Rakamlar o an bankadan alınıp yazılır.</p>' : ''}
    ${icinde.length ? `<h3>İçindekiler</h3><div class="liste">${icinde.map((y) => kalemSatiri(y, false)).join('')}</div><p class="soluk" style="margin:5px 0 0">Birine dokunup ertele ya da kaç gün önce hatırlatacağını seç.${x.gun > an.gun ? ' O güne kadar ödenmeyenler de bildirime girer.' : ''}</p>` : ''}
    <div class="dugmeler">${seri && (tekrarli || h.d !== 'gitti') ? '<button type="button" class="btn" data-is="duz" data-kapat>Düzenle</button>' : ''}${kart && !tekrarli && h.d === 'gitti' ? '<button type="button" class="btn" data-is="yeni" data-kapat>Yeniden kur</button>' : ''}
      <button type="button" class="btn ikincil" data-is="gun">${bitti ? 'Listeden sil' : tekrarli ? 'Yalnız bu günü sil' : 'Sil'}</button>${x.degisti && !bitti ? '<button type="button" class="btn ikincil" data-is="geri">Değişikliği geri al</button>' : ''}${tekrarli && seri ? '<button type="button" class="btn tehlike" data-is="hep">Hepsini sil</button>' : ''}<button type="button" class="btn ikincil" data-kapat>Kapat</button></div>`, (m, kapat) => {
    const yap = { duz: () => (p ? programFormu(p, x, an, bitti, yenile) : bildirimFormu(kart, yenile, tekrarli && !bitti ? x : null)), yeni: () => bildirimFormu({ mesaj: x.metin }, yenile),
      gun: () => sil(x, false, yenile),
      geri: async () => { await istisnaYaz(x.gun, x.id, undefined); bildir('Her günkü hâline döndü'); },
      hep: async () => {
        if (!confirm(p ? `"${p.ad}" her gün için kapatılsın mı? Aynı sayfadaki Sildiklerin bölümünden yeniden açabilirsin.` : 'Bu bildirim bütün tekrarlarıyla silinsin mi? Değişiklik geçmişinden geri alabilirsin.')) return false;
        await sil(x, true, yenile);
      } };
    $$('[data-is]', m).forEach((b) => (b.onclick = async () => {
      if (b.hasAttribute('data-kapat')) { yap[b.dataset.is](); return; }
      b.disabled = true;
      try { if (await yap[b.dataset.is]() !== false) { kapat(); yenile(); } } catch { /* hata gösterildi */ } finally { b.disabled = false; }
    }));
    kalemBagla(m, yenile, kapat);
  });
}

// ------------------------------------------------------------------ ekleme ve düzenleme
const hataVer = (metin, alan) => { bildir(metin, true); return Object.assign(new Error(metin), { alan }); };
// Tekrarlayan bildirimin ilk gideceği gün: bugünkü saati geçtiyse sıradaki gün
const ilkGun = (y, an) => { const g = sonrakiGun(y, an.gun); return g === an.gun && y.saat <= an.saat ? sonrakiGun(y, gunEkle(an.gun, 1)) : g; };
const gecti = (gun, saat, an) => gun < an.gun || (gun === an.gun && saat <= an.saat);
function ozetle(y, an) {
  if (!y.gun || !y.saat) return '';
  if (!y.tekrar) return gecti(y.gun, y.saat, an) ? 'Bu saat geçti, ileri bir saat seç.' : `${tamGun(y.gun)}, saat ${nokta(y.saat)}. Bir kez gider.`;
  return `${tekrarYaz(y.tekrar, y.gun)}, saat ${nokta(y.saat)}. İlki ${gunYaz(ilkGun(y, an), an)}.`;
}
const goster = (m, k, acik) => { const a = $(`[data-alan="${k}"]`, m); if (a) a.hidden = !acik; };
const kapsamAlani = (x, an) => ({ k: 'kapsam', l: 'Hangi günler için', t: 'secim', s: [['hep', tekrarYaz(x.tekrar, x.gun)], ['gun', `Yalnız ${gunYaz(x.gun, an)}`]] });
const tekGunCanli = (x, y) => (y.saat ? `${tamGun(x.gun)}, saat ${nokta(y.saat)}. Öbür günler değişmez.` : '');
// Yalnız tıklanan günü değiştirir: d her günkü hâlinden ayrılan alanlar
async function tekGunYaz(x, y, d) {
  const an = istanbul();
  if (gecti(x.gun, y.saat, an)) throw hataVer('Bu saat geçti, ileri bir saat seç', 'saat');
  await istisnaYaz(x.gun, x.id, Object.keys(d).length ? d : undefined);
  bildir(`Kaydedildi, yalnız ${gunYaz(x.gun, an)} için`);
}
// Bugün geçmiş bir saate alınan tekrar sıradaki günden başlar; bugün geç gitmesin, "gitmedi" de görünmesin
async function bugunGecti(id, saat, an) {
  if (saat > an.saat || kayitVar(an.gun, id)?.n || !gunPlani(an.gun, plan(), an.gun).some((x) => x.id === id && !x.silindi)) return '';
  await istisnaYaz(an.gun, id, 0);
  return '. Bugünkü saati geçti, sıradaki günden başlar';
}

// Eklenen bildirim. x verilirse tekrarlayanın tıklanan günüdür: yalnız o gün de değiştirilebilir
export function bildirimFormu(kart = {}, sonra = () => {}, x = null) {
  const an = istanbul(), gece = an.saat < '08:00', aksam = an.saat >= '21:00', yeni = !kart._k;
  const ilk = { kapsam: x?.degisti ? 'gun' : 'hep', gun: aksam ? gunEkle(an.gun, 1) : an.gun, saat: gece || aksam ? '09:00' : `${String(Number(an.saat.slice(0, 2)) + 1).padStart(2, '0')}:00`, tekrar: '', ...kart, ...(x?.degisti ? { saat: x.saat, mesaj: x.metin } : {}) };
  formModal(yeni ? 'Bildirim ekle' : 'Bildirimi düzenle', [
    ...(x ? [kapsamAlani(x, an)] : []),
    { k: 'mesaj', l: 'Mesaj', t: 'uzun', zorunlu: true },
    { k: 'gun', l: 'Gün', t: 'tarih', zorunlu: true, yan: true }, { k: 'saat', l: 'Saat', t: 'saat', zorunlu: true },
    { k: 'tekrar', l: 'Tekrar', t: 'secim', s: TEKRAR },
  ], ilk, async ({ kapsam, ...y }) => {
    const s = istanbul(), mesaj = y.mesaj.slice(0, 500);
    if (kapsam === 'gun') await tekGunYaz(x, y, { ...(y.saat !== kart.saat ? { saat: y.saat } : {}), ...(mesaj !== kart.mesaj ? { metin: mesaj } : {}) });
    else {
      if (!y.tekrar && gecti(y.gun, y.saat, s)) throw hataVer('Bu saat geçti, ileri bir saat seç', 'saat');
      const gun = !y.tekrar || (!yeni && y.gun < s.gun) ? y.gun : ilkGun(y, s); // eskiden başlamış tekrarın ilk günü yerinde kalır
      const id = (await kayitYaz(ON, { _k: kart._k, mesaj, gun, saat: y.saat, tekrar: y.tekrar, ...(kart.kaynak ? { kaynak: kart.kaynak } : {}) })).slice(ON.length);
      if (!yeni && kart.gun !== gun && kayitVar(kart.gun, id) && !kayitVar(kart.gun, id).n) await istisnaYaz(kart.gun, id, 0); // gidememiş eski günü listeden kalkar
      if (!yeni && y.tekrar) await bugunGecti(id, y.saat, s);
      bildir(`${yeni ? 'Eklendi' : 'Kaydedildi'}. ${ozetle({ ...y, gun }, s).split('. ')[0]}`);
    }
    sonra();
  }, null, { dugme: yeni ? 'Ekle' : 'Kaydet', hazir: (m, okuF) => {
    const t = $('#f-mesaj', m), y = okuF(), tek = y.kapsam === 'gun';
    t.maxLength = 500; t.placeholder = 'Telefonda görünecek yazı';
    goster(m, 'gun', !tek); goster(m, 'tekrar', !tek);
    $('#f-canli', m).textContent = tek ? tekGunCanli(x, y) : ozetle(y, istanbul());
  } });
}
// Programın kendi bildirimi: saati her gün ya da tek gün için, hatırlatmanın yazısı tek gün için değişir
function programFormu(p, x, an, bitti, yenile) {
  const seriSaat = ayar(p.ayar) || p.saat, yazi = `${x.baslik}\n${x.metin}`, tek = !bitti;
  formModal(p.ad, [
    ...(tek ? [kapsamAlani(x, an)] : []), { k: 'saat', l: 'Saat', t: 'saat', zorunlu: true },
    ...(tek && p.id === 'h' ? [{ k: 'yazi', l: 'Yazı', t: 'uzun', zorunlu: true, ipucu: 'İlk satır başlıktır. Değiştirirsen o günün yazısı artık kendiliğinden yenilenmez.' }] : []),
  ], { kapsam: x.degisti ? 'gun' : 'hep', saat: x.degisti ? x.saat : seriSaat, yazi }, async (y) => {
    const s = istanbul(), eskiYazi = oku('bildirim_istisna')[x.gun]?.[x.id]?.metin;
    if (y.kapsam === 'gun') await tekGunYaz(x, y, { ...(y.saat !== seriSaat ? { saat: y.saat } : {}), ...(y.yazi && y.yazi !== yazi.trim() ? { metin: y.yazi.slice(0, 900) } : eskiYazi ? { metin: eskiYazi } : {}) });
    else {
      await ayarYaz(p.ayar, y.saat === p.saat ? '' : y.saat);
      bildir(`Kaydedildi, her gün saat ${nokta(y.saat)}${y.saat !== seriSaat ? await bugunGecti(p.id, y.saat, s) : ''}`);
    }
    yenile();
  }, null, { hazir: (m, okuF) => {
    const y = okuF(), gun = y.kapsam === 'gun';
    goster(m, 'yazi', gun);
    if ($('#f-yazi', m)) { $('#f-yazi', m).maxLength = 900; $('#f-yazi', m).rows = 6; }
    $('#f-canli', m).textContent = gun ? tekGunCanli(x, y) : y.saat ? `Her gün, saat ${nokta(y.saat)}.` : '';
  } });
}
