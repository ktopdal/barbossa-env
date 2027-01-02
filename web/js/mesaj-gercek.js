// Barbossa ERP - Mesajlar'ın gerçek yazışmaları. Bağlı bir hat varsa mesaj-veri.js burayı indirir; yoksa örnekler durur.
// Okuma: mesaj_* tabloları (canlı dinlenir). Yazma: not, etiket, kapatma gibi işler doğrudan tabloya; müşteriye giden her şey 'mesaj-gonder' fonksiyonuna.
// Ekranın bildiği biçim örneklerinkiyle aynıdır: satır (veritabanı) -> kayıt (ekran) çevirisi aşağıdadır.
import { D, sade, sb } from './ortak.js';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from './config.js';
import { V, bugun, gunAy, kayitYaz } from './veri.js';
import { ASAMA, musteriler } from './musteri.js';
import { M, haber, kisi, modelAdi } from './mesaj-veri.js';

const DEPO = 'mesaj', BOS = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="8" height="6"%3E%3Cpath fill="%23DDE5EA" d="M0 0h8v6H0z"/%3E%3C/svg%3E';
const ms = (z) => (z ? Date.parse(z) : null);
const gorusmeNo = (no) => M.gorusmeler.find((g) => g.no === no);
const dene = (r) => { if (r.error) throw new Error(/fetch|network|load failed/i.test(r.error.message) ? 'Bağlantı yok, kaydedilmedi.' : r.error.message); return r.data; };
// Arkada yazılanlar: hata olursa kullanıcıya söylenir, ekran sunucudaki hâline döner
const yaz = (is) => Promise.resolve(is).then(dene).catch((e) => { haber('hata', null, e.message); tazele().catch(() => {}); });

