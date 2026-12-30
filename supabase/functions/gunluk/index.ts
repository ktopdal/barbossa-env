// Günlük işler: döviz kurları ve telefon bildirimleri.
// Zamanlayıcı (0003_zamanlayici.sql, 0004_zamanlayici_24_saat.sql) günün her saatinde 15 dakikada bir çağırır; hangi işin vakti geldiğine burası bakar.
//   bildirimler          Vakti gelen her şey gider: ödeme ve alacak hatırlatması, sabah ve öğle kuru, Web Push sayfasından eklenenler (plan: bildirim-plan.js)
//   sabah ve gün ortası  ING'nin alış kuru kaydedilir (bildirimi kapalı olsa da)
//   15.30'dan sonra      Merkez Bankası'nın günlük kuru kaydedilir, atlanan gün varsa tamamlanır
// Programdan (yönetici oturumuyla): { is: 'deneme', endpoint } o telefona hemen bildirim, { is: 'kur' } şu anki kur.
// Kayıtlar nakit_ayarlar tablosunda. Burası yazar: kur_ing, kur_tcmb, bildirim_kaydi (hangi gün ne gitti), bildirim_son (son çalışma, hata).
// Program yazar: bildirim_kuyrugu (hatırlatma listesi), bildirim:… (eklenen bildirimler), bildirim_istisna (tek günlük değişiklikler), bildirim_sabah / _ogle / _hatirlatma (saatler)
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';
import { dakika, gunAy, gunEkle, GUNLER, gunPlani, haftaGunu, hatirlatmaBildirimi, istanbul, PROGRAM, sure } from './bildirim-plan.js';

const ING = Deno.env.get('ING_ADRES') ?? 'https://www.ing.com.tr/ProxyManagement/SiteManagerService_Script.aspx/GetCurrencyRates';
const TCMB = Deno.env.get('TCMB_ADRES') ?? 'https://www.tcmb.gov.tr/kurlar/';
const KIMLIK = 'Mozilla/5.0 (compatible; barbossa-erp/1.0; +https://env.barbossa.com.tr)';
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
type Dilim = 's' | 'o';
// [euro alış, euro satış, euro nakit alış, dolar alış, dolar satış, dolar nakit alış, saat]
type IngKuru = [number, number, number, number, number, number, string];
type IngKart = Record<string, Partial<Record<Dilim, IngKuru>>>;
type TcmbKart = Record<string, { EUR: number; USD: number }>;
type Son = { c?: string; yok?: string[]; hata?: string }; // c son çalışma, yok Merkez Bankası'nın kur yayımlamadığı günler
// z gittiği (denendiği) saat, v planlanan saat, b başlık, m yazı, n kaç cihaza gitti, e gitmediyse nedeni ('yok': kayıtlı telefon yok)
type Kayit = Record<string, Record<string, { z: string; v: string; b: string; m: string; n: number; e?: string }>>;
type Kart = { id: string; mesaj: string; gun: string; saat: string; tekrar?: string };
type Abone = { id: number; endpoint: string; p256dh: string; auth: string };
type Bildirim = { baslik: string; metin: string; grup: string; url: string; sayi?: number };

const yanit = (veri: unknown, durum = 200) => new Response(JSON.stringify(veri), { status: durum, headers: { ...cors, 'Content-Type': 'application/json' } });
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

