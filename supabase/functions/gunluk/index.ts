// Günlük işler: döviz kurları ve telefon bildirimleri.
// Zamanlayıcı (0005_her_dakika.sql) her dakika bakar: çeyrek saatlerde her zaman, öbür dakikalarda yalnız o dakikaya yazılmış bir bildirim varsa burayı çağırır.
//   bildirimler          Vakti gelen her şey dakikasında gider: ödeme ve alacak hatırlatması, sabah ve öğle kuru, eklenen alarmlar (plan: bildirim-plan.js)
//   sabah ve gün ortası  ING'nin alış kuru kaydedilir (bildirimi kapalı olsa da)
//   15.30'dan sonra      Merkez Bankası'nın günlük kuru kaydedilir, atlanan gün varsa tamamlanır
// Programdan (yönetici oturumuyla): { is: 'deneme', endpoint } o telefona hemen bildirim, { is: 'kur' } şu anki kur. Barbossa sohbetinden: { is: 'alarm-…' } (kapi.ts).
// Kayıtlar nakit_ayarlar tablosunda. Burası yazar: kur_ing, kur_tcmb, bildirim_giden:<gün>:<no> (giden her bildirim bir satır), bildirim_son (son çalışma, hata).
// Program yazar: bildirim_kuyrugu (hatırlatma listesi), bildirim:… (eklenen bildirimler), bildirim_istisna (tek günlük değişiklikler), bildirim_sabah / _ogle / _hatirlatma (saatler)
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';
import { alarm, type Hata, hataCoz, hataYaz, jetonaBak } from './kapi.ts';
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
// Etiket (Topic): telefon kapalıyken biriken aynı konulu bildirimlerden yalnız sonuncusu gelir. Apple bunu ancak çözülebilir base64url ise kabul ediyor
// (17 harflik bir numarayı "BadWebPushTopic" diye geri çevirdi), bu yüzden konu adının özeti yazılır: 24 bayt, tam 32 harf
const etiket = async (grup: string) => btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(grup))).slice(0, 24))).replaceAll('+', '-').replaceAll('/', '_');
const nedeni = (govde?: string, mesaj?: string) => { try { return String(JSON.parse(govde!).reason ?? govde); } catch { return String(govde || mesaj || 'bilinmiyor'); } };
async function gonder(kime: Abone[], v: Bildirim, saat: number) {
  webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT') ?? 'mailto:bildirim@barbossa.com.tr', Deno.env.get('VAPID_PUBLIC_KEY')!, Deno.env.get('VAPID_PRIVATE_KEY')!);
  let giden = 0;
  const hata: Hata[] = [], topic = await etiket(v.grup);
  const yolla = (a: Abone, ek: { topic?: string }) => webpush.sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, JSON.stringify(v), { TTL: saat * 3600, urgency: 'high', timeout: 15000, ...ek });
  await Promise.all(kime.map(async (a) => {
    try {
      // Etiket isteğe bağlıdır; servis isteği biçiminden dolayı (400) geri çevirirse bildirim etiketsiz gider, kaybolmaz
      await yolla(a, { topic }).catch((e: { statusCode?: number; body?: string }) => { if (e?.statusCode !== 400) throw e; console.error('etiketsiz yeniden', nedeni(e.body)); return yolla(a, {}); });
      giden++;
    } catch (e) {
      const x = e as { statusCode?: number; body?: string; message?: string };
      if (x.statusCode === 404 || x.statusCode === 410) await db.from('push_abonelikleri').delete().eq('id', a.id); // telefonda kapatılmış
      hata.push({ kod: x.statusCode ?? 0, neden: nedeni(x.body, x.message).trim().slice(0, 140) });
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

// Bir bildirimi yalnız bir tur gönderir: 'bildirim_giden:<gün>:<no>' satırını önce açan sahiplenir, aynı anda çalışan öbür tur bırakır (null döner).
// Satırda z gittiği (denendiği) saat, v planlanan saat, b başlık, m yazı, n kaç cihaza gitti, e gitmediyse nedeni ('yok' kayıtlı telefon yok, 'yarim' gönderme bitmedi); açıklaması 'gitti' ya da son denemenin zamanı
async function birKez(gun: string, id: string, onceki: string | undefined, v: Bildirim, vakit: string, saat: string, ttl: number, ek: Record<string, unknown> = {}) {
  const anahtar = `bildirim_giden:${gun}:${id}`, damga = new Date(simdi()).toISOString(), tablo = () => db.from('nakit_ayarlar');
  const kayit = (n: number, e?: string) => JSON.stringify({ z: saat, v: vakit, b: v.baslik, m: v.metin.slice(0, 600), n, ...(e ? { e } : {}), ...ek });
  const acilan = { deger: kayit(0, 'yarim'), aciklama: damga };
  const r = onceki ? await tablo().update(acilan).eq('anahtar', anahtar).eq('aciklama', onceki).select('anahtar') : await tablo().insert({ anahtar, ...acilan }).select('anahtar');
  if (r.error?.code === '23505' || r.data?.length === 0) return null;
  if (r.error) throw new Error(r.error.message);
  const s = await gonder(await yoneticiTelefonlari(), v, ttl);
  for (let i = 1; ; i++) { // gittiği yazılamazsa sonraki tur yeniden gönderirdi, bu yüzden ısrar edilir
    const { error } = await tablo().update({ deger: kayit(s.giden, s.giden ? undefined : s.hata[0] ? hataYaz(s.hata[0]) : 'yok'), aciklama: s.giden ? 'gitti' : damga }).eq('anahtar', anahtar);
    if (!error) return s;
    if (i === 5) throw new Error(error.message);
    await bekle(i * 400);
  }
}

// ------------------------------------------------------------------ kayıt
const KARTLAR = ['kur_ing', 'kur_tcmb', 'bildirim_son', 'bildirim_kuyrugu', 'bildirim_istisna', ...PROGRAM.map((p) => p.ayar)];
async function oku(gunler: string[] = []) { // gunler: gönderme kaydına bakılacak günler
  const t = () => db.from('nakit_ayarlar');
  const [a, k, ...v] = await Promise.all([t().select('anahtar, deger').in('anahtar', KARTLAR), t().select('anahtar, deger').like('anahtar', 'bildirim:%'), ...gunler.map((g) => t().select('anahtar, aciklama').like('anahtar', `bildirim_giden:${g}:%`))]);
  const h = [a, k, ...v].find((x) => x.error);
  if (h) throw new Error(h.error!.message);
  const ham: Record<string, string | null> = Object.fromEntries(a.data!.map((x) => [x.anahtar, x.deger]));
  const coz = <T>(m: string | null) => { try { return JSON.parse(m || '{}') as T; } catch { return {} as T; } };
  const kartlar = k.data!.map((x) => ({ ...coz<Kart>(x.deger), id: x.anahtar.slice('bildirim:'.length) }));
  const giden: Record<string, string> = Object.fromEntries(v.flatMap((x) => x.data as { anahtar: string; aciklama: string }[]).map((x) => [x.anahtar.slice('bildirim_giden:'.length), x.aciklama]));
  return { ing: coz<IngKart>(ham.kur_ing), tcmb: coz<TcmbKart>(ham.kur_tcmb), son: coz<Son>(ham.bildirim_son), giden,
    plan: { ayar: (x: string) => ham[x], kuyruk: coz<Record<string, unknown>>(ham.bildirim_kuyrugu), istisna: coz<Record<string, unknown>>(ham.bildirim_istisna), kartlar } };
}
async function yaz(anahtar: string, deger: unknown) {
  const { error } = await db.from('nakit_ayarlar').upsert({ anahtar, deger: JSON.stringify(deger), aciklama: '' });
  if (error) throw new Error(error.message);
}

// ------------------------------------------------------------------ zamanı gelen işler
async function zamanli() {
  const { gun, saat } = istanbul(simdi() + 30000); // iki saat arasındaki küçük fark bir turu kaçırtmasın
  const ceyrek = dakika(saat) % 15 < 2, dun = gunEkle(gun, -1);
  const { ing, tcmb, son: eski, giden, plan } = await oku([dun, gun]), yapilan: string[] = [], son: Son = { c: `${gun} ${saat}`, ...(eski.yok ? { yok: eski.yok } : {}) };
  const hataNotu = (e: unknown) => { son.hata = `${gun} ${saat} ${String((e as Error)?.message ?? e).slice(0, 200)}`; console.error(e); };

  // Dün gece yarısına yakın olanlar ile dün gidemeyen bir kezlikler bugünkü turlarda gider
  const gunler = [dun, gun].map((g) => ({ g, gece: g === gun ? 0 : 1440, l: gunPlani(g, plan) }));
  const gecikme = (vakit: string, gece: number) => dakika(saat) + gece - dakika(vakit);
  type Plan = ReturnType<typeof gunPlani>[number];
  const vakti = (g: string, gece: number, x: Plan) => {
    const gec = gecikme(x.saat, gece), once = giden[`${g}:${x.id}`];
    if (x.silindi || gec < 0 || gec > sure(x) || once === 'gitti') return false; // vakti gelmedi, geçti ya da gitti
    if (once) return (ceyrek || gec === 0) && simdi() - Date.parse(once) > 180000; // gidemeyen, çeyrek saatte bir yeniden denenir
    return x.tur === 'ozel' || ceyrek || gec === 0;
  };
  const yolla = async (g: string, x: Plan, v: Bildirim, ttl: number) => {
    try {
      const s = await birKez(g, x.id, giden[`${g}:${x.id}`], v, x.saat, saat, ttl);
      if (!s) return;
      yapilan.push(`${x.id} ${s.giden}`);
      if (s.hata.length) hataNotu(`Bildirim gitmedi: ${hataYaz(s.hata[0])}`);
    } catch (e) { hataNotu(e); }
  };

  // Önce eklenen alarmlar: bankaların cevabını beklemesinler
  for (const { g, gece, l } of gunler) for (const x of l) if (x.tur === 'ozel' && vakti(g, gece, x)) await yolla(g, x, { baslik: x.baslik, metin: x.metin, grup: x.id, url: './#/app/bildirim' }, 48);

  if (ceyrek) try {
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

  // Kur çizelgesi: bildirimi kapatılmış ya da o gün için silinmiş olsa da dolar
  for (const { g, gece, l } of gunler) for (const p of PROGRAM) {
    if (p.tur !== 'kur') continue;
    const dilim = p.id as Dilim, gec = gecikme(l.find((x) => x.id === dilim)?.saat ?? p.saat, gece);
    if (gec < 0 || gec > 180 || ing[g]?.[dilim] || !(ceyrek || gec === 0)) continue;
    try {
      const r = await ingKuru(gun, saat);
      if (!r) { hataNotu('ING kuru alınamadı'); continue; }
      ing[g] = { ...ing[g], [dilim]: r };
      await yaz('kur_ing', Object.fromEntries(Object.entries(ing).filter(([x]) => x > gunEkle(gun, -62)).sort(([a], [b]) => a.localeCompare(b))));
    } catch (e) { hataNotu(e); }
  }

  for (const { g, gece, l } of gunler) for (const x of l) {
    if (x.tur === 'ozel' || !vakti(g, gece, x)) continue;
    const r = x.tur === 'kur' ? ing[g]?.[x.id as Dilim] ?? null : null;
    if (x.tur === 'kur' && !r && gecikme(x.saat, gece) < 45) continue; // banka cevap vermezse 45 dakika beklenir
    await yolla(g, x, x.tur === 'kur' ? kurBildirimi(g, x.id as Dilim, r, ing, tcmb) : hatirlatma(x), x.tur === 'kur' ? 4 : 12);
  }

  // Bir kezlik eski bildirimler ve gönderme kayıtları 30 gün sonra listeden düşer
  if (saat === '03:00') try {
    const sinir = gunEkle(gun, -30), { data, error } = await db.from('nakit_ayarlar').select('anahtar').like('anahtar', 'bildirim_giden:%');
    if (error) throw new Error(error.message);
    const biten = [...plan.kartlar.filter((k) => !k.tekrar && k.gun < sinir).map((k) => `bildirim:${k.id}`), ...data.map((x) => x.anahtar as string).filter((a) => a.split(':')[1] < sinir)];
    if (biten.length) { const r = await db.from('nakit_ayarlar').delete().in('anahtar', biten); if (r.error) throw new Error(r.error.message); }
  } catch (e) { hataNotu(e); }
  if (ceyrek || yapilan.length || son.hata) await yaz('bildirim_son', son);
  return { gun, saat, yapilan, hata: son.hata };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const g = (await req.json().catch(() => null)) ?? {}, gizli = req.headers.get('x-gizli');
    if (gizli) return gizli === Deno.env.get('PUSH_GIZLI') ? yanit(await zamanli()) : yanit({ hata: 'Yetki yok' }, 401);

    // Barbossa sohbeti: yalnız GitHub'ın kimlik jetonuyla, yalnız alarmlar
    if (/^alarm-/.test(String(g.is ?? ''))) {
      const k = await jetonaBak(req.headers.get('x-github'));
      if (!k.jeton) return yanit({ hata: `Kapı açılmadı: ${k.hata}` }, 403);
      const [cevap, durum] = await alarm(g, k.jeton, {
        db, an: simdi(), telefonSayisi: async () => (await yoneticiTelefonlari()).length,
        gonder: async (gun, id, baslik, metin, vakit, saat, ek) => {
          const s = await birKez(gun, id, undefined, { baslik, metin, grup: id, url: './#/app/bildirim' }, vakit, saat, 48, ek);
          if (s) return { gitti: s.giden, hata: s.giden || s.hata.length ? s.hata : hataCoz('yok') };
          const { data } = await db.from('nakit_ayarlar').select('deger').eq('anahtar', `bildirim_giden:${gun}:${id}`).maybeSingle(); // aynı istek daha önce gelmiş
          const y = JSON.parse(data?.deger || '{}');
          return { gitti: y.n ?? 0, hata: hataCoz(y.e) };
        },
      });
      return yanit(cevap, durum);
    }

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
      return yanit(s.giden ? s : { hata: `Telefonun bildirim servisi kabul etmedi: ${s.hata[0] ? hataYaz(s.hata[0]) : ''}` }, s.giden ? 200 : 502);
    }
    return yanit({ hata: 'Bilinmeyen istek' }, 400);
  } catch (e) {
    console.error(e);
    return yanit({ hata: String((e as Error)?.message ?? e) }, 500);
  }
});
