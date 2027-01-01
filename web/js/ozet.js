// Barbossa ERP - müşteri özeti: müşteriye 15 günde bir giden PDF. İlk sayfa yapım ve hesap, kişiselleştirme ve opsiyon girildiyse arkasında onların sayfaları. Not ve fotoğraf sorar, gönderileni saklar.
import { sb, D, $, $$, icerik, esc, ikon, baslik, bekci, bildir, hataVarsa, modal, dosyaMetni, indir, genisYazi, ekSi } from './ortak.js';
import { V, yukle, tekneOzeti, kayitYaz, kayitSil, bittiMi, yapiliyor, isoGun, gunAy, bugun, gunEkle, dv } from './veri.js';
import { siparisMusterisi, musteriFormu, stokMu } from './musteri.js';
import { tekneFormu, paraGirisi } from './formlar.js';
import { hazirYaz, sonrakiDurum, durumAdi, gunYazisi, gunFormu } from './tekne.js';
import { telRakam } from './tedarikci.js';
import { gunluksuz } from './gunluk.js';
import { GORUNUM, tekneResmi, numuneResmi, jpeg, kapakYap } from './gorsel.js';
import { girildi } from './kisisel.js';
import { yazdir } from './cikti.js';
import { opsiyonlar } from './opsiyon.js';
import { bilgiler, bilgiDurumu, bilgilendirmeler, bilgiYazisi, bilgiAraligi, ozetVerisi, gorunumPayla, ilkSayfaGorunumleri, butunGorunumler } from './bilgi.js';

const EN_COK = 3, DEPO = 'talep-fotolari'; // fotoğraflar usta taleplerinin kapalı deposunda durur
const dokunmatik = () => matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 1 && /iPhone|iPad|Android|Macintosh/.test(navigator.userAgent)); // klavyeli iPad de
const paylasilir = (d) => { try { return dokunmatik() && !!navigator.share && !!navigator.canShare?.({ files: [d] }); } catch { return false; } };