// ------------------------------------------------------------------ gün ve yazım
const haftaSonu = (g: string) => [0, 6].includes(haftaGunu(g));
const f2 = (n: number) => n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const farkYaz = (n: number) => (Math.abs(n) < 0.005 ? 'aynı' : `${n > 0 ? '+' : '−'}${f2(Math.abs(n))}`);
// Banka gece, hafta sonu ve tatilde alış ile satışın arasını açar (gündüz yüzde 2-3, kapalıyken 4-5): o kurlar karşılaştırmaya girmez
const gunduz = (r?: IngKuru) => !!r && (r[1] - r[0]) / r[0] < 0.033;
const simdi = () => new Date(Deno.env.get('SIMDI') ?? Date.now()).getTime();
const bekle = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ------------------------------------------------------------------ kurlar
async function ingKuru(gun: string, saat: string): Promise<IngKuru | null> { // bankanın kendi kur sayfasının kullandığı adres
  for (let i = 0; i < 3; i++) {
    if (i) await bekle(1500);
    try {
      const r = await fetch(ING, { method: 'POST', headers: { 'Content-Type': 'application/json', 'User-Agent': KIMLIK }, body: JSON.stringify({ date: `${gun}T${saat}:00.000Z` }), signal: AbortSignal.timeout(12000) });
      const l = (await r.json()).d as Record<string, number | string>[];
      const s = ['EUR', 'USD'].flatMap((k) => { const x = l.find((y) => y.CurrencySymbol === k)!; return [x.BuyingExchangeRate, x.SellingExchangeRate, x.BuyingEffectiveRate].map((n) => Math.round(Number(n) * 1e4) / 1e4); });
      if (s.every((n) => n > 1) && s[0] < s[1] && s[3] < s[4]) return [...s, saat] as IngKuru;
      throw new Error('ING kuru beklenen biçimde değil');
    } catch (e) { console.error('ING', String(e)); }
  }
  return null;
}
async function tcmbKuru(gun: string) { // null: o gün için yayımlanmış kur yok
  const [y, a, g] = gun.split('-');
  const r = await fetch(`${TCMB}${y}${a}/${g}${a}${y}.xml`, { headers: { 'User-Agent': KIMLIK }, signal: AbortSignal.timeout(12000) });
  if (r.status === 404) { await r.body?.cancel(); return null; }
  if (!r.ok) throw new Error(`Merkez Bankası ${r.status}`);
  const x = await r.text(), al = (k: string) => Number(x.match(new RegExp(`CurrencyCode="${k}"[\\s\\S]*?<ForexSelling>([\\d.]+)</ForexSelling>`))?.[1]);
  const k = { EUR: al('EUR'), USD: al('USD') };
  if (!(k.EUR > 1 && k.USD > 1)) throw new Error('Merkez Bankası kuru okunamadı');
  return k;
}

// ------------------------------------------------------------------ bildirim metinleri
function kurBildirimi(gun: string, dilim: Dilim | '', r: IngKuru | null, ing: IngKart, tcmb: TcmbKart): Bildirim {
  const satir: string[] = [], tg = Object.keys(tcmb).filter((g) => g <= gun).sort().pop();
  const mb = tg ? `Merkez Bankası satış (${gunAy(tg)}): € ${f2(tcmb[tg].EUR)}, $ ${f2(tcmb[tg].USD)}` : '';
  if (r) {
    // Sabah kuru önceki iş gününün sabahıyla, gün ortası kuru aynı günün sabahıyla karşılaştırılır
    const og = Object.keys(ing).filter((g) => g < gun && gunduz(ing[g].s)).sort().pop(), sabah = dilim !== 's' && gunduz(ing[gun]?.s) ? ing[gun].s : undefined, o = sabah ?? (og ? ing[og].s : undefined);
    if (!gunduz(r)) satir.push('Banka gece ve tatil kurunda; iş günü gündüz daha yüksekten alıyor.');
    else if (o) { const f = [farkYaz(r[0] - o[0]), farkYaz(r[3] - o[3])]; satir.push(`${sabah ? 'Sabaha göre' : og === gunEkle(gun, -1) ? 'Düne göre' : `${GUNLER[haftaGunu(og!)]} gününe göre`} ${f[0] === 'aynı' && f[1] === 'aynı' ? 'değişmedi' : `€ ${f[0]}, $ ${f[1]}`}`); }
  } else satir.push('ING kuru şu an alınamadı.');
  if (mb) satir.push(mb);
  return { baslik: r ? `ING alış: € ${f2(r[0])}, $ ${f2(r[3])}` : 'Günün kuru', metin: satir.join('\n'), grup: 'kur', url: './#/nakit/kur' };
}
const hatirlatma = (x: { baslik: string; metin: string; sayi: number }): Bildirim => ({ baslik: x.baslik, metin: x.metin, sayi: x.sayi, grup: 'hatirlatma', url: './#/hatirlatma' });

// ------------------------------------------------------------------ gönderme
async function gonder(kime: Abone[], v: Bildirim, saat: number) {
  webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT') ?? 'mailto:bildirim@barbossa.com.tr', Deno.env.get('VAPID_PUBLIC_KEY')!, Deno.env.get('VAPID_PRIVATE_KEY')!);
  let giden = 0;
  const hata: string[] = [];
  await Promise.all(kime.map(async (a) => {
    try {
      await webpush.sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, JSON.stringify(v), { TTL: saat * 3600, urgency: 'high', topic: v.grup, timeout: 15000 });
      giden++;
    } catch (e) {
      const x = e as { statusCode?: number; body?: string; message?: string };
      if (x.statusCode === 404 || x.statusCode === 410) await db.from('push_abonelikleri').delete().eq('id', a.id); // telefonda kapatılmış
      hata.push(`${x.statusCode ?? ''} ${x.body || x.message || ''}`.trim().slice(0, 160));
    }
  }));
  if (hata.length) console.error('bildirim', hata);
  return { giden, hata };
}
async function yoneticiTelefonlari(): Promise<Abone[]> {
  const p = await db.from('profiller').select('id').eq('rol', 'yonetici').eq('kilitli', false);
  if (p.error) throw new Error(p.error.message);
  const a = await db.from('push_abonelikleri').select('*').in('kullanici_id', p.data.map((x) => x.id));
  if (a.error) throw new Error(a.error.message);
  return a.data;
}

