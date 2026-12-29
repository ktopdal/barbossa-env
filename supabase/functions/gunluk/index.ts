// Günlük işler: döviz kurları ve telefon bildirimleri.
// Zamanlayıcı (0003_zamanlayici.sql) 15 dakikada bir çağırır; hangi işin vakti geldiğine burası bakar.
//   sabah ve gün ortası  ING'nin alış kuru kaydedilir ve telefona gider; sabah ayrıca günü yaklaşan ödeme ve alacaklar
//   15.30'dan sonra      Merkez Bankası'nın günlük kuru kaydedilir, atlanan gün varsa tamamlanır
// Programdan (yönetici oturumuyla): { is: 'deneme', endpoint } o telefona hemen bildirim, { is: 'kur' } şu anki kur.
// Kayıtlar nakit_ayarlar tablosunda: kur_ing, kur_tcmb, bildirim_son (hangi gün ne gitti), bildirim_kuyrugu (programın yazdığı hatırlatma listesi)
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const ING = Deno.env.get('ING_ADRES') ?? 'https://www.ing.com.tr/ProxyManagement/SiteManagerService_Script.aspx/GetCurrencyRates';
const TCMB = Deno.env.get('TCMB_ADRES') ?? 'https://www.tcmb.gov.tr/kurlar/';
const KIMLIK = 'Mozilla/5.0 (compatible; barbossa-erp/1.0; +https://env.barbossa.com.tr)';
const VAKIT: [Dilim, string, string][] = [['s', 'bildirim_sabah', '09:00'], ['o', 'bildirim_ogle', '12:30']];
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
type Son = { s?: string; o?: string; h?: string; yok?: string[]; hata?: string };
type Kalem = { a: string; n: number; d: string; v: string; g?: 1; s?: 1; o: number; e?: string };
type Kuyruk = { l?: Kalem[]; b?: { a: string; g: string }[] };
type Abone = { id: number; endpoint: string; p256dh: string; auth: string };
type Bildirim = { baslik: string; metin: string; grup: string; url: string; sayi?: number };

const yanit = (veri: unknown, durum = 200) => new Response(JSON.stringify(veri), { status: durum, headers: { ...cors, 'Content-Type': 'application/json' } });
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