// ------------------------------------------------------------------ belge: çizim dosyaları yalnız gerekince yüklenir
let B = null;
const belgeKur = async () => { if (!B) { const [a, b, c, d] = await Promise.all([import('./pdf.js'), import('./tuval.js'), import('./ozetbelge.js'), import('./pdf-baslik.js')]); B = { ...a, ...b, ...c, yazilar: { baslik: d.BASLIK } }; } return B; };
const kapaklar = new Map();
const modelKodu = (m) => (/sky/i.test(m || '') ? 'sky' : /alya/i.test(m || '') ? 'alya' : /fly/i.test(m || '') ? 'fly' : '');
const resimAc = async (url) => { const i = new Image(); i.src = url; await i.decode(); return i; };
async function kapakAl(model) {
  const k = modelKodu(model);
  return k ? siteResmi(`kapak-${k}`) : null; // çevrimdışı: kapak düz lacivert olur
}
async function siteResmi(ad) {
  if (!kapaklar.has(ad)) try { const r = await fetch(`img/${ad}.jpg`); if (!r.ok) return null; const b = await r.blob(), i = await resimAc(URL.createObjectURL(b)); kapaklar.set(ad, { oge: i, en: i.naturalWidth, boy: i.naturalHeight, veri: new Uint8Array(await b.arrayBuffer()) }); } catch { return null; }
  return kapaklar.get(ad);
}
// Yüklenmeyen fotoğrafların yerine modelin hazır fotoğrafları girer (img/hazir); her bilgilendirmede sıradaki üçlü
const HAZIR = { sky: 9, alya: 6, fly: 3 }, HZ = 'hazir:', KS = 'kisi:'; // kisi: müşterinin seçtiği renklerdeki görünüm
async function hazirAl(model, no) {
  const k = modelKodu(model), bas = k ? ((no - 1) * EN_COK) % HAZIR[k] : 0;
  const l = k ? await Promise.all(Array.from({ length: EN_COK }, async (_, i) => { const ad = `${k}-${bas + i + 1}`, r = await siteResmi(`hazir/${ad}`); return r && { hazir: HZ + ad, u: `img/hazir/${ad}.jpg`, alt: `${model}, tanıtım fotoğrafı`, r }; })) : [];
  return l.filter(Boolean);
}
// Fotoğraf küçültülür, yönü düzelir, konum gibi gizli bilgileri silinir
async function fotoOku(dosya) {
  const u = URL.createObjectURL(dosya);
  try {
    const i = await resimAc(u), o = Math.min(1, 1300 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.round(i.naturalWidth * o); c.height = Math.round(i.naturalHeight * o);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height);
    return fotoKur({ d: c.toDataURL('image/jpeg', 0.82), alt: '' });
  } finally { URL.revokeObjectURL(u); }
}
const fotoKur = async (f) => { const oge = await resimAc(f.d); return { d: f.d, alt: f.alt || '', r: { oge, en: oge.naturalWidth, boy: oge.naturalHeight, veri: (await belgeKur()).cozumle(f.d.split(',')[1]) } }; };
// Kişiselleştirme sayfasının fotoğrafları (g:…), numuneleri (s:…) ve seçilen renkte kapak. Sitemizden okunur; açılamayan fotoğraf mektupta yer almaz
async function kisiResimleri(v, ilk = []) {
  const k = v.kisi, y = {};
  if (!k) return { r: y, eksik: false };
  const g = [...new Set([...(k.f || []), ...ilk, ...(k.e || [])])], n = [...new Set(k.l.map((x) => x.g).filter(Boolean))];
  const isler = [...g.map((x, i) => async () => { const c = await tekneResmi(x, k.r, !i || x === 'top' ? 1400 : 960).catch(() => null); if (!c) return; y[`g:${x}`] = await jpeg(c); if (!i && v.renk) y.kapak = await jpeg(kapakYap(c, v.model), 0.88); }),
    ...n.map((x) => async () => { const r = await numuneResmi(x).catch(() => null); if (r) y[`s:${x}`] = r; })];
  await Promise.all([0, 1, 2].map(async () => { while (isler.length) await isler.shift()(); })); // üçer üçer: telefonun belleği dolmasın
  return { r: y, eksik: [...g.map((x) => `g:${x}`), ...n.map((x) => `s:${x}`)].some((x) => !y[x]) };
}
const resimleri = (kapak, foto, ek) => ({ ...(kapak ? { kapak } : {}), ...ek, ...Object.fromEntries(foto.map((f, i) => [`foto${i}`, f.r])) });
const ciz = (p, v, kapak, foto, ek = {}) => { for (const [k, r] of Object.entries(resimleri(kapak, foto, ek))) p.resimEkle(k, r); return B.belgeCiz(p, { ...v, foto: foto.map((f) => ({ alt: f.alt })) }); };
// Barbossa_Sky_11_Ayse_2026-12-30_0915.pdf
function pdfYap(v, kapak, foto, ek) {
  const p = new B.Pdf({ baslik: `${v.model}, ${v.ad}: ${gunAy(v.gun, true)} bilgilendirmesi`, yazilar: B.yazilar }), r = ciz(p, v, kapak, foto, ek), t = new Date(), iki = (n) => String(n).padStart(2, '0');
  return { ...r, dosya: new File([p.blob()], `Barbossa_${dosyaMetni(v.model)}_${dosyaMetni(v.ad)}_${v.gun}_${iki(t.getHours())}${iki(t.getMinutes())}.pdf`, { type: 'application/pdf' }) };
}
// Eski bir bilgilendirme, o gün ne yazdıysa öyle yeniden çizilir
async function eskiyiAc(r) {
  await belgeKur();
  const ek = await kisiResimleri(r.v, (r.foto || []).filter((x) => x?.startsWith(KS)).map((x) => x.slice(KS.length)));
  const [kapak, ...foto] = await Promise.all([kapakAl(r.v.model), ...(r.foto || []).map(async (yol, i) => { try { if (!yol) return null; const alt = r.v.foto?.[i]?.alt; if (yol.startsWith(KS)) { const z = ek.r[`g:${yol.slice(KS.length)}`]; return z && { alt, r: z }; } if (yol.startsWith(HZ)) { const z = await siteResmi(`hazir/${yol.slice(HZ.length)}`); return z && { alt, r: z }; } const x = await sb.storage.from(DEPO).download(yol); if (x.error) return null; const d = await new Promise((ok) => { const o = new FileReader(); o.onload = () => ok(o.result); o.readAsDataURL(x.data); }); return await fotoKur({ d, alt }); } catch { return null; } })]);
  const { dosya } = pdfYap(r.v, kapak, foto.filter(Boolean), ek.r);
  if (ek.eksik || foto.some((f) => !f)) bildir('Fotoğrafların bir kısmı açılamadı', true);
  if (paylasilir(dosya)) { try { await navigator.share({ files: [dosya] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  indir(dosya); bildir('PDF indi');
}

// ------------------------------------------------------------------ yarım kalan hazırlık bu cihazda durur (kamera açılınca telefon sayfayı yenileyebiliyor)
const taslakAdi = (id) => `barbossa-ozet:${id}`;
const taslakOku = (id) => { try { return JSON.parse(localStorage.getItem(taslakAdi(id)) || 'null') || {}; } catch { return {}; } };
function taslakYaz(id, S) { try { if (S.not || S.foto.length || !S.hazir) localStorage.setItem(taslakAdi(id), JSON.stringify({ not: S.not, hazir: S.hazir, foto: S.foto.map((f) => ({ d: f.d, alt: f.alt })) })); else localStorage.removeItem(taslakAdi(id)); } catch { /* yer yoksa yalnız bu açılışta durur */ } }

// ------------------------------------------------------------------ bütün müşteriler: kime ne zaman gitti
export async function gorOzet(id) {
  if (id) return hazirla(Number(id));
  const gecerli = bekci();
  baslik('Müşteri özetleri', { alt: genisYazi(`Her müşteriye ${bilgiAraligi()} günde bir özet gider.`) });
  await yukle();
  if (!gecerli()) return;
  const l = bilgilendirmeler();
  icerik.innerHTML = l.length ? `<div class="liste">${l.map(satir).join('')}</div><p class="soluk" style="margin:10px 0 0">Günü gelen özet Hatırlatmalar'da da görünür. Kaç günde bir gideceğini <a href="#/ayarlar">Ayarlar</a>'dan değiştirebilirsin.</p>` : '<div class="bos">Müşterisi olan sipariş yok.</div>';
  bagla(icerik, () => gorOzet());
}
const satir = (x) => `<div class="kalem" data-bilgi="${x.s.id}" role="button" tabindex="0"><span style="color:var(--ana)">${ikon('ozet', 22)}</span><span class="esnek"><span class="ad">${esc(x.s.ad)}</span><span class="soluk" style="display:block"><span class="${x.aktif ? 'gec' : ''}">${bilgiYazisi(x)}</span>${x.ert ? ` · ${gunAy(x.ert)} gününe ertelendi` : ''}${x.kapali ? ' · hatırlatma kapalı' : ''}</span></span><a class="btn kucuk ${x.aktif ? '' : 'ikincil'}" href="#/ozet/${x.s.id}">Hazırla</a></div>`;
export const bilgiSatirlari = (l) => l.map(satir).join('');
// Satıra dokununca: hazırla, elden bilgi verildi, ertele, sustur
export function bagla(kok, yenile) {
  $$('[data-bilgi]', kok).forEach((el) => {
    const ac = () => pencere(bilgiDurumu(V.siparisler.find((s) => s.id === Number(el.dataset.bilgi))), yenile);
    el.onclick = (e) => { if (!e.target.closest('a')) ac(); };
    el.onkeydown = (e) => { if (e.target === el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); ac(); } };
  });
}
async function pencere(x, yenile) {
  const { hatirlatmaYaz } = await import('./hatirlatma.js');
  modal(`<h2>${esc(x.s.ad)}</h2><p class="${x.aktif ? 'gec' : 'soluk'}" style="margin:3px 0 0">${bilgiYazisi(x)}</p>
    <div class="dugmeler"><a class="btn" href="#/ozet/${x.s.id}" data-kapat>Özet hazırla</a><button type="button" class="btn ikincil" id="bz-elle" data-kapat>Bugün elden bilgi verdim</button></div>
    <div style="font-weight:600;font-size:13px;margin:12px 0 5px">Ertele</div><div class="suzgec" style="margin:0">${[[1, 'Yarın'], [3, '3 gün sonra'], [7, '1 hafta sonra']].map(([n, a]) => `<button type="button" data-ert="${n}">${a}</button>`).join('')}${x.ert ? '<button type="button" data-ert="0">Ertelemeyi kaldır</button>' : ''}</div>
    <label class="satir" style="margin-top:12px"><input type="checkbox" id="bz-ac" ${x.kapali ? '' : 'checked'}> ${bilgiAraligi()} günde bir hatırlat</label>
    <div class="dugmeler"><button type="button" class="btn ikincil" data-kapat>Kapat</button></div>`, (m, kapat) => {
    $('#bz-elle', m).onclick = async () => { await elleYaz(x.s); bildir(`Yazıldı, sıradaki ${gunAy(gunEkle(bugun(), bilgiAraligi()))}`); yenile(); };
    $('#bz-ac', m).onchange = async (e) => { const a = e.target.checked; await hatirlatmaYaz((k) => { if (a) delete k.once[x.k]; else k.once[x.k] = -1; }); bildir(a ? 'Hatırlatılacak' : 'Bu tekne için hatırlatılmayacak'); yenile(); };
    $$('[data-ert]', m).forEach((b) => (b.onclick = async () => { const n = Number(b.dataset.ert); await hatirlatmaYaz((k) => { if (n) k.ertele[x.k] = gunEkle(V.h.today, n); else delete k.ertele[x.k]; }); kapat(); bildir(n ? `${gunAy(gunEkle(V.h.today, n))} gününe ertelendi` : 'Erteleme kalktı'); yenile(); }));
  });
}
// Telefonla ya da yüz yüze verilen bilgi: belge yok ama gün sayılır, o günkü durum da saklanır ki sonraki özet yalnız yenileri yazsın
const elleYaz = (s) => { const { v, odeme } = ozetVerisi(s); return kayitYaz('bilgi:', { _k: `bilgi:${s.id}:${v.gun}`, ad: v.ad, gun: v.gun, no: v.no, yol: 'elle', v, odeme, foto: [] }); };

// ------------------------------------------------------------------ hazırlama ekranı
async function hazirla(id) {
  const gecerli = bekci(), s0 = V.siparisler.find((x) => x.id === id);
  baslik('Müşteri özeti', { alt: s0 ? esc(s0.ad) : '' });
  await Promise.all([yukle(), belgeKur()]);
  const s = V.siparisler.find((x) => x.id === id), kim = s && siparisMusterisi(s.id);
  const T = taslakOku(id), S = { not: T.not || '', hazir: T.hazir !== false, foto: (await Promise.all((T.foto || []).slice(0, EN_COK).map((f) => fotoKur(f).catch(() => null)))).filter(Boolean), acik: null };
  const [kapak, hazir] = await Promise.all([kapakAl(s?.model), s ? hazirAl(s.model, ozetVerisi(s).v.no) : []]);
  // Önce yüklenenler, kalan kutulara hazırlar; renkler seçildiyse hazırların yerini müşterinin kendi teknesi alır
  let ek = {};
  const kendisi = () => ilkSayfaGorunumleri(s.model).filter((g) => ek[`g:${g}`]).map((g) => ({ hazir: KS + g, u: ek[`g:${g}`].oge.toDataURL('image/jpeg', 0.7), alt: GORUNUM[g][0], r: ek[`g:${g}`] }));
  let kendi = [];
  const fotolar = () => [...S.foto, ...(S.hazir ? (kendi.length ? kendi : hazir).slice(0, EN_COK - S.foto.length) : [])];
  if (!gecerli()) return;
  if (!s || stokMu(s) || !kim) { icerik.innerHTML = `<div class="bos">${s ? 'Bu tekne stok için yapılıyor, müşterisi yok.' : 'Sipariş bulunamadı.'} <a href="#/ozet">Müşteri özetlerine dön</a></div>`; return; }
  const ustYazi = () => `<a href="#/tekne/${s.id}">${esc(s.ad)}</a>. ${bilgiYazisi(bilgiDurumu(s))}.${diger.length ? ` Diğer teknesi: ${diger.map((x) => `<a href="#/ozet/${x.id}">${esc(x.ad)}</a>`).join(', ')}` : ''}`;
  const yenile = () => hazirla(id), tel = kim.kayit?.tel && telRakam(kim.kayit.tel), diger = kim.siparisler.filter((x) => x.id !== s.id), telefonda = dokunmatik() && !!navigator.share;
  baslik('Müşteri özeti', { alt: ustYazi(),
    eylem: `${tel ? `<a class="btn ikincil yalniz-genis" href="https://wa.me/${tel}" target="_blank" rel="noopener">${ikon('mesaj', 17)}WhatsApp</a>` : ''}<button type="button" class="btn ikincil yalniz-genis" data-yazdir>${ikon('yazici', 17)}Yazdır</button><button type="button" class="btn yalniz-genis" data-indir>${ikon('indir', 17)}PDF indir</button>` });
  const t0 = tekneOzeti(s), girilmemis = !t0.girildi || !t0.asamalar.some((m) => m.hazir != null);
  icerik.innerHTML = `<div class="ozet"><div class="ozet-sol"><div id="oz-uyari"></div>
      <details class="kart oz-durum" ${girilmemis ? 'open' : ''}><summary><h2>1. Teknede son durum</h2><span class="soluk" id="oz-durum-yazi"></span>${ikon('asagi', 15)}</summary><div id="oz-durum"></div></details>
      <section class="kart"><h2>2. Not</h2><label for="oz-not" style="margin-top:0;font-weight:400;font-size:13px">Bu bilgilendirmeyle gidecek bir not var mı?</label><textarea id="oz-not" rows="4" maxlength="900" placeholder="Boş bırakırsan not bölümü çıkmaz">${esc(S.not)}</textarea><div class="gec" id="oz-not-uyari" style="font-size:12.5px;margin-top:4px" hidden>Not sayfaya sığmıyor, biraz kısalt.</div></section>
      <section class="kart"><h2>3. Fotoğraflar</h2><div class="soluk" style="font-size:13px;margin:-2px 0 8px">En çok ${EN_COK} tane. Çek ya da seç, sayfadaki yerine kendisi oturur.</div><div class="foto-kutular" id="oz-foto"></div>
        <div class="dugmeler">${dokunmatik() ? `<button type="button" class="btn ikincil" id="oz-cek">${ikon('foto', 18)}Fotoğraf çek</button>` : ''}<button type="button" class="btn ikincil" id="oz-sec">${ikon('resim', 18)}${dokunmatik() ? 'Galeriden seç' : 'Fotoğraf seç'}</button></div>
        ${hazir.length ? '<label class="satir" style="margin-top:10px;font-weight:400"><input type="checkbox" id="oz-hazir"> Boş kalan kutulara hazır fotoğraf koy</label>' : ''}
        <input type="file" id="oz-kamera" accept="image/*" capture="environment" hidden><input type="file" id="oz-galeri" accept="image/*" multiple hidden></section>
      <section class="kart"><div class="satir"><span class="esnek"><b>${esc(kim.ad)}</b><span class="soluk" style="display:block">Belgede adı böyle yazar. ${kim.kayit?.tel ? esc(kim.kayit.tel) : 'Telefonu yazılı değil.'}</span></span><button type="button" class="btn ikincil kucuk" id="oz-kisi">${kim.kayit ? 'Düzenle' : 'Bilgilerini yaz'}</button></div></section>
      <div id="oz-gitti"></div><div id="oz-eski" class="yalniz-genis"></div></div>
    <div class="ozet-sag"><button type="button" class="ozet-kagit" id="oz-kagit" aria-label="Önizlemeyi büyüt"></button><div class="soluk" id="oz-alt" style="text-align:center;margin-top:6px"></div></div><div class="dar-liste" id="oz-eski-dar"></div></div>
    <div class="ozet-bar">${telefonda ? `<button type="button" class="btn" data-paylas>${ikon('gonder', 18)}Müşteriye gönder</button>` : ''}<button type="button" class="btn ${telefonda ? 'ikincil' : ''}" data-indir>${ikon('indir', 18)}${telefonda ? 'İndir' : 'PDF indir'}</button><button type="button" class="btn ikincil" data-yazdir aria-label="Yazdır" title="Yazdır">${ikon('yazici', 19)}</button></div>`;

  let son = null, bekler = 0;
  const veri = () => { const x = ozetVerisi(s, { not: S.not }), k = x.v.kisi; if (k) Object.assign(k, gorunumPayla(s.model, fotolar().filter((f) => f.hazir?.startsWith(KS)).map((f) => f.hazir.slice(KS.length)), !!x.v.ops)); return x; };
  const onizle = () => {
    if (!gecerli()) return;
    const kagit = $('#oz-kagit'), p = new B.Tuval(kagit, Math.min(1900, Math.max(1190, kagit.clientWidth * (devicePixelRatio || 1))), B.yazilar);
    son = ciz(p, veri().v, kapak, fotolar(), ek); p.bitir(); $('#oz-not-uyari').hidden = !son.notKesildi;
    $('#oz-alt').textContent = p.no > 1 ? `Müşteriye giden ${p.no} sayfa. Büyütmek için dokun.` : 'Müşteriye giden sayfa. Büyütmek için dokun.';
  };
  const degisti = (ms = 250) => { clearTimeout(bekler); bekler = setTimeout(() => { taslakYaz(id, S); onizle(); }, ms); };

  // Eksikler: belgeye nasıl yansıyacağı yanında
  const uyariCiz = () => {
    const t = tekneOzeti(s), l = [];
    if (t.bedel == null) l.push(['siparis', 'Sözleşme bedeli yazılmadı', t.kalan == null ? 'Yazılana kadar belgede hesap bölümü çıkmaz.' : 'Belgede yalnız kalan ve ödeme günleri görünür.', 'Yaz']);
    if (!s.teslim_hedefi) l.push(['siparis', 'Teslim günü yazılmadı', 'Belgede "Belirlenecek" yazar.', 'Yaz']);
    if (Math.abs(t.fark) >= 1) l.push(['siparis', 'Sözleşme ile alınan ve kalan tutmuyor', `${dv(Math.abs(t.fark), s.para_birimi)} fark var, düzeltmeden gönderme.`, 'Düzelt']);
    if (t.geciken) l.push(['para', `${dv(t.geciken, s.para_birimi)} ödemenin günü geçti`, 'Belgede kırmızı görünür. Para geldiyse önce tahsilatı gir.', 'Tahsilat gir']);
    if (!girildi(s) || !opsiyonlar(s).length) l.push(['secim', !girildi(s) && !opsiyonlar(s).length ? 'Kişiselleştirme ve opsiyonlar girilmedi' : !girildi(s) ? 'Kişiselleştirme girilmedi' : 'Opsiyonlar girilmedi', 'Girince mektuba kendi sayfasıyla eklenir.', 'Gir']);
    $('#oz-uyari').innerHTML = l.length ? `<div class="kart oz-eksik">${l.map(([k, a, b, d]) => `<div class="satir"><span class="esnek"><b>${a}</b><span class="soluk" style="display:block">${b}</span></span><button type="button" class="btn ikincil kucuk" data-yaz="${k}">${d}</button></div>`).join('')}</div>` : '';
    $$('[data-yaz]').forEach((b) => (b.onclick = () => (b.dataset.yaz === 'secim' ? (location.hash = `#/secim/${s.id}`) : b.dataset.yaz === 'para' ? paraGirisi(yenile, { siparis_id: s.id }) : tekneFormu({ ...s }, yenile, () => (location.hash = '#/siparisler')))));
  };
  // Parçada her dokunuş bir sonraki durum (başlanmadı, yapılıyor, bitti), aşamalarda üç seçenek; yapılanların günleri altta. Üretim takibiyle aynı kayıt
  const durumCiz = () => {
    const t = tekneOzeti(s), n = t.parcalar.filter(bittiMi).length, bitti = t.asamalar.filter(bittiMi).length, sur = t.asamalar.filter(yapiliyor).length, yp = t.parcalar.filter(yapiliyor).length, yapilan = [...t.parcalar, ...t.asamalar].filter(yapiliyor), bos = t.asamalar.filter((m) => m.hazir == null).length;
    $('#oz-durum-yazi').textContent = [n || (t.parcalar.length && !yp) ? `${t.parcalar.length} parçanın ${ekSi(n)} hazır` : '', yp ? `${yp} parça yapılıyor` : '', t.asamalar.length ? (bitti || sur ? [bitti ? `${bitti} aşama bitti` : '', sur ? `${sur} aşama yapılıyor` : ''].filter(Boolean).join(', ') : bos === t.asamalar.length ? 'aşamalar girilmedi' : 'hiçbir aşamaya başlanmadı') : ''].filter(Boolean).join(', ');
    $('#oz-durum').innerHTML = `<div class="cipler">${t.parcalar.map((m) => `<button type="button" class="cip ${yapiliyor(m) ? 'suruyor' : ''}" data-parca="${m.id}" aria-pressed="${bittiMi(m)}">${ikon(bittiMi(m) ? 'tamam' : yapiliyor(m) ? 'uretim' : 'arti', 15)}<span>${esc(m.urun)}<small>${durumAdi(m)}</small></span></button>`).join('')}</div>
      ${yapilan.length ? `<h3 class="yapilan-bas">Şu an yapılanlar</h3>${yapilan.map((m) => `<div class="uc-satir"><span>${esc(m.urun)}<span class="soluk" style="display:block;font-size:12.5px">${esc(gunYazisi(m) || 'Günleri yazılmadı')}</span></span><button type="button" class="btn ikincil kucuk" data-gunler="${m.id}">${isoGun(m.marka) ? 'Günleri değiştir' : 'Tahmini bitiş yaz'}</button></div>`).join('')}` : ''}
      ${t.asamalar.map((m) => { const d = m.hazir == null ? null : bittiMi(m) ? 1 : Number(m.hazir) > 0 ? 0.5 : 0; return `<div class="uc-satir"><span>${esc(m.urun)}</span><span class="uc" role="group" aria-label="${esc(m.urun)}">${[[0, 'Başlanmadı'], [0.5, 'Yapılıyor'], [1, 'Bitti']].map(([k, a]) => `<button type="button" data-asama="${m.id}" data-d="${k}" aria-pressed="${d === k}">${a}</button>`).join('')}</span></div>`; }).join('')}
      ${bos && t.asamalar.length ? `<p class="soluk" style="margin:8px 0 0">${bos === t.asamalar.length ? 'Aşamaların durumu' : `${bos} aşamanın durumu`} girilmedi; belgede "Başlanmadı" yazar.</p>` : ''}`;
    const yaz = async (b, is) => { $$('#oz-durum button').forEach((x) => (x.disabled = true)); try { await is(); } finally { if (gecerli()) { durumCiz(); onizle(); } } };
    $$('[data-parca]').forEach((b) => (b.onclick = () => yaz(b, () => hazirYaz(Number(b.dataset.parca), sonrakiDurum(t.parcalar.find((m) => m.id === Number(b.dataset.parca)))))));
    $$('#oz-durum [data-gunler]').forEach((b) => (b.onclick = () => gunFormu(V.maliyet.find((m) => m.id === Number(b.dataset.gunler)), () => { if (gecerli()) { durumCiz(); onizle(); } })));
    $$('[data-asama]').forEach((b) => (b.onclick = () => { if (b.getAttribute('aria-pressed') !== 'true') yaz(b, () => hazirYaz(Number(b.dataset.asama), Number(b.dataset.d))); }));
  };
  const fotoCiz = () => {
    $('#oz-foto').innerHTML = Array.from({ length: EN_COK }, (_, i) => { const f = S.foto[i]; return f ? `<div class="foto-kutu"><img src="${f.d}" alt="Fotoğraf ${i + 1}"><button type="button" class="foto-sil" data-sil="${i}" aria-label="Fotoğraf ${i + 1}, çıkar">${ikon('kapat', 15)}</button><input data-alt="${i}" value="${esc(f.alt)}" maxlength="60" placeholder="Altına yazı" aria-label="Fotoğraf ${i + 1}, altına yazı"></div>` : (h => `<button type="button" class="foto-kutu bosta ${h ? 'hazir' : ''}" data-bosta aria-label="${h ? 'Hazır fotoğraf, kendi fotoğrafını koy' : 'Fotoğraf ekle'}">${h ? `<img src="${h.u}" alt=""><i>Hazır</i>` : `${ikon('foto', 24)}<span>${i + 1}</span>`}</button>`)(fotolar()[i]); }).join('');
    if ($('#oz-hazir')) $('#oz-hazir').checked = S.hazir;
    $$('[data-sil]').forEach((b) => (b.onclick = () => { S.foto.splice(Number(b.dataset.sil), 1); fotoCiz(); degisti(0); }));
    $$('[data-alt]').forEach((x) => (x.oninput = () => { S.foto[Number(x.dataset.alt)].alt = x.value.trim(); degisti(); }));
    $$('[data-bosta]').forEach((b) => (b.onclick = () => $('#oz-galeri').click()));
    [$('#oz-cek'), $('#oz-sec')].forEach((b) => b && (b.disabled = S.foto.length >= EN_COK));
  };
  const fotoAl = async (e) => {
    const l = [...e.target.files]; e.target.value = '';
    if (!l.length) return;
    const yer = EN_COK - S.foto.length;
    if (l.length > yer) bildir(`En çok ${EN_COK} fotoğraf; ilk ${yer} tanesi alındı`);
    for (const d of l.slice(0, yer)) { try { S.foto.push(await fotoOku(d)); } catch (x) { console.error(x); bildir(`${d.name || 'Fotoğraf'} açılamadı. JPEG ya da PNG seç.`, true); } }
    if (gecerli()) { fotoCiz(); degisti(0); }
  };
  const eskiCiz = () => {
    const l = bilgiler(s.id).reverse(), h = l.length ? `<h2 class="bb" style="margin:16px 0 7px">Gönderilenler</h2><div class="liste">${l.map((r, i) => `<div class="kalem" style="cursor:default"><span class="esnek"><span class="ad">${gunAy(r.gun, true)}</span><span class="soluk" style="display:block">${esc([`${r.no}. bilgilendirme`, r.yol === 'elle' ? 'elden bilgi verildi' : '', r.v?.kalan != null ? `kalan ${dv(r.v.kalan, r.v.para)}` : '', r.v?.not].filter(Boolean).join(' · ').slice(0, 130))}</span></span>${r.yol !== 'elle' && r.v ? `<button type="button" class="btn ikincil kucuk" data-ac="${i}">PDF</button>` : ''}<button type="button" class="kaldir" data-cik="${i}" aria-label="${gunAy(r.gun)} kaydını sil">${ikon('cop', 16)}</button></div>`).join('')}</div>` : '';
    $('#oz-eski').innerHTML = h; $('#oz-eski-dar').innerHTML = h;
    $$('[data-ac]').forEach((b) => (b.onclick = async () => { b.disabled = true; try { const k = l[b.dataset.ac]._k; await eskiyiAc(bilgiler(s.id).find((r) => r._k === k)); } finally { b.disabled = false; } }));
    $$('[data-cik]').forEach((b) => (b.onclick = async () => { const r = l[b.dataset.cik]; if (!confirm(`${gunAy(r.gun, true)} bilgilendirmesi silinsin mi? Müşteriye giden dosya değişmez. Değişiklik geçmişinden geri alabilirsin.`)) return; await kayitSil(r._k); bildir('Silindi'); gittiCiz(); eskiCiz(); onizle(); }));
  };
  const gittiCiz = () => {
    $('#altbaslik').innerHTML = ustYazi();
    const r = bilgiler(s.id).find((x) => x.gun === bugun());
    $('#oz-gitti').innerHTML = r ? `<div class="durum" style="margin:0 0 10px"><div class="ana">Bugün gönderildi sayıldı</div><p>Sıradaki özet ${gunAy(gunEkle(r.gun, bilgiAraligi()), true)}. <button type="button" class="metin-btn ic" id="oz-geri">Göndermedim, geri al</button></p></div>` : '';
    $('#oz-geri')?.addEventListener('click', async () => { await kayitSil(r._k); bildir('Gönderilmedi sayıldı'); gittiCiz(); eskiCiz(); });
  };
  // Paylaşma menüsü ancak dokunur dokunmaz açılabildiği için dosya o anda, beklemeden yapılır
  const ver = async (paylas) => {
    const { v, odeme } = veri(), hepsi = fotolar(), r = pdfYap(v, kapak, hepsi, ek);
    if (r.notKesildi) { bildir('Not sayfaya sığmıyor, biraz kısalt', true); $('#oz-not').focus(); return; }
    if (paylas && paylasilir(r.dosya)) { try { await navigator.share({ files: [r.dosya] }); } catch (e) { if (e.name === 'AbortError') return; indir(r.dosya); } } else indir(r.dosya);
    const foto = [...S.foto], kayit = { _k: `bilgi:${s.id}:${v.gun}`, ad: v.ad, gun: v.gun, no: v.no, yol: 'pdf', v: { ...v, foto: hepsi.map((f) => ({ alt: f.alt })) }, odeme, foto: hepsi.map((f) => f.hazir || null) }; // yüklenenlerin yeri birazdan dolar
    await kayitYaz('bilgi:', kayit);
    bildir(paylas ? 'Gönderildi olarak yazıldı' : tel ? 'PDF indi. WhatsApp\'ta müşteriye ekle.' : 'PDF indi');
    S.not = ''; S.foto = []; taslakYaz(id, S); // gönderilen saklandı, taslağa gerek kalmadı; ekrandaki hâli bu açılışta kalsın
    S.not = v.not; S.foto = foto;
    gittiCiz(); eskiCiz();
    if (foto.length) try { // fotoğraflar arkadan yüklenir; olmazsa belge fotoğrafsız saklanır
      const yollar = [];
      for (const [i, f] of foto.entries()) { const yol = `${D.ben.id}/ozet-${s.id}-${v.gun}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}${i}.jpg`, x = await sb.storage.from(DEPO).upload(yol, new Blob([f.r.veri], { type: 'image/jpeg' }), { contentType: 'image/jpeg' }); if (x.error) throw x.error; yollar.push(yol); }
      if (V.ayar[kayit._k]) await gunluksuz(() => kayitYaz('bilgi:', { ...kayit, foto: kayit.foto.map((y, i) => y || yollar[i]) }));
    } catch (e) { console.warn('Fotoğraf saklanamadı', e); }
  };

  uyariCiz(); durumCiz(); fotoCiz(); gittiCiz(); eskiCiz();
  await B.yazilariYukle(new B.Tuval(document.createElement('div'), 10, B.yazilar));
  if (!gecerli()) return;
  onizle();
  // Seçilen renklerdeki fotoğraflar arkadan hazırlanır; bitmeden gönderilirse mektup eksik giderdi
  if (veri().v.kisi) {
    const d = $$('[data-paylas], [data-indir], [data-yazdir]'); d.forEach((b) => (b.disabled = true)); $('#oz-alt').textContent = 'Seçilen renklerde fotoğraflar hazırlanıyor…';
    const v0 = veri().v; v0.kisi.f = butunGorunumler(s.model); v0.kisi.e = [];
    kisiResimleri(v0).then((x) => { if (!gecerli()) return; ek = x.r; kendi = kendisi(); fotoCiz(); onizle(); if (x.eksik) bildir('Bazı fotoğraflar açılamadı; mektupta yer almaz. İnterneti kontrol edip sayfayı yeniden aç.', true); }).finally(() => d.forEach((b) => (b.disabled = false)));
  }
  $('#oz-not').oninput = (e) => { S.not = e.target.value; degisti(); };
  $('#oz-sec').onclick = () => $('#oz-galeri').click();
  $('#oz-cek')?.addEventListener('click', () => $('#oz-kamera').click());
  $('#oz-kamera').onchange = $('#oz-galeri').onchange = fotoAl;
  $('#oz-hazir')?.addEventListener('change', (e) => { S.hazir = e.target.checked; fotoCiz(); degisti(0); });
  $('#oz-kisi').onclick = () => musteriFormu(kim, yenile);
  $('#oz-kagit').onclick = () => $('#oz-kagit').classList.toggle('buyuk');
  $$('[data-paylas]').forEach((b) => (b.onclick = () => ver(true)));
  $$('[data-indir]').forEach((b) => (b.onclick = () => ver(false)));
  $$('[data-yazdir]').forEach((b) => (b.onclick = () => { const { v } = veri(); return yazdir({ ad: 'Müşteri özeti', dosya: `Barbossa_${dosyaMetni(v.model)}_${dosyaMetni(v.ad)}`, yazilar: B.yazilar, ciz: (p) => ciz(p, v, kapak, fotolar(), ek) }); }));
}