// ------------------------------------------------------------------ kayıt
const KARTLAR = ['kur_ing', 'kur_tcmb', 'bildirim_son', 'bildirim_kaydi', 'bildirim_kuyrugu', 'bildirim_istisna', ...PROGRAM.map((p) => p.ayar)];
async function oku() {
  const [a, k] = await Promise.all([db.from('nakit_ayarlar').select('anahtar, deger').in('anahtar', KARTLAR), db.from('nakit_ayarlar').select('anahtar, deger').like('anahtar', 'bildirim:%')]);
  if (a.error || k.error) throw new Error((a.error ?? k.error)!.message);
  const ham: Record<string, string | null> = Object.fromEntries(a.data.map((x) => [x.anahtar, x.deger]));
  const coz = <T>(m: string | null) => { try { return JSON.parse(m || '{}') as T; } catch { return {} as T; } };
  const kartlar = k.data.map((x) => ({ ...coz<Kart>(x.deger), id: x.anahtar.slice('bildirim:'.length) }));
  return { ing: coz<IngKart>(ham.kur_ing), tcmb: coz<TcmbKart>(ham.kur_tcmb), son: coz<Son>(ham.bildirim_son), kayit: coz<Kayit>(ham.bildirim_kaydi),
    plan: { ayar: (x: string) => ham[x], kuyruk: coz<Record<string, unknown>>(ham.bildirim_kuyrugu), istisna: coz<Record<string, unknown>>(ham.bildirim_istisna), kartlar } };
}
async function yaz(anahtar: string, deger: unknown) {
  const { error } = await db.from('nakit_ayarlar').upsert({ anahtar, deger: JSON.stringify(deger), aciklama: '' });
  if (error) throw new Error(error.message);
}