// ------------------------------------------------------------------ gün ve yazım
const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const GUNLER = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
function istanbul() { // { gun: '2026-12-30', saat: '09:00' }
  const p = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Istanbul', dateStyle: 'short', timeStyle: 'short' }).format(new Date(Deno.env.get('SIMDI') ?? Date.now()));
  return { gun: p.slice(0, 10), saat: p.slice(11, 16) };
}
const gunEkle = (g: string, n: number) => new Date(Date.parse(g + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const farkGun = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const haftaGunu = (g: string) => new Date(g + 'T00:00:00Z').getUTCDay();
const haftaSonu = (g: string) => [0, 6].includes(haftaGunu(g));
const gunAy = (g: string) => `${Number(g.slice(8))} ${AYLAR[Number(g.slice(5, 7)) - 1]}`;
const dakika = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
const f2 = (n: number) => n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const farkYaz = (n: number) => (Math.abs(n) < 0.005 ? 'aynı' : `${n > 0 ? '+' : '−'}${f2(Math.abs(n))}`);
const para = (n: number, d: string) => `${n.toLocaleString('tr-TR', Number.isInteger(n) ? { maximumFractionDigits: 0 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${({ TRY: 'TL', EUR: '€', USD: '$' } as Record<string, string>)[d] ?? d}`;
// Banka gece, hafta sonu ve tatilde alış ile satışın arasını açar (gündüz yüzde 2-3, kapalıyken 4-5): o kurlar karşılaştırmaya girmez
const gunduz = (r?: IngKuru) => !!r && (r[1] - r[0]) / r[0] < 0.033;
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
function hatirlatmaBildirimi(q: Kuyruk, gun: string): Bildirim | null {
  const l = (q.l ?? []).filter((x) => x.o >= 0 && !(x.e && x.e > gun) && gunEkle(x.v, -x.o) <= gun).map((x) => ({ ...x, k: farkGun(gun, x.v) })).sort((a, b) => a.v.localeCompare(b.v)), oz = (q.b ?? []).filter((x) => x.g <= gun);
  if (!l.length && !oz.length) return null;
  const adlar = (x: Kalem[]) => x.map((y) => `${y.a}${y.s ? ' (senet)' : ''} ${para(y.n, y.d)}`).join(', ');
  const gunAdi = (g: string) => (g === gun ? 'Bugün' : g === gunEkle(gun, 1) ? 'Yarın' : gunAy(g));
  const topla = (x: Kalem[]) => ['TRY', 'EUR', 'USD'].map((d) => [x.filter((y) => y.d === d).reduce((t, y) => t + y.n, 0), d] as [number, string]).filter(([n]) => n).map(([n, d]) => para(Math.round(n * 100) / 100, d)).join(' + ');
  const ileri = l.filter((x) => x.k >= 0), gec = l.filter((x) => x.k < 0), satir: string[] = [];
  const ekle = (ad: string, x: Kalem[]) => { if (x.length) satir.push(`${ad}: ${adlar(x)}`); };
  ekle('Geciken ödeme', gec.filter((x) => !x.g));
  for (const g of [...new Set(ileri.map((x) => x.v))]) { const x = ileri.filter((y) => y.v === g); ekle(`${gunAdi(g)} ödenecek`, x.filter((y) => !y.g)); ekle(`${gunAdi(g)} gelecek`, x.filter((y) => y.g)); }
  ekle('Geciken alacak', gec.filter((x) => x.g));
  if (oz.length) satir.push(`Müşteri özeti gidecek: ${oz.map((x) => x.a).join(', ')}`);
  const od = ileri.find((x) => !x.g), al = ileri.find((x) => x.g), gecOd = gec.filter((x) => !x.g);
  const baslik = od ? `${gunAdi(od.v)} ${topla(ileri.filter((x) => !x.g && x.v === od.v))} ödenecek` : gecOd.length ? `${topla(gecOd)} ödeme gecikti` : al ? `${gunAdi(al.v)} ${topla(ileri.filter((x) => x.g && x.v === al.v))} gelecek` : gec.length ? `${topla(gec)} alacak gecikti` : 'Müşteriye özet günü geldi';
  return { baslik, metin: satir.join('\n').slice(0, 900), grup: 'hatirlatma', url: './#/hatirlatma', sayi: l.length + oz.length };
}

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
const KARTLAR = ['kur_ing', 'kur_tcmb', 'bildirim_son', 'bildirim_kuyrugu', 'bildirim_sabah', 'bildirim_ogle'];
async function oku() {
  const { data, error } = await db.from('nakit_ayarlar').select('anahtar, deger').in('anahtar', KARTLAR);
  if (error) throw new Error(error.message);
  const ham: Record<string, string | null> = Object.fromEntries((data ?? []).map((x) => [x.anahtar, x.deger]));
  const kart = <T>(k: string) => { try { return JSON.parse(ham[k] || '{}') as T; } catch { return {} as T; } };
  return { ham, ing: kart<IngKart>('kur_ing'), tcmb: kart<TcmbKart>('kur_tcmb'), son: kart<Son>('bildirim_son'), kuyruk: kart<Kuyruk>('bildirim_kuyrugu') };
}
async function yaz(anahtar: string, deger: unknown) {
  const { error } = await db.from('nakit_ayarlar').upsert({ anahtar, deger: JSON.stringify(deger), aciklama: '' });
  if (error) throw new Error(error.message);
}

// ------------------------------------------------------------------ zamanı gelen işler
async function zamanli() {
  const { gun, saat } = istanbul(), { ham, ing, tcmb, son, kuyruk } = await oku(), yapilan: string[] = [], sonHam = JSON.stringify(son);
  delete son.hata;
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

  const yolla = async (ad: string, v: Bildirim, sure: number) => { const x = await gonder(await yoneticiTelefonlari(), v, sure); yapilan.push(`${ad} ${x.giden}`); if (x.hata.length) hataNotu(`Bildirim gitmedi: ${x.hata[0]}`); };
  for (const [dilim, ayar, varsayilan] of VAKIT) {
    const vakit = ham[ayar] || varsayilan, gec = /^\d\d:\d\d$/.test(vakit) ? dakika(saat) - dakika(vakit) : -1; // 'yok' yazılıysa gönderilmez
    if (gec < 0 || gec > 180) continue;
    try {
      if (dilim === 's' && son.h !== gun) {
        const v = hatirlatmaBildirimi(kuyruk, gun);
        if (v) await yolla('hatırlatma', v, 12);
        son.h = gun;
        await yaz('bildirim_son', son); // sonraki adım aksarsa aynı bildirim yeniden gitmesin
      }
      if (son[dilim] !== gun) {
        const r = await ingKuru(gun, saat);
        if (r) {
          ing[gun] = { ...ing[gun], [dilim]: r };
          await yaz('kur_ing', Object.fromEntries(Object.entries(ing).filter(([g]) => g > gunEkle(gun, -62)).sort(([a], [b]) => a.localeCompare(b))));
        } else hataNotu('ING kuru alınamadı');
        if (r || gec >= 45) { // banka cevap vermezse 45 dakika yeniden denenir
          son[dilim] = gun;
          await yolla('kur', kurBildirimi(gun, dilim, r, ing, tcmb), 4);
        }
      }
    } catch (e) { hataNotu(e); }
  }
  if (JSON.stringify(son) !== sonHam) await yaz('bildirim_son', son);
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

    const { gun, saat } = istanbul();
    if (g.is === 'kur') return yanit({ gun, ing: await ingKuru(gun, saat) });
    if (g.is === 'deneme') {
      const { data: kime } = await db.from('push_abonelikleri').select('*').eq('kullanici_id', u.user.id).eq('endpoint', String(g.endpoint ?? ''));
      if (!kime?.length) return yanit({ hata: 'Bu cihazın kaydı bulunamadı' }, 404);
      const [{ ing, tcmb, kuyruk }, r] = await Promise.all([oku(), ingKuru(gun, saat)]), h = hatirlatmaBildirimi(kuyruk, gun);
      const s = await gonder(kime, kurBildirimi(gun, '', r, ing, tcmb), 1);
      if (h && s.giden) await gonder(kime, h, 1);
      return yanit(s.giden ? s : { hata: `Telefonun bildirim servisi kabul etmedi: ${s.hata[0] ?? ''}` }, s.giden ? 200 : 502);
    }
    return yanit({ hata: 'Bilinmeyen istek' }, 400);
  } catch (e) {
    console.error(e);
    return yanit({ hata: String((e as Error)?.message ?? e) }, 500);
  }
});