export async function cagir(govde) {
  const { data: { session } } = await sb.auth.getSession();
  let r;
  try { r = await fetch(`${SUPABASE_URL}/functions/v1/mesaj-gonder`, { method: 'POST', headers: { Authorization: `Bearer ${session?.access_token}`, apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(govde) }); } catch { throw new Error('Bağlantı yok. İnterneti kontrol edip yeniden dene.'); }
  const v = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(v.hata || `Sunucu cevap vermedi (${r.status})`);
  return v;
}

// ------------------------------------------------------------------ telefon: kayıtta 905320000000, ekranda 0532 000 00 00
export const telDuz = (t) => { const d = String(t || '').replace(/\D/g, ''); return !d ? null : /^0?5\d{9}$/.test(d) ? `90${d.replace(/^0/, '')}` : d.replace(/^00/, ''); };
export const telYaz = (d) => (!d ? '' : /^905\d{9}$/.test(d) ? `0${d.slice(2, 5)} ${d.slice(5, 8)} ${d.slice(8, 10)} ${d.slice(10)}` : `+${d}`);

// ------------------------------------------------------------------ dosya adresleri: kapalı depodaki dosya geçici adresle açılır
const imza = new Map(), eksik = new Set();
let imzaBekler = 0;
function adres(ek) {
  if (!ek.dosya) return ek.adres || '';
  const i = imza.get(ek.dosya);
  if (i && i.son > Date.now() + 60000) return i.url;
  eksik.add(ek.dosya);
  imzaBekler ||= setTimeout(imzala, 30);
  return '';
}
async function imzala() {
  const l = [...eksik]; eksik.clear(); imzaBekler = 0;
  if (!l.length) return;
  const { data } = await sb.storage.from(DEPO).createSignedUrls(l, 6 * 3600);
  (data || []).forEach((x) => { if (x.signedUrl) imza.set(x.path, { url: x.signedUrl, son: Date.now() + 6 * 36e5 }); });
  const yeni = new Set(l);
  const l2 = M.gorusmeler.filter((g) => [...g.satir.values()].some((r) => yeni.has(r.ek?.dosya)));
  if (l2.length) { l2.forEach(kayitlariKur); haber('kart'); }
}
const boyYaz = (n) => (!n ? '' : n > 1e6 ? `${(n / 1e6).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);

// ------------------------------------------------------------------ satır -> kayıt
const DURUM = { sirada: 'sirada', gidiyor: 'sirada', gitti: 'gitti', ulasti: 'ulasti', okundu: 'okundu', gitmedi: 'gitmedi' }, SIRA = ['sirada', 'gitti', 'ulasti', 'okundu'];
function kayitYap(r) {
  const e = r.ek || {}, x = { id: `m${r.id}`, nolar: [r.id], yon: r.yon, tur: r.tur, metin: r.metin, z: ms(r.z), zSon: ms(r.z), kim: r.kim, durum: r.yon === 'giden' ? DURUM[r.durum] || 'gitti' : undefined, paket: r.paket || undefined, neden: r.neden || undefined, tepki: e.tepki, dis: r.dis_id, yanit: e.yanit, isNo: r.is_no };
  if (e.medya && !e.dosya) x.iniyor = (e.indirme || 0) < 6 ? 'İniyor…' : /^Dosya 50/.test(e.hata) ? e.hata : 'Dosya alınamadı';
  switch (r.tur) {
    case 'foto': x.dosya = [x.iniyor ? BOS : adres(e) || BOS]; break;
    case 'cikartma': x.adres = adres(e); break;
    case 'video': x.adres = adres(e); x.kapak = e.kapak || ''; x.ad = e.ad || 'Video'; break;
    case 'ses': x.adres = adres(e); x.sure = e.sure || 0; break;
    case 'dosya': x.ad = e.ad || 'Belge'; x.adres = adres(e); x.boy = typeof e.boy === 'number' ? boyYaz(e.boy) : e.boy; break;
    case 'konum': x.yer = e.yer || 'Konum'; x.alt = e.alt || (e.enlem ? `${Number(e.enlem).toFixed(5)}, ${Number(e.boylam).toFixed(5)}` : ''); x.nokta = e.enlem ? `${e.enlem},${e.boylam}` : ''; break;
    case 'kisi': x.kisiler = e.kisiler || []; break;
    case 'sablon': x.dugme = e.dugme || []; break;
  }
  return x;
}
// Art arda gelen fotoğraflar tek albüm olur (her biri ayrı mesajdır, durumları ayrı gelir)
const albumeGirer = (o, x) => o?.tur === 'foto' && x.tur === 'foto' && !o.metin && !x.metin && !o.tepki && !x.tepki && !x.yanit && o.yon === x.yon && o.kim === x.kim && o.paket === x.paket && o.iniyor === x.iniyor && (o.durum === 'gitmedi') === (x.durum === 'gitmedi') && x.z - o.zSon < 18e4;
function kayitlariKur(g) {
  const l = [...g.satir.values()].filter((r) => r.durum !== 'iptal').sort((a, b) => (a.durum === 'sirada') - (b.durum === 'sirada') || ms(a.z) - ms(b.z) || a.id - b.id), cikti = []; // sırada bekleyen en altta durur
  for (const r of l) {
    const x = kayitYap(r), o = cikti.at(-1);
    if (!albumeGirer(o, x)) { cikti.push(x); if (x.tur === 'foto' && x.durum === 'sirada') x.giden = 0; continue; }
    o.dosya.push(x.dosya[0]); o.nolar.push(...x.nolar); o.zSon = x.z;
    const gitti = o.nolar.filter((no) => !['sirada', 'gidiyor'].includes(g.satir.get(no).durum)).length;
    if (gitti < o.nolar.length) o.giden = gitti; else delete o.giden;
    if (x.durum && SIRA.indexOf(x.durum) < SIRA.indexOf(o.durum)) o.durum = x.durum;
  }
  // Birlikte gönderilenlerden biri gitmeyince kalanı da gitmez: nedeni ve düğme ilkinde durur, ötekilerde kısa yazı
  const ilk = new Map();
  for (const x of cikti) if (x.durum === 'gitmedi' && x.isNo) { const o = ilk.get(x.isNo); if (o) { x.ardi = true; o.kalan = true; } else ilk.set(x.isNo, x); }
  g.kayitlar = cikti;
  // Birlikte gönderilenlerden hâlâ sırada olan varsa üstte ilerleme çubuğu durur
  const suren = l.findLast((r) => r.is_no && ['sirada', 'gidiyor'].includes(r.durum)), once = g.gonderim;
  if (suren) { const t = l.filter((r) => r.is_no === suren.is_no); g.gonderim = { ad: suren.paket || 'Mesajlar', top: t.length, giden: t.filter((r) => !['sirada', 'gidiyor'].includes(r.durum)).length, isNo: suren.is_no }; } else g.gonderim = null;
  if (once && !g.gonderim) { const t = [...g.satir.values()].filter((r) => r.is_no === once.isNo); if (t.length) g.biten = { ad: once.ad, dur: t.some((r) => r.durum === 'iptal'), hata: t.some((r) => r.durum === 'gitmedi'), giden: t.filter((r) => ['gitti', 'ulasti', 'okundu'].includes(r.durum)).length }; }
}
const bittiMi = (g) => { const b = g.biten; if (!b) return; delete g.biten; if (b.giden || b.dur || b.hata) haber('paketBitti', g, b); };

// ------------------------------------------------------------------ okuma
const kisiYap = (k) => ({ id: `k${k.id}`, no: k.id, ad: k.ad, hitap: k.hitap, tel: telYaz(k.tel), kadi: k.kadi || '', kaynak: k.kaynak, reklam: k.reklam?.baslik || '', musteri: k.musteri || '', etiket: k.etiket || [], kampanyasiz: k.kampanyasiz });
const gorusmeAlan = (g) => ({ kisi: `k${g.kisi_id}`, kanal: g.kanal, hat: g.hat, yeni: g.yeni, yildiz: g.yildiz, kapali: g.kapali || false, hatirlat: ms(g.hatirlat), gelenZ: ms(g.gelen_z), bekleyenZ: ms(g.bekleyen_z), ilkZ: ms(g.ilk_z) });
function gorusmeKoy(x) {
  M.kisiler.set(`k${x.kisi.id}`, { ...M.kisiler.get(`k${x.kisi.id}`), ...kisiYap(x.kisi) });
  let g = gorusmeNo(x.id);
  if (!g) { g = { id: `g${x.id}`, no: x.id, satir: new Map(), gonderim: null, kayitlar: [] }; M.gorusmeler.push(g); }
  Object.assign(g, gorusmeAlan(x));
  x.kayitlar.forEach((r) => g.satir.set(r.id, r));
  kayitlariKur(g);
  return g;
}
const sablonYap = (s) => { // Meta'nın biçimi: parçalar. {{1}} ya da {{ad}} boşlukları ekrandaki {1} olur
  const p = (t) => s.parca.find((x) => x.type === t), govde = p('BODY')?.text || '', bas = p('HEADER'), ad = [...new Set([...govde.matchAll(/\{\{\s*([\w]+)\s*\}\}/g)].map((m) => m[1]))], ornek = p('BODY')?.example?.body_text?.[0] || [];
  return { id: `${s.ad}:${s.dil}`, ad: s.ad.replaceAll('_', ' '), kod: s.ad, dil: s.dil, tur: s.tur === 'MARKETING' ? 'Pazarlama' : 'Hizmet', cins: s.tur, adli: s.bicim === 'NAMED', adlar: ad,
    metin: [bas?.format === 'TEXT' ? `*${bas.text}*` : '', govde.replace(/\{\{\s*([\w]+)\s*\}\}/g, (_, a) => `{${ad.indexOf(a) + 1}}`), p('FOOTER')?.text || ''].filter(Boolean).join('\n'),
    alan: ad.map((a, i) => [/^\d+$/.test(a) ? ornek[i] ? `${i + 1}. boşluk, örnek: ${ornek[i]}` : `${i + 1}. boşluk` : a.replaceAll('_', ' '), i === 0 ? 'hitap' : '']), dugme: (p('BUTTONS')?.buttons || []).map((b) => b.text),
    olmaz: bas && bas.format !== 'TEXT' ? 'Başında dosya olan şablon henüz buradan gönderilemiyor.' : /\{\{/.test(bas?.text || '') ? 'Başlığında boşluk olan şablon henüz buradan gönderilemiyor.' : '' };
};
// Cihazdan seçilip pakete konan dosya kapalı depoda durur: kayıtta 'depo:yol' yazar, ekranda geçici adresi görünür
const yeri = new Map(); // ekrandaki adres -> depodaki yol
const adresleri = (p) => p.adim.flatMap((a) => (a.tur === 'foto' ? a.dosya : [a.adres])).filter(Boolean);
const adresCevir = (p, f) => ({ ...p, adim: p.adim.map((a) => (a.tur === 'foto' ? { ...a, dosya: a.dosya.map(f) } : a.adres ? { ...a, adres: f(a.adres) } : a)) });
async function paketAdresleri(l) {
  const yol = [...new Set(l.flatMap((p) => adresleri({ adim: [], ...p.deger })).filter((x) => x.startsWith('depo:')).map((x) => x.slice(5)))], url = new Map();
  if (yol.length) for (const x of dene(await sb.storage.from(DEPO).createSignedUrls(yol, 30 * 86400))) if (x.signedUrl) { url.set(`depo:${x.path}`, x.signedUrl); yeri.set(x.signedUrl, x.path); imza.set(x.path, { url: x.signedUrl, son: Date.now() + 29 * 864e5 }); }
  return l.map((p) => ({ ...p, deger: adresCevir({ adim: [], ...p.deger }, (a) => url.get(a) || a) }));
}
// Paketler: kendi değiştirdiklerin veritabanından, gerisi hazır listeden
const paketleriKur = (l, hazir) => { const d = new Map(l.map((p) => [p.id, p])); return [...hazir.filter((p) => !d.has(p.id)), ...l.filter((p) => !p.silindi).map((p) => ({ id: p.id, ad: p.ad, ...p.deger }))].filter((p) => p.adim.every((a) => a.tur !== 'video' || a.adres)); };

export async function yukle(hazir) {
  const [hat, liste, ayar, paket] = await Promise.all([sb.from('mesaj_hat').select('*').order('olusturma'), sb.rpc('mesaj_liste'), sb.from('mesaj_ayar').select('*'), sb.from('mesaj_paket').select('*').order('sira')]).then((l) => l.map(dene));
  M.hatlar = hat; M.kisiler = new Map(); M.gorusmeler = [];
  liste.forEach(gorusmeKoy);
  const a = Object.fromEntries(ayar.map((x) => [x.anahtar, x.deger]));
  M.etiketler = a.etiketler || hazir.etiketler;
  M.sessiz = a.bildirim?.sessiz || M.sessiz; M.tekBildirim = a.bildirim?.tek ?? true;
  M.paketler = paketleriKur(await paketAdresleri(paket), hazir.paketler);
  M.sablonlar = hat.flatMap((h) => (h.sablonlar || []).map((s) => ({ ...sablonYap(s), hat: h.id })));
  dinleCanli();
}
// Bağlantı kopup gelince ya da arkada bir yazma başarısız olunca: son hâl yeniden okunur
export async function tazele() {
  const l = dene(await sb.rpc('mesaj_liste')), var_ = new Set(l.map((x) => x.id));
  M.gorusmeler = M.gorusmeler.filter((g) => var_.has(g.no));
  l.forEach((x) => { const g = gorusmeKoy(x); bittiMi(g); });
  haber('liste');
}
export async function getir(no) { const [x] = dene(await sb.rpc('mesaj_liste', { p_id: no })); return x && gorusmeKoy(x); }
// Görüşme açılınca eski mesajları da gelir
export async function tamAl(g) {
  if (g.tam) return;
  g.tam = true;
  try { dene(await sb.from('mesaj_kayit').select('*').eq('gorusme_id', g.no).order('z', { ascending: false }).order('id', { ascending: false }).limit(300)).forEach((r) => g.satir.set(r.id, r)); kayitlariKur(g); haber('tam', g); } catch { g.tam = false; }
}

// ------------------------------------------------------------------ canlı: yeni satır ekrana kendiliğinden düşer
let kanal = null, koptu = false;
function dinleCanli() {
  if (kanal) return;
  kanal = sb.channel('mesajlar')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'mesaj_kayit' }, (p) => kayitGeldi(p).catch(console.error))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'mesaj_gorusme' }, (p) => gorusmeGeldi(p).catch(console.error))
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'mesaj_kisi' }, (p) => { const k = M.kisiler.get(`k${p.new.id}`); if (k) { Object.assign(k, kisiYap(p.new)); haber('kart'); } })
    .subscribe((d) => { if (d === 'SUBSCRIBED') { if (koptu) tazele().catch(() => {}); koptu = false; } else if (d !== 'CLOSED') koptu = true; });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && M.gercek) tazele().catch(() => {}); });
  setInterval(() => { if (koptu && M.gercek && document.visibilityState === 'visible') tazele().catch(() => {}); }, 20000);
}
async function kayitGeldi({ eventType, new: r, old }) {
  if (!M.gercek) return;
  if (eventType === 'DELETE') { const g = M.gorusmeler.find((x) => x.satir.has(old.id)); if (g) { g.satir.delete(old.id); kayitlariKur(g); haber('kayit', g); } return; }
  let g = gorusmeNo(r.gorusme_id);
  const yeni = !g?.satir.has(r.id);
  if (!g) { g = await getir(r.gorusme_id); if (!g) return; }
  koy(g, r); kayitlariKur(g);
  if (yeni && r.yon === 'gelen') haber('geldi', g, g.kayitlar.find((x) => x.nolar.includes(r.id)));
  else haber('kayit', g);
  bittiMi(g);
}
async function gorusmeGeldi({ eventType, new: x }) {
  if (!M.gercek || eventType === 'DELETE') return;
  const g = gorusmeNo(x.id);
  if (!g || !M.kisiler.has(`k${x.kisi_id}`)) { if (await getir(x.id)) haber('liste'); return; }
  Object.assign(g, gorusmeAlan(x));
  if (g.yeni && M.acik === g.id && document.visibilityState === 'visible') { g.yeni = 0; degis(g, { yeni: 0 }); } // ekranda duran görüşmeye yazılan okunmuş sayılır
  haber('liste');
}
// Satırı yerine koyar; biz gönderirken ekranda duran geçici satırın yerini asıl satır alır
function koy(g, r) {
  const t = r.ek?.gecici && [...g.satir.values()].find((x) => x.id < 0 && x.ek.gecici === r.ek.gecici);
  if (t) g.satir.delete(t.id);
  g.satir.set(r.id, r);
}

// ------------------------------------------------------------------ gönderme
let geciciNo = 0;
// Cihazdan seçilen dosya önce kapalı depoya çıkar; aynı dosya iki kez yüklenmez. Fotoğraf WhatsApp'ın aldığı biçime ve boya çevrilir
const yuklenen = new Map();
const depoya = (tur, adr, ad, klasor) => { if (!yuklenen.has(adr)) yuklenen.set(adr, dosyaYukle(tur, adr, ad, klasor).catch((e) => { yuklenen.delete(adr); throw e; })); return yuklenen.get(adr); };
async function dosyaYukle(tur, adr, ad, klasor) {
  const b = await (await fetch(adr)).blob();
  let v = b, uz = { 'image/jpeg': 'jpg', 'image/png': 'png', 'application/pdf': 'pdf', 'video/mp4': 'mp4' }[b.type];
  if (tur === 'foto' && (!uz || b.size > 4.5e6)) {
    const r = await createImageBitmap(b).catch(() => null);
    if (!r) throw new Error('Bu fotoğraf açılamadı. JPG ya da PNG seç.');
    const o = Math.min(1, 2560 / Math.max(r.width, r.height)), c = Object.assign(document.createElement('canvas'), { width: Math.round(r.width * o), height: Math.round(r.height * o) });
    c.getContext('2d').drawImage(r, 0, 0, c.width, c.height);
    v = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.88)); uz = 'jpg';
  }
  if (v.size > 50 * 1048576) throw new Error(`${ad || 'Dosya'} 50 MB’tan büyük, gönderilemiyor.`);
  const yol = `${klasor}/${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}.${uz || (/\.([a-z0-9]{1,8})$/i.exec(ad || '')?.[1] || 'bin').toLowerCase()}`;
  dene(await sb.storage.from(DEPO).upload(yol, v, { contentType: v.type || 'application/octet-stream' }));
  imza.set(yol, { url: adr, son: Date.now() + 864e5 }); yeri.set(adr, yol); // ekrandaki önizleme değişmesin
  return yol;
}
// Ekranın kaydı -> gönderilecek liste. Fotoğraflar tek tek gider
export const listeYap = (r) => (r.tur === 'foto' ? r.dosya.map((a) => ({ tur: 'foto', metin: '', ek: { adres: a } }))
  : r.tur === 'sablon' ? [{ tur: 'sablon', metin: r.metin, ek: { sablon: r.sablon, dugme: r.dugme } }]
    : r.tur === 'dosya' || r.tur === 'video' ? [{ tur: r.tur, metin: r.metin || '', ek: { adres: r.adres, ad: r.ad, boy: r.boy } }] : [{ tur: 'yazi', metin: r.metin, ek: r.yanit ? { yanit: r.yanit } : {} }]);
export async function gonder(g, liste, paket = '') {
  const simdi = Date.now(), is = liste.length > 1 ? `gecici${simdi}` : null;
  const l = liste.map((x, i) => ({ ...x, ek: { ...x.ek, gecici: `${simdi.toString(36)}${i}${Math.random().toString(36).slice(2, 6)}` } }));
  const t = l.map((x, i) => ({ id: --geciciNo, gorusme_id: g.no, yon: 'giden', tur: x.tur, metin: x.metin || '', ek: x.ek, kim: M.ben, durum: 'sirada', neden: '', paket, is_no: is, z: new Date(simdi + i).toISOString() }));
  t.forEach((r) => g.satir.set(r.id, r));
  g.kapali = false; g.yeni = 0; kayitlariKur(g); haber('gonderildi', g);
  try {
    for (const x of l) { const { adres: a, ...ek } = x.ek; if (yeri.has(a) || /^blob:/.test(a || '')) x.ek = { ...ek, dosya: yeri.get(a) || await depoya(x.tur, a, ek.ad, 'giden') }; }
    const { kayitlar } = await cagir({ is: 'gonder', gorusme: g.no, paket, liste: l });
    t.forEach((r) => g.satir.delete(r.id));
    kayitlar.forEach((r) => { if (!g.satir.has(r.id)) g.satir.set(r.id, r); });
    kayitlariKur(g); haber('kayit', g); bittiMi(g);
  } catch (e) {
    t.forEach((r) => { if (g.satir.has(r.id)) Object.assign(r, { durum: 'gitmedi', neden: e.message }); });
    delete g.biten; kayitlariKur(g); delete g.biten; haber('kayit', g); haber('gitmedi', g, e.message);
  }
}
export async function yeniden(g, x) {
  // Birlikte gönderilip kalanlar da aynı dokunuşla, sırasıyla yeniden gider
  const l = [...g.satir.values()].filter((r) => x.nolar.includes(r.id) || (x.isNo && r.is_no === x.isNo && r.durum === 'gitmedi')).sort((a, b) => Math.abs(a.id) - Math.abs(b.id)), yerel = l.filter((r) => r.id < 0);
  if (yerel.length) { yerel.forEach((r) => g.satir.delete(r.id)); await gonder(g, yerel.map((r) => { const { gecici: _, ...ek } = r.ek; return { tur: r.tur, metin: r.metin, ek }; }), yerel[0].paket); }
  for (const r of l.filter((y) => y.id > 0)) {
    Object.assign(r, { durum: 'sirada', neden: '', z: new Date().toISOString() }); kayitlariKur(g); haber('gonderildi', g);
    try { await cagir({ is: 'yeniden', kayit: r.id }); } catch (e) { Object.assign(r, { durum: 'gitmedi', neden: e.message }); kayitlariKur(g); haber('kayit', g); haber('gitmedi', g, e.message); }
  }
}
export const durdur = (g) => { if (g.gonderim && !/^gecici/.test(g.gonderim.isNo)) cagir({ is: 'dur', is_no: g.gonderim.isNo }).catch((e) => haber('hata', g, e.message)); };
export async function yeniGorusme(tel, ad) {
  const h = M.hatlar.find((x) => x.kanal === 'wa' && x.cevap);
  if (!h) throw new Error('Cevap yazılabilen bir WhatsApp numarası bağlı değil.');
  const { gorusme } = await cagir({ is: 'yeni', hat: h.id, tel, ad });
  return gorusmeNo(gorusme) || getir(gorusme);
}

// ------------------------------------------------------------------ programdan yazılanlar
export const degis = (g, d) => yaz(sb.from('mesaj_gorusme').update(d).eq('id', g.no));
export const degisHepsi = (l, d) => yaz(sb.from('mesaj_gorusme').update(d).in('id', l.map((g) => g.no)));
export async function satirEkle(g, r) { // not ve olay: önce ekranda görünür, sonra yazılır
  const t = { id: --geciciNo, gorusme_id: g.no, metin: '', ek: {}, durum: '', paket: '', kim: M.ben, z: new Date().toISOString(), ...r };
  g.satir.set(t.id, t); kayitlariKur(g);
  const { data, error } = await sb.from('mesaj_kayit').insert({ gorusme_id: g.no, yon: r.yon, tur: r.tur, metin: r.metin, kim: M.ben }).select('*').single();
  g.satir.delete(t.id); if (data) g.satir.set(data.id, data);
  kayitlariKur(g); haber('kayit', g);
  if (error) haber('hata', g, 'Kaydedilemedi, bağlantıyı kontrol et.');
  return data?.id;
}
export async function satirSil(g, nolar) { nolar.forEach((no) => g.satir.delete(no)); kayitlariKur(g); await yaz(sb.from('mesaj_kayit').delete().in('id', nolar)); }
const KISI = { ad: (v) => ({ ad: v, ad_bizden: true }), tel: (v) => ({ tel: telDuz(v) }), hitap: (v) => ({ hitap: v }), musteri: (v) => ({ musteri: v || null }), kampanyasiz: (v) => ({ kampanyasiz: v }), etiket: (v) => ({ etiket: v }) };
export function kisiYaz(k, d) {
  const v = Object.assign({}, ...Object.entries(d).filter(([a]) => KISI[a]).map(([a, x]) => KISI[a](x)));
  if ('tel' in d) k.tel = telYaz(telDuz(d.tel));
  return yaz(sb.from('mesaj_kisi').update(v).eq('id', k.no));
}
// ------------------------------------------------------------------ müşteri: ERP'nin müşteri kartı. Bağlanmamışsa telefonu aynı olan kart kendiliğinden bulunur
const KANALDAN = { wa: 'WhatsApp', ig: 'Instagram', fb: 'Diğer' }, son10 = (t) => String(t || '').replace(/\D/g, '').slice(-10);
let mListe = null, mSurum = null;
addEventListener('yazildi', () => { mListe = null; });
const musteriler_ = () => { if (!V.h) return []; if (!mListe || mSurum !== V.h) { mListe = musteriler(); mSurum = V.h; } return mListe; };
const siparisKutusu = (x) => { const t = x.ozet[0]; return t ? { ad: x.ozet.length > 1 ? `${x.ozet.length} sipariş` : t.s.model || t.s.ad, satir: x.ozet.length > 1 ? x.ozet.slice(0, 3).map((o) => [o.s.model || o.s.ad, o.durum]) : [['Yapım', t.durum], ['Teslim', t.s.teslim_hedefi ? gunAy(t.s.teslim_hedefi, true) : 'Günü seçilmedi']] } : null; };
export function musterisi(k) {
  const l = musteriler_(), r = son10(k.tel), x = (k.musteri && l.find((m) => m.kayit?._k === k.musteri)) || (r.length === 10 && l.find((m) => son10(m.kayit?.tel) === r));
  return x ? { id: x.key, ad: x.ad, asama: ASAMA[x.asama], adres: `#/musteri/${x.key}`, siparis: siparisKutusu(x) } : null;
}
export const musteriListesi = () => musteriler_().map((x) => ({ id: x.key, ad: x.ad, asama: ASAMA[x.asama], tel: x.kayit?.tel || '' }));
// Siparişi olup kartı açılmamış müşterinin kartı açılır; kartta telefon yoksa yazışmadaki yazılır
const kartiOlsun = async (x, tel) => (x.kayit && (x.kayit.tel || !tel) ? x.kayit._k : kayitYaz('musteri:', { ...(x.kayit || { ad: x.ad, asama: 'siparis', siparisler: x.siparisler.map((s) => s.id), acilis: bugun() }), tel: x.kayit?.tel || tel || '' }));
export async function musteriYap(g, { ad, tel, hitap }) {
  const k = kisi(g), x = musteriler_().find((m) => sade(m.ad) === sade(ad) || (son10(tel).length === 10 && son10(m.kayit?.tel) === son10(tel)));
  const musteri = x ? await kartiOlsun(x, tel) : await kayitYaz('musteri:', { ad, tel, asama: 'aday', kaynak: KANALDAN[g.kanal], model: modelAdi(g), siparisler: [], acilis: bugun() });
  mListe = null; Object.assign(k, { ad, hitap, musteri });
  kisiYaz(k, { ad, hitap, musteri, ...(tel ? { tel } : {}) });
  return x?.ad || '';
}
export async function musteriBagla(k, id) {
  const x = musteriler_().find((m) => m.key === id);
  k.musteri = await kartiOlsun(x, k.tel); mListe = null;
  kisiYaz(k, { musteri: k.musteri });
  return x.ad;
}
export const birlestir = (k, hedef) => yaz(sb.rpc('mesaj_birlestir', { p_kisi: k.no, p_hedef: hedef.no })).then(tazele);
export const ayarYaz = (anahtar, deger) => yaz(sb.from('mesaj_ayar').upsert({ anahtar, deger }));
export const paketYaz = (p, silindi = false) => yaz((async () => {
  const yer = new Map();
  for (const a of p.adim) for (const x of adresleri({ adim: [a] })) if (yeri.has(x) || /^blob:/.test(x)) yer.set(x, `depo:${yeri.get(x) || await depoya(a.tur, x, a.ad, 'paket')}`);
  const { id, ad, ...deger } = adresCevir(p, (x) => yer.get(x) || x);
  return sb.from('mesaj_paket').upsert({ id, ad, sira: Math.max(0, M.paketler.findIndex((x) => x.id === id)), deger, silindi });
})());
// Hatırlatma telefona da gelir: programın var olan bildirimlerine bir kezlik alarm yazılır (Diğer APP > Web Push'ta görünür)
export function alarmYaz(g, z) {
  const anahtar = `bildirim:mesaj${g.no}`;
  if (D.ben?.rol !== 'yonetici') return;
  if (!z) { yaz(sb.from('nakit_ayarlar').delete().eq('anahtar', anahtar)); return; }
  const [gun, saat] = new Date(z).toLocaleString('sv-SE', { timeZone: 'Europe/Istanbul' }).split(' ');
  yaz(sb.from('nakit_ayarlar').upsert({ anahtar, deger: JSON.stringify({ mesaj: `${kisi(g).ad}: yazışmaya dön`, gun, saat: saat.slice(0, 5), tekrar: '' }), aciklama: '' }));
}