// ------------------------------------------------------------------ zamanı gelen işler
async function zamanli() {
  const { gun, saat } = istanbul(simdi() + 30000); // iki saat arasındaki küçük fark bir turu kaçırtmasın
  const { ing, tcmb, son: eski, kayit, plan } = await oku(), yapilan: string[] = [], son: Son = { c: `${gun} ${saat}`, ...(eski.yok ? { yok: eski.yok } : {}) };
  const hataNotu = (e: unknown) => { son.hata = `${gun} ${saat} ${String((e as Error)?.message ?? e).slice(0, 200)}`; console.error(e); };

  try {
    let yeni = 0;
    for (let i = 9; i >= 0; i--) {
      const g = gunEkle(gun, -i);
      if (haftaSonu(g) || tcmb[g] || son.yok?.includes(g) || (g === gun && saat < '15:30')) continue;
      const k = await tcmbKuru(g);
      if (k) { tcmb[g] = k; yeni++; } else if (g < gun) (son.yok ??= []).push(g); // resmî tatil
    }
    if (yeni) { await yaz('kur_tcmb', Object.fromEntries(Object.entries(tcmb).sort(([a], [b]) => a.localeCompare(b)))); yapilan.push(`Merkez Bankası ${yeni} gün`); }
    if (son.yok) son.yok = son.yok.filter((g) => g >= gunEkle(gun, -10));
  } catch (e) { hataNotu(e); }

  // Dün gece yarısına yakın olanlar ile dün gidemeyen bir kezlikler bugünkü turlarda gider
  const gunler = [gunEkle(gun, -1), gun].map((g) => ({ g, gece: g === gun ? 0 : 1440, l: gunPlani(g, plan) }));
  const gecikme = (vakit: string, gece: number) => dakika(saat) + gece - dakika(vakit);

  // Kur çizelgesi: bildirimi kapatılmış ya da o gün için silinmiş olsa da dolar
  for (const { g, gece, l } of gunler) for (const p of PROGRAM) {
    if (p.tur !== 'kur') continue;
    const dilim = p.id as Dilim, gec = gecikme(l.find((x) => x.id === dilim)?.saat ?? p.saat, gece);
    if (gec < 0 || gec > 180 || ing[g]?.[dilim]) continue;
    try {
      const r = await ingKuru(gun, saat);
      if (!r) { hataNotu('ING kuru alınamadı'); continue; }
      ing[g] = { ...ing[g], [dilim]: r };
      await yaz('kur_ing', Object.fromEntries(Object.entries(ing).filter(([x]) => x > gunEkle(gun, -62)).sort(([a], [b]) => a.localeCompare(b))));
    } catch (e) { hataNotu(e); }
  }

  let telefonlar: Abone[] | undefined;
  for (const { g, gece, l } of gunler) for (const x of l) {
    const gec = gecikme(x.saat, gece), r = x.tur === 'kur' ? ing[g]?.[x.id as Dilim] ?? null : null;
    if (x.silindi || gec < 0 || gec > sure(x) || kayit[g]?.[x.id]?.n) continue; // vakti gelmedi, geçti ya da gitti
    if (x.tur === 'kur' && !r && gec < 45) continue; // banka cevap vermezse 45 dakika beklenir
    const v: Bildirim = x.tur === 'kur' ? kurBildirimi(g, x.id as Dilim, r, ing, tcmb) : x.tur === 'hatirlatma' ? hatirlatma(x) : { baslik: x.baslik, metin: x.metin, grup: x.id, url: './#/app/bildirim' };
    try {
      telefonlar ??= await yoneticiTelefonlari();
      const s = await gonder(telefonlar, v, x.tur === 'kur' ? 4 : x.tur === 'hatirlatma' ? 12 : 48);
      (kayit[g] ??= {})[x.id] = { z: saat, v: x.saat, b: v.baslik, m: v.metin.slice(0, 600), n: s.giden, ...(s.giden ? {} : { e: s.hata[0] ?? 'yok' }) };
      await yaz('bildirim_kaydi', Object.fromEntries(Object.entries(kayit).filter(([y]) => y >= gunEkle(gun, -30)).sort(([a], [b]) => a.localeCompare(b)))); // hemen yazılır: sonraki adım aksarsa aynı bildirim yeniden gitmesin
      yapilan.push(`${x.id} ${s.giden}`);
      if (s.hata.length) hataNotu(`Bildirim gitmedi: ${s.hata[0]}`);
    } catch (e) { hataNotu(e); }
  }

  // Bir kezlik eski bildirimler 30 gün sonra listeden düşer
  const biten = plan.kartlar.filter((k) => !k.tekrar && k.gun < gunEkle(gun, -30)).map((k) => `bildirim:${k.id}`);
  if (biten.length) { const { error } = await db.from('nakit_ayarlar').delete().in('anahtar', biten); if (error) hataNotu(error); }
  await yaz('bildirim_son', son);
  return { gun, saat, yapilan, hata: son.hata };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const g = await req.json().catch(() => ({})), gizli = req.headers.get('x-gizli');
    if (gizli) return gizli === Deno.env.get('PUSH_GIZLI') ? yanit(await zamanli()) : yanit({ hata: 'Yetki yok' }, 401);

    const { data: u } = await db.auth.getUser((req.headers.get('Authorization') ?? '').replace('Bearer ', ''));
    if (!u?.user) return yanit({ hata: 'Oturum geçersiz' }, 401);
    const { data: ben } = await db.from('profiller').select('rol, kilitli').eq('id', u.user.id).single();
    if (ben?.rol !== 'yonetici' || ben.kilitli) return yanit({ hata: 'Yetki yok' }, 403);

    const { gun, saat } = istanbul(simdi());
    if (g.is === 'kur') return yanit({ gun, ing: await ingKuru(gun, saat) });
    if (g.is === 'deneme') {
      const { data: kime } = await db.from('push_abonelikleri').select('*').eq('kullanici_id', u.user.id).eq('endpoint', String(g.endpoint ?? ''));
      if (!kime?.length) return yanit({ hata: 'Bu cihazın kaydı bulunamadı' }, 404);
      const [{ ing, tcmb, plan }, r] = await Promise.all([oku(), ingKuru(gun, saat)]), h = hatirlatmaBildirimi(plan.kuyruk, gun);
      const s = await gonder(kime, kurBildirimi(gun, '', r, ing, tcmb), 1);
      if (h && s.giden) await gonder(kime, hatirlatma(h), 1);
      return yanit(s.giden ? s : { hata: `Telefonun bildirim servisi kabul etmedi: ${s.hata[0] ?? ''}` }, s.giden ? 200 : 502);
    }
    return yanit({ hata: 'Bilinmeyen istek' }, 400);
  } catch (e) {
    console.error(e);
    return yanit({ hata: String((e as Error)?.message ?? e) }, 500);
  }
});
